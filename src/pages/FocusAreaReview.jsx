import { useMemo, useState } from 'react';
import { Target, Search, Info } from 'lucide-react';
import { useCompanyContext } from '../context/CompanyContext';
import { useActionPlans } from '../hooks/useActionPlans';
import { useMyFocusAreas } from '../hooks/useMyFocusAreas';
import { usePicProfiles } from '../hooks/usePicProfiles';
import { getPicDisplayName } from '../utils/picUtils';
import { canPicGradePlan, groupFocusAreaPlans, normalizeFocusArea } from '../utils/focusAreaPicUtils';
import GradeActionPlanModal from '../components/action-plan/GradeActionPlanModal';
import { useToast } from '../components/common/Toast';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthRank = (plan) => (Number(plan.year) || 0) * 12 + Math.max(MONTHS.indexOf(plan.month), 0);

const TABS = [
  { id: 'toGrade', label: 'To grade' },
  { id: 'graded', label: 'Graded' },
  { id: 'inProgress', label: 'Not submitted' },
  { id: 'beforeStart', label: 'Before start year' },
];

const EMPTY_TEXT = {
  toGrade: 'Nothing waiting for your grade.',
  graded: 'You have not graded any plan yet.',
  inProgress: 'Every plan in your focus areas has been submitted.',
  beforeStart: 'No plans from earlier years.',
};

/**
 * Focus Area Review — where a focus area PIC grades the plans of their focus areas,
 * across every department. Who may grade is enforced in the database
 * (can_grade_action_plan); this page only lists and opens the grading modal.
 */
