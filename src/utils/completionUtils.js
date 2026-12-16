/**
 * Verified completion logic — single source of truth.
 *
 * A plan only counts toward the official completion rate once an admin has
 * verified it: status 'Achieved' AND a non-null quality_score. Plans the user
 * marked Achieved but that are still awaiting a score are "claimed/pending"
 * and must NOT inflate completion rate or completion charts.
 */

export function isVerifiedAchieved(plan) {
  return plan?.status === 'Achieved' && plan?.quality_score != null;
}

export function isPendingVerification(plan) {
  return plan?.status === 'Achieved' && plan?.quality_score == null;
}

/**
 * Pending verification splits in two, because only one half is the admin's to act on:
 * - awaiting grading: the department submitted the month, so the plan is in the admin's
 *   grading queue (the queue only offers plans with submission_status 'submitted').
 * - awaiting submission: the PIC marked it Achieved but the month is still a draft, so the
 *   department has to submit it before anyone can grade it.
 */
export function isAwaitingGrading(plan) {
  return isPendingVerification(plan) && plan?.submission_status === 'submitted';
}

export function isAwaitingSubmission(plan) {
  return isPendingVerification(plan) && plan?.submission_status !== 'submitted';
}

export function countVerifiedAchieved(plans = []) {
  return plans.filter(isVerifiedAchieved).length;
}

export function countPendingVerification(plans = []) {
  return plans.filter(isPendingVerification).length;
}
