// Raise this when the tour changes enough that people who already saw it should be
// shown the new one. Profiles store the version they completed.
export const ONBOARDING_VERSION = 1;

// Every step points at a `data-tour` attribute on a real element. A step whose target is
// not on screen is skipped rather than shown against nothing, so the same list can serve
// pages that differ by role without needing a variant per page.
//
// Keep these few. An introduction nobody finishes teaches nothing, and the app is
// discoverable enough that the tour only has to name the parts that are not obvious:
// where your work lives, how a status changes, and what closing a month does.
const COMMON_INTRO = {
  target: null,
  title: 'Welcome to Action Plan Tracker',
  body: 'A few quick steps to show you the parts that matter. Skip any time, and replay it later from your profile menu.',
};

const PROFILE_OUTRO = {
  target: 'profile-menu',
  title: 'All set',
  body: 'Open the Guide from here. It has step-by-step answers to common questions, and a button to replay this tour.',
};

const STEPS_BY_ROLE = {
  staff: [
    COMMON_INTRO,
    {
      target: 'nav-workspace',
      title: 'Your action plans',
      body: 'Every plan you are responsible for lives here. Only yours, not the whole department.',
    },
    {
      target: 'plans-table',
      title: 'Update straight from the table',
      body: 'Change a status from the Status column without opening the form. Every change is logged, so a mistake is easy to trace.',
    },
    {
      target: 'plans-table',
      title: 'Attach evidence',
      body: 'Open a plan to add evidence: a link or a file. This is what your grader reads when scoring it.',
    },
    PROFILE_OUTRO,
  ],
  leader: [
    COMMON_INTRO,
    {
      target: 'nav-dashboard',
      title: 'Department overview',
      body: 'Completion rate, verification score, and the split by division. Check here before you close the month.',
    },
    {
      target: 'nav-plans',
      title: 'Manage action plans',
      body: 'All of your team\'s plans. Change a status right in the table, and use the filters above to narrow the list.',
    },
    {
      target: 'readiness-panel',
      title: 'Closing the month',
      body: 'Sends every plan for this month to grading at once. Each plan must be Achieved or Not Achieved first; unfinished ones carry over to next month automatically.',
    },
    PROFILE_OUTRO,
  ],
  admin: [
    COMMON_INTRO,
    {
      target: 'nav-dashboard',
      title: 'Company overview',
      body: 'Every department\'s performance on one screen, broken down by department, division, or PIC.',
    },
    {
      target: 'nav-action-center',
      title: 'Grading queue',
      body: 'Submitted plans wait here for your grade. Not Achieved plans are scored 0 automatically and skip the queue.',
    },
    {
      target: 'nav-users',
      title: 'Managing people',
      body: 'Add users, set their department and division, and restrict a leader to their own division.',
    },
    {
      target: 'nav-settings',
      title: 'Settings',
      body: 'Monthly locking, grading, division hierarchy, and department restructuring are set here.',
    },
    PROFILE_OUTRO,
  ],
};

/**
 * Steps for a role, falling back to the staff tour for anything unrecognised — a person
 * with an unexpected role should still get an introduction, just the least privileged one.
 */
export function getOnboardingSteps(role) {
  const key = String(role || '').toLowerCase();
  if (key === 'admin' || key === 'administrator' || key === 'holding_admin') return STEPS_BY_ROLE.admin;
  if (key === 'leader' || key === 'dept_head' || key === 'executive') return STEPS_BY_ROLE.leader;
  return STEPS_BY_ROLE.staff;
}
