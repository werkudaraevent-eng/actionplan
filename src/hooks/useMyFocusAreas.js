import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { fetchScoringPolicies, DEFAULT_SCORING_POLICIES } from '../utils/picUtils';
import { normalizeFocusArea } from '../utils/focusAreaPicUtils';

/**
 * The focus areas the signed-in user is PIC of, in one company, and the first plan year
 * those PICs grade. `isPic` is false while loading and for everyone without an appointment.
 */
export function useMyFocusAreas(companyId) {
  const { profile } = useAuth();
  const userId = profile?.id;
  const [areas, setAreas] = useState([]);
  const [startYear, setStartYear] = useState(DEFAULT_SCORING_POLICIES.focus_area_pic_start_year);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!userId || !companyId || companyId === '__pending__') {
      setAreas([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [{ data, error }, policies] = await Promise.all([
        supabase
          .from('focus_area_pics')
          .select('id, focus_area_id, master_options:focus_area_id ( id, label, is_active )')
          .eq('user_id', userId)
          .eq('company_id', companyId),
        fetchScoringPolicies(companyId),
      ]);
      if (error) throw error;
      setAreas(
        (data || [])
          .map((row) => row.master_options)
          .filter((option) => option && option.is_active)
          .map((option) => ({ id: option.id, label: option.label }))
          .sort((a, b) => a.label.localeCompare(b.label))
      );
      setStartYear(policies.focus_area_pic_start_year);
    } catch (err) {
      // A missing table (migration not applied yet) must not break the sidebar.
      console.warn('[useMyFocusAreas] Could not load focus area appointments:', err?.message || err);
      setAreas([]);
    } finally {
      setLoading(false);
    }
  }, [userId, companyId]);

  useEffect(() => { load(); }, [load]);

  const myFocusAreaKeys = useMemo(() => new Set(areas.map((area) => normalizeFocusArea(area.label))), [areas]);

  return { areas, myFocusAreaKeys, startYear, isPic: areas.length > 0, loading, refetch: load };
}
