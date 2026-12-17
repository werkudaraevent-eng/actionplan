import { useCallback, useEffect, useMemo, useState } from 'react';
import { Target, X, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useCompanyContext } from '../../context/CompanyContext';
import { useToast } from '../common/Toast';
import { normalizeScoringPolicies } from '../../utils/picUtils';

const ERROR_TEXT = {
  FOCUS_AREA_SINGLE_PIC: 'This focus area already has a PIC. Turn on "More than one PIC per focus area" to add another.',
  FOCUS_AREA_PIC_NOT_IN_COMPANY: 'That person belongs to another company.',
  FOCUS_AREA_NOT_IN_COMPANY: 'That focus area belongs to another company.',
};

const describeError = (error) => {
  const message = error?.message || '';
  const known = Object.keys(ERROR_TEXT).find((code) => message.includes(code));
  if (known) return ERROR_TEXT[known];
  if (error?.code === '23505') return 'That person is already PIC of this focus area.';
  return message || 'Unknown error';
};

/**
 * Admin Settings → Focus Areas. Appoints who grades each focus area, holds the two company
 * policies that go with it (one or more PICs, first plan year), and files strategies under
 * their focus area.
 */
export default function FocusAreaPicsTab() {
  const { activeCompanyId, isHoldingContext } = useCompanyContext();
  const { toast } = useToast();
  const [areas, setAreas] = useState([]);
  const [pics, setPics] = useState([]);
  const [strategies, setStrategies] = useState([]);
  const [busyStrategy, setBusyStrategy] = useState(null);
  const [people, setPeople] = useState([]);
  const [policies, setPolicies] = useState(normalizeScoringPolicies(null));
  const [startYearInput, setStartYearInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyArea, setBusyArea] = useState(null);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const load = useCallback(async () => {
    if (!activeCompanyId || isHoldingContext) { setLoading(false); return; }
    setLoading(true);
    try {
      const [areaRes, picRes, peopleRes, settingsRes, strategyRes] = await Promise.all([
        supabase.from('master_options').select('id, label, sort_order').eq('company_id', activeCompanyId)
          .eq('category', 'AREA_OF_FOCUS').eq('is_active', true).order('sort_order', { ascending: true }),
        supabase.from('focus_area_pics').select('id, focus_area_id, user_id').eq('company_id', activeCompanyId),
        supabase.from('profiles').select('id, full_name, role, department_code').eq('company_id', activeCompanyId).order('full_name'),
        supabase.from('system_settings').select('scoring_policies').eq('company_id', activeCompanyId).maybeSingle(),
        supabase.from('dropdown_options').select('id, label, focus_area_id, sort_order').eq('company_id', activeCompanyId)
          .eq('category', 'goal').eq('is_active', true).order('sort_order', { ascending: true }),
      ]);
      for (const res of [areaRes, picRes, peopleRes, settingsRes, strategyRes]) if (res.error) throw res.error;
      setStrategies(strategyRes.data || []);
      setAreas((areaRes.data || []).filter((area) => area.label !== 'Other'));
      setPics(picRes.data || []);
      setPeople((peopleRes.data || []).filter((person) => (person.role || '').toLowerCase() !== 'holding_admin'));
      const normalized = normalizeScoringPolicies(settingsRes.data?.scoring_policies);
      setPolicies(normalized);
      setStartYearInput(String(normalized.focus_area_pic_start_year));
    } catch (error) {
      toast({ title: 'Could not load focus area PICs', description: describeError(error), variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [activeCompanyId, isHoldingContext, toast]);

  useEffect(() => { load(); }, [load]);

  const peopleById = useMemo(() => new Map(people.map((person) => [person.id, person])), [people]);
  const picsByArea = useMemo(() => {
    const map = new Map();
    pics.forEach((row) => map.set(row.focus_area_id, [...(map.get(row.focus_area_id) || []), row]));
    return map;
  }, [pics]);
  const crowdedAreas = areas.filter((area) => (picsByArea.get(area.id) || []).length > 1);

  const savePolicies = async (patch) => {
    setSavingPolicy(true);
    try {
      // Merge into what is stored now, so keys this tab does not own are kept.
      const { data: current, error: readError } = await supabase
        .from('system_settings').select('scoring_policies').eq('company_id', activeCompanyId).maybeSingle();
      if (readError) throw readError;
      const merged = { ...normalizeScoringPolicies(current?.scoring_policies), ...patch };
      const { data, error } = await supabase
        .from('system_settings').update({ scoring_policies: merged }).eq('company_id', activeCompanyId).select('company_id');
      if (error) throw error;
      if (!data || data.length === 0) {
        const { error: insertError } = await supabase.from('system_settings').insert({ company_id: activeCompanyId, scoring_policies: merged });
        if (insertError) throw insertError;
      }
      setPolicies(normalizeScoringPolicies(merged));
      toast({ title: 'Saved', variant: 'success' });
    } catch (error) {
      toast({ title: 'Could not save', description: describeError(error), variant: 'error' });
    } finally {
      setSavingPolicy(false);
    }
  };

  const saveStartYear = () => {
    const year = Number(startYearInput);
    if (!Number.isInteger(year) || year < 2020 || year > 2100) {
      toast({ title: 'Enter a year such as 2027', variant: 'error' });
      return;
    }
    if (year !== policies.focus_area_pic_start_year) savePolicies({ focus_area_pic_start_year: year });
  };

  const addPic = async (area, userId) => {
    if (!userId) return;
    setBusyArea(area.id);
    try {
      const existing = picsByArea.get(area.id) || [];
      // One PIC per area: picking someone replaces the current PIC.
      if (!policies.allow_multiple_focus_area_pics && existing.length > 0) {
        const { error: deleteError } = await supabase.from('focus_area_pics').delete().in('id', existing.map((row) => row.id));
        if (deleteError) throw deleteError;
      }
      const { error } = await supabase.from('focus_area_pics')
        .insert({ company_id: activeCompanyId, focus_area_id: area.id, user_id: userId });
      if (error) throw error;
      await load();
    } catch (error) {
      toast({ title: 'Could not appoint PIC', description: describeError(error), variant: 'error' });
      await load();
    } finally {
      setBusyArea(null);
    }
  };

  const setStrategyArea = async (strategy, focusAreaId) => {
    setBusyStrategy(strategy.id);
    try {
      const { error } = await supabase.from('dropdown_options')
        .update({ focus_area_id: focusAreaId || null }).eq('id', strategy.id);
      if (error) throw error;
      setStrategies((prev) => prev.map((row) => (row.id === strategy.id ? { ...row, focus_area_id: focusAreaId || null } : row)));
    } catch (error) {
      toast({ title: 'Could not file the strategy', description: describeError(error), variant: 'error' });
    } finally {
      setBusyStrategy(null);
    }
  };

  const removePic = async (row) => {
    setBusyArea(row.focus_area_id);
    try {
      const { error } = await supabase.from('focus_area_pics').delete().eq('id', row.id);
      if (error) throw error;
      await load();
    } catch (error) {
      toast({ title: 'Could not remove PIC', description: describeError(error), variant: 'error' });
    } finally {
      setBusyArea(null);
    }
  };

  if (isHoldingContext) {
    return <p className="p-6 text-sm text-gray-600">Select a subsidiary to appoint its focus area PICs.</p>;
  }

  if (loading) {
    return <div className="p-6 flex items-center gap-2 text-sm text-gray-600"><Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading focus area PICs...</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Focus Area PICs</h2>
        <p className="text-sm text-gray-600 mt-1">
          The PIC of a focus area grades its submitted plans in every department, including their own.
          Admins can still grade any plan. Focus areas without a PIC are graded by the admin.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex items-start justify-between gap-4 p-4 rounded-xl border border-gray-200 bg-white">
          <span>
            <span className="block text-sm font-medium text-gray-900">More than one PIC per focus area</span>
            <span className="block text-xs text-gray-600 mt-1">Off: one PIC per focus area, and picking a person replaces the current PIC.</span>
          </span>
          <input
            type="checkbox"
            className="mt-1 h-4 w-4"
            checked={policies.allow_multiple_focus_area_pics}
            disabled={savingPolicy}
            onChange={(event) => savePolicies({ allow_multiple_focus_area_pics: event.target.checked })}
          />
        </label>

        <div className="p-4 rounded-xl border border-gray-200 bg-white">
          <label htmlFor="focus-area-start-year" className="block text-sm font-medium text-gray-900">PICs grade plans from year</label>
          <p className="text-xs text-gray-600 mt-1">Plans from earlier years stay with the admin.</p>
          <div className="flex items-center gap-2 mt-2">
            <input
              id="focus-area-start-year"
              type="number"
              min="2020"
              max="2100"
              value={startYearInput}
              onChange={(event) => setStartYearInput(event.target.value)}
              className="w-28 px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
            />
            <button
              type="button"
              onClick={saveStartYear}
              disabled={savingPolicy || Number(startYearInput) === policies.focus_area_pic_start_year}
              className="px-3 py-1.5 rounded-lg text-sm font-medium bg-brand text-white disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </div>
      </div>

      {!policies.allow_multiple_focus_area_pics && crowdedAreas.length > 0 && (
        <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
          {crowdedAreas.map((area) => area.label).join(', ')} still {crowdedAreas.length === 1 ? 'has' : 'have'} more than one PIC.
          They keep grading until you remove the extra PICs.
        </p>
      )}

      {areas.length === 0 ? (
        <p className="text-sm text-gray-600">No focus areas yet. Add them under Dropdown Options → Area of Focus.</p>
      ) : (
        <ul className="divide-y divide-gray-100 border border-gray-200 rounded-xl bg-white">
          {areas.map((area) => {
            const rows = picsByArea.get(area.id) || [];
            const taken = new Set(rows.map((row) => row.user_id));
            const busy = busyArea === area.id;
            const single = !policies.allow_multiple_focus_area_pics;
            return (
              <li key={area.id} className="p-4 flex flex-col md:flex-row md:items-center gap-3">
                <div className="md:w-72 flex items-center gap-2">
                  <Target className="w-4 h-4 text-gray-500 flex-shrink-0" aria-hidden="true" />
                  <span className="text-sm font-medium text-gray-900">{area.label}</span>
                </div>
                <div className="flex-1 flex flex-wrap items-center gap-2">
                  {rows.length === 0 && <span className="text-sm text-gray-500">No PIC: graded by the admin</span>}
                  {rows.map((row) => {
                    const person = peopleById.get(row.user_id);
                    return (
                      <span key={row.id} className="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full bg-blue-50 text-brand text-sm border border-blue-100">
                        {person?.full_name || 'Unknown user'}
                        {person?.department_code && <span className="text-xs text-gray-600">({person.department_code})</span>}
                        <button
                          type="button"
                          onClick={() => removePic(row)}
                          disabled={busy}
                          aria-label={`Remove ${person?.full_name || 'PIC'} from ${area.label}`}
                          className="p-1 rounded-full hover:bg-blue-100"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </span>
                    );
                  })}
                </div>
                <label className="md:w-64">
                  <span className="sr-only">{single && rows.length > 0 ? `Replace PIC of ${area.label}` : `Add PIC to ${area.label}`}</span>
                  <select
                    value=""
                    disabled={busy}
                    onChange={(event) => addPic(area, event.target.value)}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg bg-white text-sm"
                  >
                    <option value="">{single && rows.length > 0 ? 'Replace PIC...' : 'Add PIC...'}</option>
                    {people.filter((person) => !taken.has(person.id)).map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.full_name}{person.department_code ? ` (${person.department_code})` : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <div className="pt-2">
        <h2 className="text-lg font-semibold text-gray-900">Strategies by focus area</h2>
        <p className="text-sm text-gray-600 mt-1">
          File each strategy under its focus area. In the plan form, choosing a focus area then offers only its
          strategies, plus the ones not filed yet. Strategies themselves are added under Dropdown Options.
        </p>
        {strategies.length === 0 ? (
          <p className="text-sm text-gray-600 mt-3">No strategies yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-gray-100 border border-gray-200 rounded-xl bg-white">
            {strategies.map((strategy) => (
              <li key={strategy.id} className="p-3 flex flex-col md:flex-row md:items-center gap-2">
                <span className="flex-1 text-sm text-gray-900">{strategy.label}</span>
                <label className="md:w-80">
                  <span className="sr-only">Focus area of {strategy.label}</span>
                  <select
                    value={strategy.focus_area_id || ''}
                    disabled={busyStrategy === strategy.id}
                    onChange={(event) => setStrategyArea(strategy, event.target.value)}
                    className={`w-full px-3 py-1.5 border rounded-lg bg-white text-sm ${strategy.focus_area_id ? 'border-gray-300' : 'border-amber-300'}`}
                  >
                    <option value="">Not filed yet</option>
                    {areas.map((area) => <option key={area.id} value={area.id}>{area.label}</option>)}
                  </select>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
