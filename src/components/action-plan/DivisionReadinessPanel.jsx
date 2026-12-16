import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Lock, RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useToast } from '../common/Toast';

const MONTH_NAMES = {
  Jan: 'January', Feb: 'February', Mar: 'March', Apr: 'April',
  May: 'May', Jun: 'June', Jul: 'July', Aug: 'August',
  Sep: 'September', Oct: 'October', Nov: 'November', Dec: 'December',
};

const monthLabel = (month) => MONTH_NAMES[month] || month;

// Every code the finalization and readiness RPCs can raise, in the words of someone
// who has to act on it. Ordered most specific first: `includes` would otherwise let
// CARRY_OVER_CONFLICT swallow CARRY_OVER_CONFLICT_EXISTING.
//
// Anything missing here reaches the user as a raw SQL constant — which is how
// "AUTHENTICATION_REQUIRED" ended up on screen.
const ERROR_MESSAGES = [
  ['CARRY_OVER_CONFLICT_EXISTING', 'Some unfinished plans already have a carry-over in next month. Check next month before closing this one.'],
  ['CARRY_OVER_CONFLICT', 'Some unfinished plans clash with carry-overs that already exist in next month.'],
  ['CARRY_OVER_LIMIT_REACHED', 'A plan has reached its carry-over limit. Finish it or close it as Not Achieved; it cannot move again.'],
  ['AUTHENTICATION_REQUIRED', 'The server could not read your sign-in. Reload the page and try again. If it still fails, sign out and back in.'],
  ['FINALIZE_SCOPE_DENIED', 'You cannot close the month for this department. Only an admin or this department\'s head can.'],
  ['DEPARTMENT_SCOPE_DENIED', 'You do not have access to this department.'],
  ['RESOLUTION_SCOPE_DENIED', 'You do not have access to resolve this plan.'],
  ['DEPARTMENT_NOT_FOUND', 'This department was not found. It may have been archived or moved.'],
  ['ACTIVE_DIVISION_NOT_FOUND', 'This division is no longer active.'],
  ['DIVISION_FEATURE_DISABLED', 'Divisions are not turned on for this company.'],
  ['NOT_DIVISION_LEADER', 'Only the division leader can mark the division ready.'],
  ['OVERRIDE_ADMIN_REQUIRED', 'Only an admin can close the month before every division reports ready.'],
  ['OVERRIDE_REASON_REQUIRED', 'Give a reason before closing the month early.'],
  ['READINESS_REQUIRED', 'Not every division has marked this month ready. Wait for them, or ask an admin to close early with a written reason.'],
  ['NON_TERMINAL_PLANS', 'Some action plans are still Open or On Progress. Every plan must be Achieved or Not Achieved before the month closes.'],
  ['NO_DRAFT_PLANS', 'There is nothing to submit for this month. Every plan was already submitted.'],
  ['NO_PLANS_FOR_PERIOD', 'There are no action plans for this month yet.'],
  ['FINALIZED', 'This month is already closed.'],
  ['INVALID_PERIOD', 'The selected period is not valid.'],
];

function getRpcError(error) {
  const raw = error?.message || error?.details || '';
  const match = ERROR_MESSAGES.find(([code]) => raw.includes(code));
  if (match) return match[1];
  // Unknown failure: say so plainly and keep the original text, which is the only
  // thing that will help whoever is asked to look into it.
  return raw
    ? `Something went wrong that we do not recognise. Include this message when you report it: ${raw}`
    : 'The request failed. Try reloading the page.';
}

