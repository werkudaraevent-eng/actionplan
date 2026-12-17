import { useMemo } from 'react';
import { Target, CheckCircle2, Clock, XCircle, Star, TrendingUp, TrendingDown, PieChart, AlertTriangle, CircleDashed, Layers } from 'lucide-react';
import KPICard from './KPICard';
import { computePlanStats } from '../../utils/dashboardSnapshot';

// Constants
// NOTE: Both completion and verification targets are now driven by the dynamic
// targetPercentage prop, fed from the annual_targets table.
// The default is 80% for backward compatibility when no prop is passed.
const DEFAULT_TARGET = 80;

/**
 * GlobalStatsGrid - Unified stats card component for all dashboards
 * 
 * Ensures consistent UI/UX, calculations, and terminology across:
 * - Admin Dashboard (company-wide)
 * - Department Dashboard (department-specific)
 * - Staff Workspace (personal tasks)
 * 
 * CALCULATION LOGIC:
 * - Raw counts (Total, Achieved, In Progress, etc.) use `plans` directly - respects parent's date filter
 * - Scoring (Completion Rate, Verification Score) uses "assessable plans" subset:
 *   - Includes plans where month <= current month (already due)
 *   - OR status is 'Achieved'/'Not Achieved' (already resolved, even if future)
 *   - Excludes future "Open" plans from denominator to prevent unfair score penalties
 * 
 * BADGE LABELING:
 * - Completion Rate & Verification Score: Always show "YTD" (since scoring uses assessable plans)
 * - Total Plans: Shows the inventory context (e.g., "FY 2026", "Q1", "Jan - Mar")
 * - Status Cards (Achieved, In Progress, Not Achieved): Optional badge via showBadgeOnStatusCards
 * 
 * @param {Array} plans - Action plan data (already filtered by parent component)
 * @param {string} scope - 'company' | 'department' | 'personal'
 * @param {boolean} loading - Loading state
 * @param {string} periodLabel - Optional period label (e.g., '(YTD)', '(Jan - Mar)', '(Feb)')
 * @param {string} dateContext - Explicit date context for inventory badges (e.g., 'FY 2026', 'Q1', 'Jan - Mar')
 * @param {boolean} showBadgeOnStatusCards - Whether to show badges on status cards (Achieved, In Progress, Not Achieved)
 * @param {function} onCardClick - Optional click handler for drill-down (receives card type)
 * @param {string} activeFilter - Currently active filter for visual feedback
 * @param {number|null} targetPercentage - Dynamic completion target from annual_targets table (default: 80)
 */