export default function FocusAreaReview() {
  const { activeCompanyId, loading: companyLoading } = useCompanyContext();
  const companyId = companyLoading || !activeCompanyId ? '__pending__' : activeCompanyId;
  const { areas, myFocusAreaKeys, startYear, isPic, loading: areasLoading } = useMyFocusAreas(companyId);
  const { plans, loading: plansLoading, gradePlan } = useActionPlans(null, companyId);
  const { toast } = useToast();

  const [tab, setTab] = useState('toGrade');
  const [areaFilter, setAreaFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [query, setQuery] = useState('');
  const [gradeModal, setGradeModal] = useState({ isOpen: false, plan: null });

  const scope = useMemo(() => ({ myFocusAreaKeys, startYear }), [myFocusAreaKeys, startYear]);
  const groups = useMemo(() => groupFocusAreaPlans(plans, scope), [plans, scope]);
  const myPlans = useMemo(() => Object.values(groups).flat(), [groups]);
  const { profileMap } = usePicProfiles(myPlans);

  const departments = useMemo(
    () => [...new Set(myPlans.map((plan) => plan.department_code).filter(Boolean))].sort(),
    [myPlans]
  );

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (groups[tab] || [])
      .filter((plan) => !areaFilter || normalizeFocusArea(plan.area_focus) === areaFilter)
      .filter((plan) => !deptFilter || plan.department_code === deptFilter)
      .filter((plan) => !needle || [plan.action_plan, plan.goal_strategy, plan.indicator, plan.department_code]
        .some((value) => String(value || '').toLowerCase().includes(needle)))
      .sort((a, b) => (tab === 'toGrade' ? monthRank(a) - monthRank(b) : monthRank(b) - monthRank(a)));
  }, [groups, tab, areaFilter, deptFilter, query]);

  const handleGrade = async (planId, gradeData) => {
    try {
      await gradePlan(planId, gradeData);
      setGradeModal({ isOpen: false, plan: null });
      toast({ title: 'Grade saved', variant: 'success' });
    } catch (error) {
      if (error.code === 'ITEM_RECALLED') {
        throw new Error('This plan was recalled by its department. Refresh and try again.');
      }
      throw error;
    }
  };

  const loading = areasLoading || plansLoading;

  if (!areasLoading && !isPic) {
    return (
      <div className="flex-1 bg-gray-50 min-h-full p-6">
        <div className="max-w-xl mx-auto mt-16 bg-white border border-gray-200 rounded-xl p-6 text-center">
          <Target className="w-8 h-8 text-gray-400 mx-auto mb-3" aria-hidden="true" />
          <h1 className="text-lg font-semibold text-gray-900">Focus Area Review</h1>
          <p className="text-sm text-gray-600 mt-2">
            You are not the PIC of a focus area. An admin appoints focus area PICs in Admin Settings.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-gray-50 min-h-full">
      <header className="bg-white border-b border-gray-200 px-6 py-5">
        <h1 className="text-xl font-bold text-gray-900">Focus Area Review</h1>
        <p className="text-sm text-gray-600 mt-1">
          {areas.length > 0 ? `PIC of ${areas.map((area) => area.label).join(', ')}` : 'Loading your focus areas...'}
        </p>
      </header>

      <main className="p-6 space-y-4">
        <div className="flex items-start gap-2 text-sm text-gray-700 bg-white border border-gray-200 rounded-lg px-4 py-3">
          <Info className="w-4 h-4 mt-0.5 text-brand flex-shrink-0" aria-hidden="true" />
          <p>
            You grade the submitted plans of your focus areas in every department, from {startYear} on.
            Plans from earlier years are graded by the admin. The admin can also grade any plan.
          </p>
        </div>

        <div role="tablist" aria-label="Plans" className="flex flex-wrap gap-1 border-b border-gray-200">
          {TABS.map((item) => {
            const count = groups[item.id]?.length || 0;
            const selected = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(item.id)}
                className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${selected ? 'border-brand text-brand' : 'border-transparent text-gray-600 hover:text-gray-900'}`}
              >
                {item.label}
                <span className={`ml-2 text-xs rounded-full px-2 py-0.5 ${selected ? 'bg-blue-50 text-brand' : 'bg-gray-100 text-gray-600'}`}>{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="relative">
            <span className="sr-only">Search plans</span>
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search plans..."
              className="pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg bg-white w-64 focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </label>
          {areas.length > 1 && (
            <label className="text-sm text-gray-700 flex items-center gap-2">
              Focus area
              <select value={areaFilter} onChange={(event) => setAreaFilter(event.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm">
                <option value="">All</option>
                {areas.map((area) => <option key={area.id} value={normalizeFocusArea(area.label)}>{area.label}</option>)}
              </select>
            </label>
          )}
          <label className="text-sm text-gray-700 flex items-center gap-2">
            Department
            <select value={deptFilter} onChange={(event) => setDeptFilter(event.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm">
              <option value="">All</option>
              {departments.map((code) => <option key={code} value={code}>{code}</option>)}
            </select>
          </label>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-600">
              <tr>
                <th scope="col" className="px-4 py-3">Month</th>
                <th scope="col" className="px-4 py-3">Dept</th>
                <th scope="col" className="px-4 py-3">Action plan</th>
                <th scope="col" className="px-4 py-3">PIC</th>
                <th scope="col" className="px-4 py-3">Staff status</th>
                <th scope="col" className="px-4 py-3">Score</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Action</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">Loading plans...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">{EMPTY_TEXT[tab]}</td></tr>
              ) : rows.map((plan) => {
                const canGrade = canPicGradePlan(plan, scope);
                const canRegrade = tab === 'graded' && plan.submission_status === 'submitted';
                return (
                  <tr key={plan.id} className="align-top">
                    <td className="px-4 py-3 whitespace-nowrap text-gray-700">{plan.month} {plan.year}</td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-gray-700">{plan.department_code}</td>
                    <td className="px-4 py-3 min-w-[280px]">
                      <p className="text-gray-900 font-medium">{plan.action_plan}</p>
                      <p className="text-xs text-gray-500 mt-1">{plan.area_focus}{plan.goal_strategy ? ` · ${plan.goal_strategy}` : ''}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{getPicDisplayName(plan, profileMap) || '-'}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-gray-700">{plan.status}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-gray-700">{plan.quality_score ?? '-'}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {(canGrade || canRegrade) && (
                        <button
                          type="button"
                          onClick={() => setGradeModal({ isOpen: true, plan })}
                          className="px-3 py-1.5 rounded-lg text-sm font-medium bg-brand text-white hover:opacity-90"
                        >
                          {canGrade ? 'Grade' : 'Change grade'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>

      <GradeActionPlanModal
        isOpen={gradeModal.isOpen}
        onClose={() => setGradeModal({ isOpen: false, plan: null })}
        onGrade={handleGrade}
        plan={gradeModal.plan}
      />
    </div>
  );
}
