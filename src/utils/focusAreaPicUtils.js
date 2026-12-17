/**
 * Focus area PIC grading — the client-side mirror of can_grade_action_plan
 * (supabase/migrations/20261217100000_focus_area_pics.sql).
 *
 * A focus area PIC grades the submitted plans of their focus area in every department,
 * from the company's start year on. Admins keep grading everything. The server decides;
 * these helpers only decide what the page offers.
 */

/** Same matching as the database: case and outer spacing ignored, inner runs of spaces collapsed. */
export function normalizeFocusArea(label) {
  return String(label ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isGraded(plan) {
  return plan?.quality_score !== null && plan?.quality_score !== undefined;
}

/** Is this plan in one of my focus areas (any year, any status)? */
export function isInMyFocusAreas(plan, myFocusAreaKeys) {
  const key = normalizeFocusArea(plan?.area_focus);
  return key !== '' && myFocusAreaKeys.has(key);
}

/** Can a focus area PIC grade this plan now? */
export function canPicGradePlan(plan, { myFocusAreaKeys, startYear }) {
  if (!plan || plan.deleted_at) return false;
  if (!isInMyFocusAreas(plan, myFocusAreaKeys)) return false;
  if (Number(plan.year) < startYear) return false;
  return plan.submission_status === 'submitted' && !isGraded(plan);
}

/**
 * Split the plans of my focus areas for the review page.
 * - toGrade: submitted, not graded, from the start year on
 * - graded: graded, from the start year on
 * - inProgress: not submitted yet, from the start year on
 * - beforeStart: earlier years, graded by the admin
 */
export function groupFocusAreaPlans(plans, { myFocusAreaKeys, startYear }) {
  const groups = { toGrade: [], graded: [], inProgress: [], beforeStart: [] };
  (plans || []).forEach((plan) => {
    if (plan.deleted_at || !isInMyFocusAreas(plan, myFocusAreaKeys)) return;
    if (Number(plan.year) < startYear) groups.beforeStart.push(plan);
    else if (isGraded(plan)) groups.graded.push(plan);
    else if (plan.submission_status === 'submitted') groups.toGrade.push(plan);
    else groups.inProgress.push(plan);
  });
  return groups;
}