export default function GlobalStatsGrid({
  plans = [],
  scope = 'company',
  loading = false,
  periodLabel = '',
  dateContext = '',
  showBadgeOnStatusCards = false,
  onCardClick,
  activeFilter = null,
  targetPercentage = null, // Dynamic target from annual_targets table
  withStatusPanel = false // Enhanced 2+5 layout with Open card + status distribution panel
}) {
  // Inventory badge - shows the filter context (FY 2026, Q1, Jan - Mar, etc.)
  const inventoryBadge = dateContext || (periodLabel ? periodLabel.trim().replace(/^\(|\)$/g, '') : '');

  // Scoring badge - ALWAYS "YTD" since we use fair scoring (assessable plans only)
  const scoringBadge = 'YTD';

  // Use dynamic target if provided, otherwise fall back to default 80%
  // This single value drives BOTH the Completion Rate and Verification Score cards
  const TARGET = targetPercentage ?? DEFAULT_TARGET;

  // Get current month index for fair scoring calculations
  const currentMonthIndex = new Date().getMonth();

  // Calculate all stats from plans data. The same function feeds the dashboard export, so the
  // exported KPI block always matches these cards.
  const stats = useMemo(() => computePlanStats(plans, currentMonthIndex), [plans, currentMonthIndex]);

  // Dynamic labels based on scope and period
  // If periodLabel is provided, use it; otherwise show generic "Completion Rate"
  // This prevents confusing "YTD" labels when viewing specific months like "March only"
  const labels = useMemo(() => {
    // Determine the period suffix - use periodLabel if provided, otherwise empty
    const periodSuffix = periodLabel ? ` ${periodLabel}` : '';

    if (scope === 'personal') {
      return {
        completion: `My Verified Completion Rate${periodSuffix}`,
        verification: `My Verification Score${periodSuffix}`,
        total: 'My Tasks',
        achieved: 'Achieved',
        inProgress: 'In Progress', // Only 'On Progress' status, NOT 'Open'
        notAchieved: 'Not Achieved'
      };
    } else if (scope === 'department') {
      return {
        completion: `Verified Completion Rate${periodSuffix}`,
        verification: `Verification Score${periodSuffix}`,
        total: 'Total Plans',
        achieved: 'Achieved',
        inProgress: 'In Progress', // Only 'On Progress' status, NOT 'Open'
        notAchieved: 'Not Achieved'
      };
    } else {
      // company scope
      return {
        completion: `Verified Completion Rate${periodSuffix}`,
        verification: `Verification Score${periodSuffix}`,
        total: 'Total Plans',
        achieved: 'Achieved',
        inProgress: 'In Progress', // Only 'On Progress' status, NOT 'Open'
        notAchieved: 'Not Achieved'
      };
    }
  }, [scope, periodLabel]);

  // Handle card click with toggle logic
  const handleCardClick = (filterKey) => {
    if (!onCardClick) return;
    // If the clicked card is ALREADY active, toggle it off (set to null/all)
    // Otherwise, set it to the new filterKey
    const newFilter = activeFilter === filterKey ? null : filterKey;
    onCardClick(newFilter);
  };

  // Helper to check if a card is active
  const isCardActive = (filterKey) => activeFilter === filterKey;

  // Loading state
  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        {[1, 2, 3, 4, 5, 6].map(i => (
          <div key={i} className="h-32 bg-gray-100 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  // Completion Rate gap calculation
  const completionGap = stats.completionRate - TARGET;
  const isCompletionPositive = completionGap >= 0;

  const completionCard = (
      <KPICard
        tone="brand"
        featured
        icon={CheckCircle2}
        value={`${stats.completionRate}%`}
        label={labels.completion}
        size="compact"
        badge={scoringBadge}
        isActive={isCardActive('completion')}
        onClick={onCardClick ? () => handleCardClick('completion') : undefined}
        footerContent={(() => {
          return (
            <div>
              <div className="relative h-1.5 bg-gray-100 rounded-full overflow-hidden mb-1.5">
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-gray-500 z-10"
                  style={{ left: `${TARGET}%` }}
                />
                <div
                  className="bg-brand h-1.5 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(stats.completionRate, 100)}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                {stats.assessablePending > 0 ? (
                  <span
                    className="text-xs text-gray-900 font-bold"
                    title={`${stats.claimedCompletionRate}% if the ${stats.assessablePending} plans claimed Achieved are graded`}
                  >
                    {stats.assessableAwaitingGrading > 0 && `${stats.assessableAwaitingGrading} to grade`}
                    {stats.assessableAwaitingGrading > 0 && stats.assessableAwaitingSubmission > 0 && ' · '}
                    {stats.assessableAwaitingSubmission > 0 && `${stats.assessableAwaitingSubmission} not submitted`}
                  </span>
                ) : (
                  <span className="text-xs text-gray-500 whitespace-nowrap">Target: {TARGET}%</span>
                )}
                <div className={`flex items-center gap-0.5 font-bold ${isCompletionPositive ? 'text-emerald-700' : 'text-red-700'}`}>
                  {isCompletionPositive ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                  <span>{isCompletionPositive ? '+' : ''}{completionGap.toFixed(1)}%</span>
                  <span className="text-xs text-gray-500 whitespace-nowrap ml-0.5">Gap</span>
                </div>
              </div>
            </div>
          );
        })()}
        tooltipContent={
          <div className="space-y-1">
            <p className="font-medium border-b border-gray-600 pb-1 mb-1">{labels.completion}</p>
            <p><span className="font-bold text-green-400">{stats.verifiedAchieved} of {stats.assessableCount}</span> assessable {scope === 'personal' ? 'tasks' : 'plans'} verified achieved</p>
            <p className="text-xs text-gray-400">Only admin-verified achievements count toward this rate.</p>
            {stats.assessableAwaitingGrading > 0 && (
              <p className="text-xs text-amber-300">{stats.assessableAwaitingGrading} claimed Achieved and submitted, waiting for an admin to grade</p>
            )}
            {stats.assessableAwaitingSubmission > 0 && (
              <p className="text-xs text-amber-300">{stats.assessableAwaitingSubmission} claimed Achieved but the month is not submitted yet, so they cannot be graded</p>
            )}
            {stats.assessablePending > 0 && (
              <p className="text-xs text-gray-400">Up to {stats.claimedCompletionRate}% if all {stats.assessablePending} are graded as achieved</p>
            )}
            <p className="text-xs text-gray-500 mt-1">Formula: {stats.verifiedAchieved} ÷ {stats.assessableCount} × 100</p>
            {stats.assessableCount < stats.total && (
              <p className="text-xs text-gray-500">({stats.total - stats.assessableCount} future open plans excluded from rate)</p>
            )}
          </div>
        }
      />
  );

  const verificationCard = (
      <KPICard
        gradient={stats.qualityScore === null ? 'from-gray-400 to-gray-500' :
          stats.qualityScore >= TARGET ? 'from-emerald-500 to-emerald-600' :
            stats.qualityScore >= (TARGET * 0.75) ? 'from-amber-500 to-amber-600' : 'from-red-500 to-red-600'}
        icon={Star}
        value={stats.qualityScore !== null ? `${stats.qualityScore}%` : '—'}
        label={labels.verification}
        size="compact"
        badge={scoringBadge}
        isActive={isCardActive('verification')}
        onClick={onCardClick ? () => handleCardClick('verification') : undefined}
        comparison={stats.qualityScore !== null ? {
          target: TARGET
        } : undefined}
        tooltipContent={
          <div className="space-y-1">
            <p className="font-medium border-b border-gray-600 pb-1 mb-1">{labels.verification}</p>
            {stats.qualityScore !== null ? (
              <>
                <p>Average: <span className={`font-bold ${stats.qualityScore >= TARGET ? 'text-green-400' : stats.qualityScore >= (TARGET * 0.75) ? 'text-amber-400' : 'text-red-400'}`}>{stats.qualityScore}%</span></p>
                <p className="text-xs text-gray-400">Based on {stats.gradedCount} graded {scope === 'personal' ? 'tasks' : 'items'}</p>
                <p className="text-xs text-gray-500 mt-1">Formula: sum(scores) ÷ {stats.gradedCount}</p>
                <p className="text-xs text-gray-400 mt-1">Company Target: {TARGET}%</p>
              </>
            ) : (
              <p className="text-xs text-gray-400">No graded items yet</p>
            )}
          </div>
        }
      />
  );

  const totalCard = (
      <KPICard
        key="total-plans-card"
        icon={Target}
        gradient="from-blue-600 to-blue-700"
        value={stats.total}
        label={labels.total}
        size="compact"
        badge={inventoryBadge}
        isActive={isCardActive('all')}
        onClick={onCardClick ? () => handleCardClick('all') : undefined}
        footerContent={(
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1">
                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-700" />
                <span className="font-bold text-gray-900">{stats.achieved + stats.notAchieved}</span>
                <span className="text-xs text-gray-500 whitespace-nowrap">Done</span>
              </div>
              <div className="flex items-center gap-1">
                <Clock className="w-2.5 h-2.5 text-amber-700" />
                <span className="font-bold text-gray-900">{stats.inProgress + stats.open}</span>
                <span className="text-xs text-gray-500 whitespace-nowrap">Open</span>
              </div>
            </div>
            {stats.uniqueInitiatives < stats.total && (
              <div className="flex items-center gap-1 text-xs border-t border-gray-100 pt-1">
                <Layers className="w-2.5 h-2.5 text-blue-700" />
                <span className="font-bold text-gray-900">{stats.uniqueInitiatives}</span>
                <span className="text-xs text-gray-500 whitespace-nowrap">unique plans</span>
              </div>
            )}
          </div>
        )}
        tooltipContent={
          <div className="space-y-1">
            <p className="font-medium border-b border-gray-600 pb-1 mb-1">{labels.total}</p>
            <p><span className="font-bold text-blue-400">{stats.total}</span> {scope === 'personal' ? 'tasks assigned to you' : 'total action plans'}</p>
            <div className="text-xs text-gray-400 mt-1 space-y-0.5">
              <p>• Open: {stats.inProgress + stats.open} ({stats.inProgress} active, {stats.open} pending)</p>
              <p>• Closed: {stats.achieved + stats.notAchieved} ({stats.achieved} achieved, {stats.notAchieved} failed)</p>
            </div>
            {stats.uniqueInitiatives < stats.total && (
              <p className="text-xs text-blue-300 mt-1 border-t border-gray-600 pt-1">
                {stats.uniqueInitiatives} unique initiatives (monthly repeats & carry-over chains counted once)
              </p>
            )}
          </div>
        }
      />
  );

  const achievedCard = (
      <KPICard
        gradient="from-emerald-500 to-emerald-600"
        icon={CheckCircle2}
        value={stats.achieved}
        label={labels.achieved}
        size="compact"
        badge={showBadgeOnStatusCards ? inventoryBadge : undefined}
        isActive={isCardActive('achieved')}
        onClick={onCardClick ? () => handleCardClick('achieved') : undefined}
        footerContent={(
          <div className="space-y-1">
            <div className="flex items-center gap-1 text-xs">
              <PieChart className="w-2.5 h-2.5 text-emerald-700" />
              <span className="font-bold text-gray-900">
                {stats.total > 0 ? ((stats.achieved / stats.total) * 100).toFixed(1) : '0'}%
              </span>
              <span className="text-xs text-gray-500 whitespace-nowrap">of Total</span>
            </div>
            {/* One line each: side by side, a narrow card broke them into "2 to / grade". */}
            <ul className="space-y-0.5 text-xs font-semibold">
              <li className="text-emerald-700 whitespace-nowrap">{stats.verifiedAchieved} verified</li>
              {stats.awaitingGrading > 0 && (
                <li className="text-amber-700 whitespace-nowrap">{stats.awaitingGrading} to grade</li>
              )}
              {stats.awaitingSubmission > 0 && (
                <li className="text-gray-600 whitespace-nowrap">{stats.awaitingSubmission} not submitted</li>
              )}
            </ul>
          </div>
        )}
        tooltipContent={
          <div className="space-y-1">
            <p className="font-medium border-b border-gray-600 pb-1 mb-1">{labels.achieved}</p>
            <p><span className="font-bold text-emerald-400">{stats.achieved}</span> marked achieved by user</p>
            <p className="text-xs text-gray-300">{stats.verifiedAchieved} verified by admin</p>
            {stats.awaitingGrading > 0 && (
              <p className="text-xs text-amber-300">{stats.awaitingGrading} submitted, waiting for an admin to grade</p>
            )}
            {stats.awaitingSubmission > 0 && (
              <p className="text-xs text-gray-300">{stats.awaitingSubmission} not submitted yet: the department submits the month before they can be graded</p>
            )}
            <p className="text-xs text-gray-500">Only verified achievements count toward completion rate.</p>
            {stats.total > 0 && (
              <p className="text-xs text-gray-400">
                {((stats.achieved / stats.total) * 100).toFixed(1)}% of total
              </p>
            )}
          </div>
        }
      />
  );

  const inProgressCard = (
      <KPICard
        gradient="from-amber-500 to-orange-600"
        icon={Clock}
        value={stats.inProgress}
        label={labels.inProgress}
        size="compact"
        badge={showBadgeOnStatusCards ? inventoryBadge : undefined}
        isActive={isCardActive('in-progress')}
        onClick={onCardClick ? () => handleCardClick('in-progress') : undefined}
        footerContent={(
          <div className="flex items-center gap-1 text-xs">
            <PieChart className="w-2.5 h-2.5 text-amber-700" />
            <span className="font-bold text-gray-900">
              {stats.total > 0 ? ((stats.inProgress / stats.total) * 100).toFixed(1) : '0'}%
            </span>
            <span className="text-xs text-gray-500 whitespace-nowrap">of Total</span>
          </div>
        )}
        tooltipContent={
          <div className="space-y-1">
            <p className="font-medium border-b border-gray-600 pb-1 mb-1">{labels.inProgress}</p>
            <p><span className="font-bold text-amber-400">{stats.inProgress}</span> actively being worked on</p>
            <p className="text-xs text-gray-400 mt-1">Status: "On Progress"</p>
            {stats.total > 0 && (
              <p className="text-xs text-gray-400">
                {((stats.inProgress / stats.total) * 100).toFixed(1)}% of total
              </p>
            )}
          </div>
        }
      />
  );

  const notAchievedCard = (
      <KPICard
        gradient="from-red-500 to-red-600"
        icon={XCircle}
        value={stats.notAchieved}
        label={labels.notAchieved}
        size="compact"
        badge={showBadgeOnStatusCards ? inventoryBadge : undefined}
        isActive={isCardActive('not-achieved')}
        onClick={onCardClick ? () => handleCardClick('not-achieved') : undefined}
        footerContent={(
          <div className="flex items-center gap-1 text-xs">
            <AlertTriangle className="w-2.5 h-2.5 text-red-700" />
            <span className="font-bold text-gray-900">
              {stats.total > 0 ? ((stats.notAchieved / stats.total) * 100).toFixed(1) : '0'}%
            </span>
            <span className="text-xs text-gray-500 whitespace-nowrap">of Total</span>
          </div>
        )}
        tooltipContent={
          <div className="space-y-1">
            <p className="font-medium border-b border-gray-600 pb-1 mb-1">{labels.notAchieved}</p>
            <p><span className="font-bold text-red-400">{stats.notAchieved}</span> failed to complete</p>
            {stats.total > 0 && (
              <p className="text-xs text-gray-400">
                {((stats.notAchieved / stats.total) * 100).toFixed(1)}% of total
              </p>
            )}
          </div>
        }
      />
  );

  const openCard = (
      <KPICard
        gradient="from-slate-500 to-slate-600"
        icon={CircleDashed}
        value={stats.open}
        label="Open"
        size="compact"
        badge={showBadgeOnStatusCards ? inventoryBadge : undefined}
        isActive={isCardActive('open')}
        onClick={onCardClick ? () => handleCardClick('open') : undefined}
        footerContent={(
          <div className="flex items-center gap-1 text-xs">
            <PieChart className="w-2.5 h-2.5 text-slate-600" />
            <span className="font-bold text-gray-900">
              {stats.total > 0 ? ((stats.open / stats.total) * 100).toFixed(1) : '0'}%
            </span>
            <span className="text-xs text-gray-500 whitespace-nowrap">of Total</span>
          </div>
        )}
        tooltipContent={
          <div className="space-y-1">
            <p className="font-medium border-b border-gray-600 pb-1 mb-1">Open</p>
            <p><span className="font-bold text-slate-300">{stats.open}</span> not started yet</p>
            <p className="text-xs text-gray-400 mt-1">Status: "Open" (no update)</p>
            {stats.total > 0 && (
              <p className="text-xs text-gray-400">
                {((stats.open / stats.total) * 100).toFixed(1)}% of total
              </p>
            )}
          </div>
        }
      />
  );

  // Status distribution stacked bar (fills the top-right space in enhanced layout)
  const distTotal = stats.open + stats.inProgress + stats.achieved + stats.notAchieved;
  const distSegments = [
    { key: 'open', label: 'Open', count: stats.open, bar: 'bg-slate-400', dot: 'bg-slate-400', filter: 'open' },
    { key: 'in-progress', label: 'In Progress', count: stats.inProgress, bar: 'bg-amber-400', dot: 'bg-amber-400', filter: 'in-progress' },
    { key: 'achieved', label: 'Achieved', count: stats.achieved, bar: 'bg-emerald-500', dot: 'bg-emerald-500', filter: 'achieved' },
    { key: 'not-achieved', label: 'Not Achieved', count: stats.notAchieved, bar: 'bg-red-500', dot: 'bg-red-500', filter: 'not-achieved' },
  ];

  const statusPanel = (
    <div className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-bold text-gray-700">Status Distribution</p>
        <span className="text-xs text-gray-500">{distTotal} {scope === 'personal' ? 'tasks' : 'plans'}</span>
      </div>
      <div className="flex h-3 w-full rounded-full overflow-hidden bg-gray-100 mb-3">
        {distTotal > 0 && distSegments.map(seg => (
          seg.count > 0 ? (
            <div
              key={seg.key}
              className={`${seg.bar} h-full`}
              style={{ width: `${(seg.count / distTotal) * 100}%` }}
              title={`${seg.label}: ${seg.count}`}
            />
          ) : null
        ))}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-auto">
        {distSegments.map(seg => (
          <button
            key={seg.key}
            type="button"
            onClick={onCardClick ? () => handleCardClick(seg.filter) : undefined}
            className={`flex items-center justify-between text-left transition-opacity ${onCardClick ? 'cursor-pointer hover:opacity-70' : 'cursor-default'} ${isCardActive(seg.filter) ? 'font-bold' : ''}`}
          >
            <span className="flex items-center gap-1.5 text-xs text-gray-600">
              <span className={`w-2.5 h-2.5 rounded-sm ${seg.dot}`} />
              {seg.label}
            </span>
            <span className="text-xs font-semibold text-gray-800">
              {seg.count}
              <span className="text-gray-500 font-normal ml-1">
                {distTotal > 0 ? `${((seg.count / distTotal) * 100).toFixed(0)}%` : '0%'}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );

  // Enhanced layout: 2 scoring cards + status panel on top, 5 status cards below
  if (withStatusPanel) {
    return (
      <div className="space-y-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {completionCard}
          {verificationCard}
          <div className="md:col-span-2">{statusPanel}</div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4">
          {totalCard}
          {openCard}
          {inProgressCard}
          {achievedCard}
          {notAchievedCard}
        </div>
      </div>
    );
  }

  // Default layout: original 6-card grid (unchanged for other dashboards)
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
      {completionCard}
      {verificationCard}
      {totalCard}
      {achievedCard}
      {inProgressCard}
      {notAchievedCard}
    </div>
  );
}
