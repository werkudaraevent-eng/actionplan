// Which of a staff member's plans still need a progress update.
//
// A plan needs an update when all of these hold:
// - it belongs to the current year and its month is this month or earlier,
// - its status is still Open or On Progress (not Achieved / Not Achieved),
// - it has not been sent for grading (submission_status 'submitted') and is
//   not waiting for an approval, because staff cannot change it then.
// Plans from earlier months are marked overdue and listed first, oldest first.

const MONTH_INDEX = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

const OPEN_STATUSES = new Set(['Open', 'On Progress']);

export function getNeedsUpdate(plans, now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();

  return (plans || [])
    .filter((plan) => {
      const planMonth = MONTH_INDEX[plan?.month];
      if (planMonth === undefined) return false;
      if (Number(plan.year ?? year) !== year) return false;
      if (planMonth > month) return false;
      if (!OPEN_STATUSES.has(plan.status)) return false;
      if (plan.submission_status === 'submitted') return false;
      if (plan.is_drop_pending === true) return false;
      return true;
    })
    .map((plan) => ({ plan, isOverdue: MONTH_INDEX[plan.month] < month }))
    .sort((a, b) => {
      const monthDiff = MONTH_INDEX[a.plan.month] - MONTH_INDEX[b.plan.month];
      if (monthDiff !== 0) return monthDiff;
      // Open before On Progress: nothing has been reported on those yet
      if (a.plan.status !== b.plan.status) return a.plan.status === 'Open' ? -1 : 1;
      return String(a.plan.action_plan || '').localeCompare(String(b.plan.action_plan || ''));
    });
}
