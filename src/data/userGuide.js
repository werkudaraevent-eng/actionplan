/**
 * The procedures a tour cannot carry.
 *
 * A first-run tour is seen once and points at where things are. These are the
 * step-by-step answers people need at the moment of doing the work — how to change a
 * status, what an attachment should be, how a month is closed — and they need to be
 * re-readable next month, and the month after.
 *
 * Written against the interface as it exists: labels quoted here are the labels on
 * screen, so somebody following along is looking for the same words they read.
 *
 * `audience` decides who sees a section: 'all', 'leader' (leaders and above) or 'admin'.
 * Steps are plain strings; `note` is the thing people get wrong.
 */
export const USER_GUIDE = [
  {
    id: 'status',
    audience: 'all',
    title: 'Changing an action plan status',
    summary: 'The four statuses and what each one means.',
    steps: [
      'Open Manage Action Plans and find the row in the table.',
      'Click the badge in that row\'s STATUS column.',
      'Choose the status that fits.',
    ],
    table: {
      head: ['Status', 'Meaning'],
      rows: [
        ['Open', 'Not started yet.'],
        ['On Progress', 'Being worked on, not finished.'],
        ['Achieved', 'Finished and met. Evidence is required.'],
        ['Not Achieved', 'Will not be met. A cause analysis is required, and evidence too if an admin requires it in Settings.'],
      ],
    },
    note: 'Achieved and Not Achieved are final statuses. Choosing either one opens the plan form, because both need extra details. While the work is still going, use On Progress, not Not Achieved.',
  },
  {
    id: 'achieved',
    audience: 'all',
    title: 'Marking a plan Achieved',
    summary: 'What you must fill in, and what happens next.',
    steps: [
      'Change the status to Achieved. The plan form opens.',
      'Under Proof of Evidence, attach at least one piece of evidence.',
      'Save.',
    ],
    note: 'The admin grades from this evidence. An Achieved plan joins the grading queue after the month closes, and its score comes from the evidence, not from the status you chose.',
  },
  {
    id: 'not-achieved',
    audience: 'all',
    title: 'Marking a plan Not Achieved',
    summary: 'Needs evidence and a cause analysis.',
    steps: [
      'Change the status to Not Achieved. The plan form opens.',
      'Attach evidence of the work that was done.',
      'Fill in the red Non-Achievement Analysis section: choose a cause category, then explain.',
      'Save.',
    ],
    note: 'A Not Achieved plan is scored 0 automatically and skips the grading queue, so no admin will grade it. Do not use it for work that is still going; that throws away a score you could still earn.',
  },
  {
    id: 'evidence',
    audience: 'all',
    title: 'Attaching evidence: a file or a link',
    summary: 'Two ways, each for a different kind of proof.',
    steps: [
      'In the plan form, find the Proof of Evidence section.',
      'The first tab uploads a file. Click the area or drag the file onto it.',
      'The second tab adds a link. Paste the address, give it a short title, then add it.',
      'A plan can have several attachments.',
    ],
    table: {
      head: ['Use', 'For'],
      rows: [
        ['File', 'Something finished: a PDF report, event photos, an Excel summary. Up to 10 MB per file.'],
        ['Link', 'Something that lives elsewhere: Google Drive, a spreadsheet, a dashboard.'],
      ],
    },
    note: 'A grader cannot open a locked link, which is the same as attaching nothing. Check that other people can open it before you save.',
  },
  {
    id: 'filter',
    audience: 'all',
    title: 'Filtering and searching',
    summary: 'Narrow the table to what you are looking for.',
    steps: [
      'The search box at the top left searches goals, PIC names, and strategies.',
      'The month picker sets the range, for example Jun to Jun for a single month.',
      'All Divisions, All Status, and All Priority filter by their own column.',
      'Carry Over shows plans continued from an earlier month.',
      'Columns chooses which columns appear and in what order.',
      'Clear resets every filter.',
    ],
    note: 'The month filter controls the month-close panel. The panel only appears when you pick a single month, not a range such as Jan to Dec.',
  },
  {
    id: 'close-month',
    audience: 'leader',
    title: 'Closing the month and sending it for grading',
    summary: 'Sends every plan for one month at once.',
    steps: [
      'Pick a single month in the month picker. The close panel appears above the table.',
      'Make sure no plan is still Open or On Progress. The panel lists the ones in the way, and each links straight to its row.',
      'If your department has divisions, each division leader marks their division ready first.',
      'Press Close month & send for grading.',
    ],
    note: 'Closing cannot be undone from this page. Every plan moves to submitted, Not Achieved plans are scored 0 at once, and unfinished plans carry over to next month automatically.',
  },
  {
    id: 'division-ready',
    audience: 'leader',
    title: 'Marking a division ready',
    summary: 'For division leaders, before the department closes.',
    steps: [
      'Pick a single month so the close panel appears.',
      'Find your division\'s box and press Mark ready.',
    ],
    note: 'The button only works once every plan in your division has a final status. Marking ready sends nothing: it signals that your division is done. The department head sends the plans when closing the month.',
  },
  {
    id: 'dashboard',
    audience: 'all',
    title: 'Reading the dashboard',
    summary: 'What the numbers on the top cards mean.',
    table: {
      head: ['Number', 'Meaning'],
      rows: [
        ['Verified Completion Rate', 'The share of plans that are Achieved and already graded by an admin. Achieved plans waiting for a grade are not counted here. The small figure below it ("incl. N pending") is the rate if those waiting plans were counted.'],
        ['Verification Score', 'The average score admins gave to the attached evidence.'],
        ['Total Plans', 'The number of plans in the period on screen.'],
        ['Achieved / In Progress / Not Achieved', 'How the statuses split in that period.'],
      ],
    },
    note: 'Verified Completion Rate counts only verified plans on purpose, so it can be lower than the Achieved count you see. The gap is the plans still waiting for a grade.',
  },
  {
    id: 'dashboard-settings',
    audience: 'all',
    title: 'Adjusting the dashboard view',
    summary: 'Change the period and the angle.',
    steps: [
      'The year picker sets the fiscal year shown.',
      'The period picker chooses Full Year, a quarter, or your own month range under Custom.',
      'All Priorities filters by priority level.',
      'If the department has divisions, the division picker narrows the whole page, not just one chart.',
      'The Score and Completion switch changes what the charts are based on.',
      'The dropdown in each chart\'s corner changes its breakdown, for example by department, division, or PIC.',
    ],
    note: 'The division choice is kept in the page address, so a filtered view can be bookmarked or sent to a colleague.',
  },
  {
    id: 'grading',
    audience: 'admin',
    title: 'Grading submitted plans',
    summary: 'The grading queue after a month closes.',
    steps: [
      'Open Action Center from the sidebar.',
      'Open a plan and check the attached evidence.',
      'Give a score, or send it back for revision with a note.',
    ],
    note: 'Only Achieved plans arrive here. Not Achieved plans were scored 0 when the month closed and need no grade.',
  },
  {
    id: 'users',
    audience: 'admin',
    title: 'Managing users, divisions, and access',
    summary: 'Who can see and work on what.',
    steps: [
      'Open Team Management from the sidebar.',
      'The primary department is where someone mainly works; Additional Access gives read and write access to other departments.',
      'If the department has divisions, choose the division on the same form.',
      'Tick Division leader if the person may mark their division ready.',
      'Tick Restrict to their division only if a leader should see only their division, not the whole department.',
    ],
    note: 'The two ticks are separate and do not follow each other. Division leader grants a permission; Restrict to their division only limits what they see. A person can have either, both, or neither.',
  },
];

/** Sections visible to a role. Admins see everything, leaders see everything but admin work. */
export function getGuideSections(role) {
  const key = String(role || '').toLowerCase();
  const isAdmin = key === 'admin' || key === 'administrator' || key === 'holding_admin';
  const isLeader = isAdmin || key === 'leader' || key === 'dept_head' || key === 'executive';

  return USER_GUIDE.filter((section) => {
    if (section.audience === 'admin') return isAdmin;
    if (section.audience === 'leader') return isLeader;
    return true;
  });
}

/** Case-insensitive search across everything a section says, so nothing is unfindable. */
export function searchGuide(sections, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return sections;
  return sections.filter((section) => {
    const haystack = [
      section.title,
      section.summary,
      section.note,
      ...(section.steps || []),
      ...(section.table?.rows || []).flat(),
    ].join(' ').toLowerCase();
    return haystack.includes(q);
  });
}