export default function DivisionReadinessPanel({
  departmentCode,
  year,
  month,
  plans = [],
  onFocusPlan,
  onRefresh,
}) {
  const { toast } = useToast();
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState(null);
  const [overrideReason, setOverrideReason] = useState('');

  const loadReadiness = useCallback(async () => {
    if (!departmentCode || !year || !month || month === 'all') {
      setSnapshot(null);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('get_department_division_readiness', {
        p_department_code: departmentCode,
        p_year: year,
        p_month: month,
      });
      if (error) throw error;
      setSnapshot(data || null);
    } catch (error) {
      setSnapshot(null);
      toast({ title: 'Could not load the month-close status', description: getRpcError(error), variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [departmentCode, year, month, toast]);

  useEffect(() => {
    loadReadiness();
  }, [loadReadiness]);

  if (!snapshot?.feature_enabled) return null;

  const divisions = snapshot.divisions || [];

  // Named from the plans the page already holds rather than from the snapshot, which
  // only carries a count. Those plans arrive through RLS, so a confined leader is listed
  // their own division's blockers and nobody else's — the same rows they see in the table.
  const blockingPlans = (plans || []).filter((plan) => (
    plan
    && plan.month === month
    && (plan.year || year) === year
    && !plan.deleted_at
    && (!plan.submission_status || plan.submission_status === 'draft')
    && plan.status !== 'Achieved'
    && plan.status !== 'Not Achieved'
  ));

  // The server's count stays authoritative for whether anything blocks at all; the list
  // above only puts names to it. They agree unless the page is mid-refresh.
  const pendingPlans = snapshot.department_level_nonterminal_count || 0;
  const waitingDivisions = divisions.filter((division) => !division.ready);
  const requiredBlockers = snapshot.policy === 'REQUIRED'
    ? waitingDivisions.length + pendingPlans
    : 0;
  const canFinalize = snapshot.can_finalize === true;
  const period = `${monthLabel(month)} ${year}`;

  // draft_plan_count is what finalization would submit. Older deployments of the
  // readiness RPC do not return it; treat that absence as unknown and leave the button
  // as it was rather than disabling a month the server might still accept.
  const draftCount = snapshot.draft_plan_count;
  const submittedCount = snapshot.submitted_plan_count || 0;
  const countsKnown = typeof draftCount === 'number';
  const alreadyClosed = countsKnown && draftCount === 0 && submittedCount > 0;
  const nothingFiled = countsKnown && draftCount === 0 && submittedCount === 0;
  const nothingToSubmit = alreadyClosed || nothingFiled;

  const markReady = async (division) => {
    setActing(`ready:${division.division_id}`);
    try {
      const { error } = await supabase.rpc('mark_division_month_ready', {
        p_division_id: division.division_id,
        p_year: year,
        p_month: month,
      });
      if (error) throw error;
      toast({ title: `${division.division_code} marked ready`, description: `This division is done for ${period}.`, variant: 'success' });
      await loadReadiness();
    } catch (error) {
      toast({ title: 'Could not mark ready', description: getRpcError(error), variant: 'error' });
    } finally {
      setActing(null);
    }
  };

  const finalize = async () => {
    if (snapshot.can_override && !overrideReason.trim() && requiredBlockers > 0) {
      toast({ title: 'Reason missing', description: 'Write a reason for closing the month early.', variant: 'warning' });
      return;
    }
    setActing('finalize');
    try {
      const { data, error } = await supabase.rpc('finalize_department_month', {
        p_department_code: departmentCode,
        p_year: year,
        p_month: month,
        p_override_reason: overrideReason.trim() || null,
      });
      if (error) throw error;
      if (data?.success === false) {
        const readinessError = new Error(data.code || 'FINALIZE_BLOCKED');
        readinessError.details = data.missing_divisions;
        throw readinessError;
      }
      const submitted = data?.submitted_count || 0;
      toast({
        title: `${period} closed`,
        description: `${submitted} action plans sent for grading.`,
        variant: 'success',
      });
      setOverrideReason('');
      await onRefresh?.();
      await loadReadiness();
    } catch (error) {
      toast({ title: 'Could not close the month', description: getRpcError(error), variant: 'error' });
    } finally {
      setActing(null);
    }
  };

  const blockedByPolicy = snapshot.policy === 'REQUIRED' && requiredBlockers > 0 && !snapshot.can_override;

  return (
    <section data-tour="readiness-panel" className="bg-white border border-indigo-200 rounded-xl p-4" aria-labelledby="division-readiness-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="division-readiness-title" className="font-semibold text-gray-800">
            {alreadyClosed ? `${period} Closed` : `Close ${period}`}
          </h2>
          <p className="text-sm text-gray-600 mt-1 max-w-2xl">
            {alreadyClosed ? (
              <>
                All {submittedCount} {monthLabel(month)} action plans have been sent for grading.
                There is nothing left to close this month.
              </>
            ) : nothingFiled ? (
              <>This department has no {monthLabel(month)} action plans yet.</>
            ) : (
              <>
                Sends every {monthLabel(month)} action plan in this department for grading at once,
                so nobody has to submit them one by one. Unfinished plans carry over to next month automatically.
              </>
            )}
          </p>
        </div>
        <button type="button" onClick={loadReadiness} disabled={loading || acting !== null} className="inline-flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
          <RefreshCw className={loading ? 'w-4 h-4 animate-spin' : 'w-4 h-4'} /> Refresh
        </button>
      </div>

      {blockingPlans.length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              <strong>{blockingPlans.length} action plans</strong> are still Open or On Progress.
              Each must be Achieved or Not Achieved before the month can close.
            </span>
          </div>
          {/* Naming them is the difference between knowing something is wrong and knowing
              what to do about it. The list comes from the plans already on the page, so it
              is filtered to the reader by the same rules as the table. */}
          <ul className="mt-2 space-y-1 pl-6">
            {blockingPlans.slice(0, 4).map((plan) => (
              <li key={plan.id}>
                <button
                  type="button"
                  onClick={() => onFocusPlan?.(plan.id)}
                  disabled={!onFocusPlan}
                  className="w-full flex items-center gap-2 text-left rounded px-1.5 py-1 -ml-1.5 enabled:hover:bg-amber-100 disabled:cursor-default"
                >
                  <span className="flex-1 min-w-0 truncate text-amber-900">
                    {plan.action_plan || plan.indicator || 'Untitled'}
                  </span>
                  {plan.division?.code && (
                    <span className="shrink-0 font-mono text-xs text-amber-700">{plan.division.code}</span>
                  )}
                  <span className="shrink-0 text-xs font-semibold px-1.5 py-0.5 rounded-full bg-amber-200 text-amber-900">
                    {plan.status || 'Open'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {blockingPlans.length > 4 && (
            <p className="mt-1 pl-6 text-xs text-amber-700">
              …and {blockingPlans.length - 4} more.
            </p>
          )}
        </div>
      )}

      {/* The readiness grid counts draft plans, so once the month is closed every
          division reads "0 plan" next to a Mark ready button that can no longer mean
          anything. Drop the section instead. */}
      <div className={alreadyClosed ? 'hidden' : 'mt-4'}>
        {divisions.length === 0 ? (
          <p className="text-sm text-gray-500">
            This department has no divisions, so nobody needs to report ready first.
          </p>
        ) : (
          <>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500 mb-2">
              Division readiness
              {snapshot.policy === 'REQUIRED'
                ? ' · every division must be ready before the month closes'
                : ' · for information only, does not block closing'}
            </p>
            <div className="grid gap-2 md:grid-cols-2">
              {divisions.map((division) => (
                <div key={division.division_id} className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 p-3">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-800 truncate">{division.division_code}</p>
                    <p className="text-xs text-gray-500">
                      {division.plan_count} plans
                      {division.nonterminal_count > 0
                        ? ` · ${division.nonterminal_count} unfinished`
                        : ' · all finished'}
                    </p>
                  </div>
                  {division.ready ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"><CheckCircle2 className="w-4 h-4" /> Ready</span>
                  ) : division.can_mark_ready ? (
                    <button
                      type="button"
                      onClick={() => markReady(division)}
                      disabled={acting !== null || division.nonterminal_count > 0}
                      title={division.nonterminal_count > 0 ? 'Finish the open plans in this division first' : undefined}
                      className="px-3 py-1.5 rounded-lg bg-indigo-700 text-white text-xs font-medium hover:bg-indigo-800 disabled:opacity-50"
                    >
                      {acting === `ready:${division.division_id}` ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Mark ready'}
                    </button>
                  ) : <span className="inline-flex items-center gap-1 text-xs text-gray-500"><Lock className="w-3 h-3" /> Hanya ketua divisi</span>}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="mt-4 border-t border-gray-100 pt-4">
        {snapshot.can_override && requiredBlockers > 0 && (
          <label className="block text-xs font-medium text-gray-700 mb-3 max-w-xl">
            Reason for closing early
            <input
              value={overrideReason}
              onChange={(event) => setOverrideReason(event.target.value)}
              placeholder="Why close the month before every division is ready?"
              className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-normal"
            />
            <span className="mt-1 block font-normal text-gray-500">This reason is kept permanently in the activity log.</span>
          </label>
        )}

        <div className="flex flex-wrap items-center gap-3">
          {alreadyClosed ? (
            <span className="inline-flex items-center gap-2 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              {submittedCount} action plans sent for grading
            </span>
          ) : (
            <button
              type="button"
              onClick={finalize}
              disabled={!canFinalize || acting !== null || blockedByPolicy || nothingToSubmit}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 text-white text-sm font-medium hover:bg-emerald-800 disabled:opacity-50"
            >
              {acting === 'finalize' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              Close month &amp; send for grading
            </button>
          )}

          {/* Say why the button is dead instead of leaving a greyed-out control. */}
          {!alreadyClosed && !canFinalize && (
            <span className="text-xs text-gray-500">
              Only an admin or this department's head can close the month.
            </span>
          )}
          {!alreadyClosed && canFinalize && nothingFiled && (
            <span className="text-xs text-gray-500">
              Nothing to send yet.
            </span>
          )}
          {!alreadyClosed && canFinalize && !nothingToSubmit && blockedByPolicy && (
            <span className="text-xs text-amber-700">
              Waiting on {waitingDivisions.length > 0 && `${waitingDivisions.length} divisions`}
              {waitingDivisions.length > 0 && pendingPlans > 0 && ' and '}
              {pendingPlans > 0 && `${pendingPlans} unfinished plans`}.
            </span>
          )}
          {!alreadyClosed && canFinalize && !nothingToSubmit && !blockedByPolicy && countsKnown && (
            <span className="text-xs text-gray-500">
              {draftCount} action plans will be sent.
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
