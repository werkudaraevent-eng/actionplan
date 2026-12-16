import { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { getNeedsUpdate } from '../../utils/needsUpdateUtils';
import { isPlanLocked } from '../../utils/lockUtils';

const VISIBLE_ROWS = 5;
// Until the company's lock rules load, nothing counts as locked (same as the plan table).
const NO_LOCK = { isLockEnabled: false, lockCutoffDay: 6, monthlyOverrides: [] };
const MONTH_LONG = {
  Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April', May: 'May', Jun: 'June',
  Jul: 'July', Aug: 'August', Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December',
};

// The first thing a staff member sees: the plans they still owe an update on.
export default function NeedsUpdatePanel({ plans, loading, onUpdate, lockSettings = NO_LOCK, now: nowProp }) {
  const [showAll, setShowAll] = useState(false);
  const [defaultNow] = useState(() => new Date());
  const now = nowProp ?? defaultNow;
  // Plans past their lock date cannot be edited by staff, so they are counted
  // separately instead of being offered an Update button that leads nowhere.
  const { items, lockedCount } = useMemo(() => {
    const all = getNeedsUpdate(plans, now);
    const isLocked = ({ plan }) => isPlanLocked(
      plan.month, plan.year, plan.unlock_status, plan.approved_until, lockSettings, plan.temporary_unlock_expiry,
    );
    const open = all.filter((item) => !isLocked(item));
    return { items: open, lockedCount: all.length - open.length };
  }, [plans, now, lockSettings]);
  const overdueCount = items.filter((item) => item.isOverdue).length;
  const visible = showAll ? items : items.slice(0, VISIBLE_ROWS);
  const thisMonth = now.toLocaleString('en-GB', { month: 'long' });

  let summary;
  if (loading) summary = 'Loading your plans...';
  else if (items.length === 0 && lockedCount > 0) summary = 'Nothing you can update right now';
  else if (items.length === 0) summary = `Nothing open for ${thisMonth}. You're up to date.`;
  else if (overdueCount > 0) summary = `${items.length} to update, ${overdueCount} from earlier months`;
  else summary = `${items.length} to update for ${thisMonth}`;

  return (
    <section
      aria-labelledby="needs-update-title"
      className="bg-white rounded-xl border border-gray-200"
      data-needs-update
    >
      <header className="px-5 pt-4 pb-3 border-b border-gray-100">
        <h2 id="needs-update-title" className="text-base font-semibold text-gray-900">
          Needs your update
        </h2>
        <p className="text-sm text-gray-600 mt-0.5" aria-live="polite">{summary}</p>
      </header>

      {!loading && items.length === 0 && lockedCount === 0 && (
        <div className="px-5 py-4 flex items-center gap-2 text-sm text-emerald-700">
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          Every plan up to {thisMonth} has a status or has been submitted.
        </div>
      )}

      {!loading && items.length > 0 && (
        <ul className="divide-y divide-gray-100">
          {visible.map(({ plan, isOverdue }) => (
            <li key={plan.id} className="px-5 py-3 flex items-center gap-4" data-needs-update-row>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate" title={plan.action_plan || plan.goal_strategy}>
                  {plan.action_plan || plan.goal_strategy || 'Untitled plan'}
                </p>
                <p className="text-xs text-gray-600 mt-0.5">
                  <span className={isOverdue ? 'font-semibold text-red-700' : undefined}>
                    {isOverdue ? `Overdue · ${MONTH_LONG[plan.month]}` : MONTH_LONG[plan.month]}
                  </span>
                  {' · '}
                  {plan.status === 'Open' ? 'No update yet' : 'On Progress'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUpdate(plan)}
                className="shrink-0 px-3 py-1.5 text-sm font-medium rounded-lg border border-gray-300 text-gray-800 hover:bg-gray-50 active:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                aria-label={`Update ${plan.action_plan || 'plan'} (${MONTH_LONG[plan.month]})`}
              >
                Update
              </button>
            </li>
          ))}
        </ul>
      )}

      {!loading && lockedCount > 0 && (
        <p className="px-5 py-3 border-t border-gray-100 text-sm text-gray-600" data-needs-update-locked>
          {lockedCount === 1 ? '1 older plan is' : `${lockedCount} older plans are`} locked and still open.
          Ask your department head to request an unlock if you need to update {lockedCount === 1 ? 'it' : 'them'}.
        </p>
      )}

      {!loading && items.length > VISIBLE_ROWS && (
        <div className="px-5 py-3 border-t border-gray-100">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            aria-expanded={showAll}
            className="text-sm font-medium text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand rounded"
          >
            {showAll ? 'Show fewer' : `Show all ${items.length}`}
          </button>
        </div>
      )}
    </section>
  );
}
