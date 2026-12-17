/**
 * Changelog data — update this file every release.
 *
 * Each entry has:
 * - version: semver string (e.g., "1.5.0")
 * - date: ISO date string (e.g., "2026-04-25")
 * - title: short release title
 * - changes: array of { type, description }
 *     type: 'feature' | 'improvement' | 'fix' | 'security'
 *
 * Entries should be ordered newest-first.
 */

export const CHANGELOG = [
  {
    version: '1.36.0',
    date: '2026-12-17',
    title: 'A Sidebar That Works With Keyboard and New Tabs',
    changes: [
      { type: 'fix', description: 'The cover of the Monthly Executive Report is readable again. Its text was white on a white background, on screen and in the printed PDF' },
      { type: 'improvement', description: 'Every menu item in the sidebar is now a real link: Ctrl or Cmd + click and middle click open it in a new tab, and screen readers announce which page is current' },
      { type: 'improvement', description: 'Opening a department, switching department, or switching company happens straight away. The half-second wait and the "Department Selected" and "Workspace Switched" messages are gone' },
      { type: 'improvement', description: 'An open department shows its two pages, Dashboard and Action Plans, above its divisions, and the page or division you are on is highlighted' },
      { type: 'improvement', description: 'The account menu closes with Escape, can be used with the arrow keys, and returns focus to its button when it closes' },
      { type: 'improvement', description: 'In the narrow sidebar, groups are separated by a visible line, each icon shows its name on hover and on keyboard focus, and Action Center shows a dot instead of a number that covered its icon' },
      { type: 'improvement', description: 'Staff and leaders with one department see its name under the company name at the top of the sidebar' },
      { type: 'improvement', description: 'The sidebar now always uses Werkudara blue. The Dark and Light sidebar themes are removed; the Light one did not have enough contrast to read' },
    ],
  },
  {
    version: '1.35.0',
    date: '2026-12-17',
    title: 'Faster First Load',
    changes: [
      { type: 'improvement', description: 'The app now downloads each page the first time you open it, instead of every page at once. Staff opening My Action Plans download about 1 MB of code instead of 3.4 MB, and chart, Excel, and PDF tools load only on the pages that use them' },
      { type: 'improvement', description: 'If the app is updated while you have it open, the next page you open reloads once to pick up the new version instead of failing to load' },
    ],
  },
  {
    version: '1.34.0',
    date: '2026-12-16',
    title: 'See What Needs Your Update First',
    changes: [
      { type: 'feature', description: 'My Action Plans now opens with a Needs your update list: your plans from this month and earlier that are still Open or On Progress and not yet submitted. Plans from earlier months are marked Overdue and listed first, and Update opens the plan straight away' },
      { type: 'improvement', description: 'Older plans that are past their lock date are counted under the list instead of getting an Update button, with a note to ask your department head for an unlock' },
      { type: 'fix', description: 'The Goal/Strategy column header in the plan table is now in English' },
    ],
  },
  {
    version: '1.33.2',
    date: '2026-12-16',
    title: 'One Bar per Strategy',
    changes: [
      { type: 'fix', description: 'Strategy charts no longer show the same strategy twice when plans spell it with different capital letters or spacing (for example "to Target HQL" and "to target HQL"). Those plans are now counted together under one bar, on the admin dashboard, the department dashboard, and in the AI report data' },
      { type: 'fix', description: 'Strategy and PIC bars with names that start the same no longer merge into one bar when their names are shortened for the chart' },
      { type: 'fix', description: 'Excel import saves a Goal/Strategy with the exact spelling from Settings when it matches one except for capital letters or spacing' },
    ],
  },
  {
    version: '1.33.1',
    date: '2026-12-16',
    title: 'Pending Verification Split by Who Has to Act',
    changes: [
      { type: 'fix', description: 'The dashboard no longer shows plans that are still in a draft month as "pending verify". Plans marked Achieved but not yet scored are now split into "to grade" (the month is submitted, so they are in the admin grading queue) and "not submitted" (the department still has to submit the month before they can be graded). The Division Breakdown table gets a "Not submitted" column for the same reason' },
    ],
  },
  {
    version: '1.33.0',
    date: '2026-12-15',
    title: 'The Whole App in English',
    changes: [
      { type: 'improvement', description: 'Every screen is now in English, including the login page, the product tour, the User Guide, division readiness, carry-over history, user management, and notifications' },
      { type: 'improvement', description: 'The changelog for every past release has been translated into English' },
      { type: 'improvement', description: 'Dates in exports, the changelog, and carry-over history use English month names' },
      { type: 'improvement', description: 'The User Guide moved to /guide. Old links to /panduan still open it' },
    ],
  },
  {
    version: '1.32.0',
    date: '2026-12-15',
    title: 'A Calmer Interface and the Werkudara Logo',
    changes: [
      { type: 'feature', description: 'The official Werkudara Group logo now appears in the browser tab, on the app icon when installed, and on the login page. These icons were blank before because the files were missing' },
      { type: 'improvement', description: 'Dashboard KPI cards now have a white background. Colour marks status only (green, amber, red), and Verified Completion Rate stands out in Werkudara blue. Card names are no longer cut off' },
      { type: 'improvement', description: 'Primary buttons use Werkudara blue, while Export Excel and Export PDF are now neutral gray. Red is kept for actions that delete' },
      { type: 'improvement', description: 'Emoji in notification titles, warnings, and filters were removed or replaced with icons. Decorative shadows and gradients were reduced' },
      { type: 'fix', description: 'Text on coloured labels, inactive tabs, and department names in the sidebar has more contrast so it is easier to read' },
    ],
  },
  {
    version: '1.31.2',
    date: '2026-12-15',
    title: 'Easier with a Keyboard, Easier to Read',
    changes: [
      { type: 'improvement', description: 'Every pop-up window now closes with Esc, keyboard focus stays inside the window while it is open, and returns to the button that opened it. When a confirmation sits on top of a form, Esc closes the confirmation first' },
      { type: 'improvement', description: 'Gray text is darker and the smallest text is now 12px so it can be read, including the numbers on KPI cards' },
      { type: 'improvement', description: 'Icon buttons, filter dropdowns, and date fields now have names that screen readers announce, and every button shows a hand cursor' },
      { type: 'fix', description: 'The browser bar colour when the app is opened on a phone is now Werkudara blue, not green' },
    ],
  },
  {
    version: '1.31.1',
    date: '2026-12-14',
    title: 'A Clearer Completion Rate Label',
    changes: [
      { type: 'improvement', description: 'The green dashboard card is renamed Verified Completion Rate, to make clear that it counts only Achieved plans an admin has verified. The formula is unchanged' },
      { type: 'improvement', description: 'The same card\'s footer now shows the figure including pending plans, for example "47.2% incl. 134 pending", so the gap with the Achieved card is visible at once' },
    ],
  },
  {
    version: '1.31.0',
    date: '2026-12-14',
    title: 'Evidence for Not Achieved Can Be Optional',
    changes: [
      { type: 'feature', description: 'New Require Evidence for Not Achieved toggle in Settings → Scoring & Policies. Admins can turn off the evidence requirement when a plan is marked Not Achieved. It stays required by default' },
      { type: 'improvement', description: 'The action plan form and status hints follow this setting: the required marker and the save button only ask for evidence on Not Achieved when the toggle is on. Achieved always requires evidence' },
    ],
  },
  {
    version: '1.30.0',
    date: '2026-11-18',
    title: 'AI Reads OneDrive Links',
    changes: [
      { type: 'feature', description: 'AI Evidence Assessment now opens OneDrive links (1drv.ms) through a reader Microsoft account that an admin connects. Word, Excel, PowerPoint, PDF, and images are read like uploaded files' },
      { type: 'feature', description: 'For a OneDrive folder link, the AI reads the list of files inside and the contents of up to the first 3 readable files' },
      { type: 'feature', description: 'New OneDrive Links card in Settings → System: connect the reader account with a Microsoft sign-in code, see the connected account, disconnect it, and test a link before using it' },
      { type: 'improvement', description: 'onedrive.live.com addresses copied from the browser bar after opening a 1drv link are now read too. Page addresses that are not share links get a note telling the PIC to use Share → Copy link' },
    ],
  },
  {
    version: '1.29.0',
    date: '2026-11-18',
    title: 'AI Reads Google Drive and SharePoint Links',
    changes: [
      { type: 'feature', description: 'AI Evidence Assessment now opens Google Sheets, Google Slides, Google Docs, and Google Drive files shared with "Anyone with the link", and grades their contents like an uploaded file' },
      { type: 'feature', description: 'SharePoint file links shared with "Anyone with the link" (Word, Excel, PowerPoint, PDF, images) are now downloaded and read by the AI' },
      { type: 'feature', description: 'For a Google Drive folder link, the AI reads the names, types, and dates of the files inside, so it can judge whether the requested evidence is in that folder' },
      { type: 'improvement', description: 'When a link cannot be opened, the Limitations note says why: sign-in required, a personal OneDrive link, a SharePoint folder, download blocked, a file over 10 MB, or a deleted file. That tells the PIC how to share the evidence again' },
      { type: 'improvement', description: 'Older evidence links stored only in the Proof of Evidence field are now read as well' },
    ],
  },
  {
    version: '1.28.0',
    date: '2026-11-18',
    title: 'AI Reads the Contents of Evidence Files',
    changes: [
      { type: 'feature', description: 'AI Evidence Assessment now reads the contents of uploaded files, not only their names. PDFs and images (JPG, PNG, GIF, WebP) are read directly by Claude when the Anthropic provider is selected, including scans and photos of documents' },
      { type: 'feature', description: 'Word (.docx), PowerPoint (.pptx), and Excel (.xlsx) contents are now extracted as text and graded by the AI, through Anthropic or a proxy. Old Excel files (.xls) are still graded by name only; save them as .xlsx so their contents can be read' },
      { type: 'improvement', description: 'When the AI cannot open a PDF or image (corrupt, password-protected, too large), grading still runs and the Limitations note names the files that were graded by name only' },
      { type: 'fix', description: 'Plans with PDF or image files now reuse the saved assessment when their evidence has not changed. Before, every re-assessment called the AI again and used tokens' },
    ],
  },
  {
    version: '1.27.0',
    date: '2026-11-18',
    title: 'AI Settings: API Key, Model Choice, and Connection Test',
    changes: [
      { type: 'feature', description: 'Admins can now choose the AI provider (Anthropic directly, or a proxy such as 9router) and save its API key straight from Settings → System, without opening Supabase. The key is stored encrypted on the server and, once saved, shows only its first and last characters' },
      { type: 'feature', description: 'Fast Model and Reasoning Model are now picked from the models that key can actually use, so there is no model name to type' },
      { type: 'feature', description: 'The Test Connection button sends one short request to each selected model and shows whether it worked, how long it took, or what went wrong (key rejected, model unavailable, timed out)' },
      { type: 'fix', description: 'AI Evidence Assessment and the Executive Report narrative now call the Claude API directly when the Anthropic provider is selected. Before, requests went out in proxy format with the 9router key and were rejected as "Invalid Anthropic API Key"' },
      { type: 'security', description: 'The API key is never stored in system settings that every user can read, and is never sent back to the browser' },
    ],
  },
  {
    version: '1.26.1',
    date: '2026-10-26',
    title: 'More Honest Failure Reasons',
    changes: [
      { type: 'fix', description: 'Plans a department reported as Achieved but that a reviewer scored below the priority target are now recorded as "Below Verification Target", not "Unspecified". For Jan to Apr 2026, this explains all 110 plans that had no reason before' },
      { type: 'feature', description: 'When a reviewer chooses Carry Over or Drop for a plan scored below target, the grading modal now asks for a failure reason from the same list departments use, so Risk & Bottleneck shows the real cause' },
      { type: 'improvement', description: 'The plan history records that reason on the change to Not Achieved, instead of "Root Cause: Not specified"' },
      { type: 'improvement', description: 'Department Dashboard and Monthly Executive Report now group failure reasons the same way as Company Dashboard and the All Action Plans filter' },
    ],
  },
  {
    version: '1.26.0',
    date: '2026-10-26',
    title: 'Dashboard Exports an AI Can Read Directly',
    changes: [
      { type: 'feature', description: 'Export as JSON on Company Dashboard now includes everything the dashboard shows for the chosen period and filters: KPI cards, monthly trend and comparison year, performance by department, division, priority, focus area, strategy, and PIC, and failure reasons by department' },
      { type: 'feature', description: 'The JSON file also holds each plan\'s details (evidence, reviewer notes, gap analysis, carry-over chain), grouped by initiative, and opens with an explanation of every number and how the data relates. An AI given this file can read and recalculate it without further explanation' },
      { type: 'improvement', description: 'Copy for AI Analysis now copies a summary of every widget with its definition, not only the KPI numbers' },
      { type: 'fix', description: 'Verification Score in the export now matches the card. Before, it used a different formula and was off by a few tenths' },
      { type: 'fix', description: 'Request Revision, Carry Over, and Drop in Action Center now show the right notification, not always "Grading Complete"' },
      { type: 'fix', description: 'Monthly Executive Report no longer turns into a blank screen when the selected period has unfinished division plans' },
    ],
  },
  {
    version: '1.25.3',
    date: '2026-10-22',
    title: 'Request Revision Works Again',
    changes: [
      { type: 'fix', description: 'The Request Revision button in Action Center no longer fails with ACTION_PLAN_FINALIZATION_RPC_REQUIRED. The month-close guard was also blocking every action that returns a plan to draft, when it only needed to guard the other direction: a plan becoming submitted' },
      { type: 'fix', description: 'The same fix restores other actions the guard blocked: revision decisions on Not Achieved plans, unlocking a single plan, recalling a month\'s report, and resetting a grade, one at a time or in bulk' },
      { type: 'security', description: 'A plan can still only become submitted through the official month close. Changing the time or submitter on a submitted plan is still rejected' },
    ],
  },
  {
    version: '1.25.2',
    date: '2026-10-16',
    title: 'Collapsed Sidebar Fix',
    changes: [
      { type: 'fix', description: 'The Action Center menu no longer shows its label when the sidebar is collapsed; the label spilled out of the box and covered the icon. It now shows as an icon like the other menus, with its name on hover' },
      { type: 'improvement', description: 'The number of items waiting in Action Center stays visible when collapsed, as a small count on the icon' },
    ],
  },
  {
    version: '1.25.1',
    date: '2026-09-14',
    title: 'Password Reset Links Ask for a New Password',
    changes: [
      { type: 'security', description: 'Opening a password reset link from email now always leads to the new-password form, not straight to the dashboard. Until a new password is saved, no other page can be opened with the session from that link' },
      { type: 'fix', description: 'Every password reset button (login page, reset page, and Team Management) now sends a link to the same page, so the behaviour no longer depends on where the link was requested' },
      { type: 'improvement', description: 'The new-password form has a cancel button that signs out, because the session from a reset link cannot open other pages' },
    ],
  },
  {
    version: '1.25.0',
    date: '2026-09-07',
    title: 'Department Renames Take Effect from a Chosen Month',
    changes: [
      { type: 'feature', description: 'Renaming a department now comes with the month it takes effect. Reports for earlier months keep the old name, so a January report does not change wording because the unit was renamed in October' },
      { type: 'improvement', description: 'The name for each period is used in the action plan table, monthly reports, and dashboard charts, wherever a number is tied to one period' },
      { type: 'improvement', description: 'The department code does not change, so every action plan, history entry, and assignment that points to it stays intact' },
    ],
  },
  {
    version: '1.24.1',
    date: '2026-09-04',
    title: 'Label Shape Fix in the Table',
    changes: [
      { type: 'fix', description: 'Labels in the Area to be Focus column no longer collide with their own curve. The pill shape grew its radius with the height, so text wrapping onto three lines was cut at the top and bottom corners; the label is now a softly rounded rectangle that keeps its shape at any length' },
      { type: 'improvement', description: 'Priority labels such as "UH (Ultra High)" stay on one line, and the column width is fixed so it does not shift with the content' },
    ],
  },
  {
    version: '1.24.0',
    date: '2026-09-04',
    title: 'Collapsible Sidebar',
    changes: [
      { type: 'feature', description: 'The sidebar can collapse to a column of icons with the button in its top corner. Every menu is still there and still clickable; only the labels are hidden, and each name appears when you hover its icon' },
      { type: 'improvement', description: 'The choice is remembered per device, so a sidebar collapsed on a small laptop does not collapse on another computer' },
      { type: 'improvement', description: 'When collapsed, the department code stays visible while the workspace and department pickers are hidden. Both are too wide for an icon column and come back when the sidebar expands' },
    ],
  },
  {
    version: '1.23.0',
    date: '2026-09-04',
    title: 'A User Guide for New Users',
    changes: [
      { type: 'feature', description: 'First-time users are now greeted by a short tour that highlights the important parts of the screen itself, the real buttons and menus rather than pictures. It can be skipped at any time' },
      { type: 'feature', description: 'The tour follows the role: staff are shown their own plans and how to attach evidence, leaders the month close, admins the grading queue and settings' },
      { type: 'improvement', description: 'The tour can be reopened any time from the profile menu at the bottom left, and the "already seen" flag is stored on the account, not the browser, so it does not reappear on another device' },
      { type: 'feature', description: 'Choosing Achieved or Not Achieved now shows what that status requires, right above the fields that ask for it, not just a red asterisk' },
      { type: 'improvement', description: 'The note also says what follows: an Achieved plan joins the grading queue, while Not Achieved is scored 0 automatically and graded by nobody. If the work is still going, choose On Progress; this was not written anywhere before' },
      { type: 'improvement', description: 'The evidence area explains when to use a file and when to use a link, and reminds you that a grader cannot read a locked link' },
      { type: 'feature', description: 'A new Guide page holds step-by-step answers to common questions: changing a status, attaching evidence, filtering the table, closing the month, reading and adjusting the dashboard. It is searchable, and its contents follow your role, so there are no instructions for screens you cannot open' },
      { type: 'improvement', description: 'The profile menu now opens the Guide page, and the short tour can be replayed from there' },
    ],
  },
  {
    version: '1.22.0',
    date: '2026-09-03',
    title: 'Division Dashboards and Month-Close Fixes',
    changes: [
      { type: 'fix', description: 'The month-close button had never worked since divisions were released: the server could not read the sign-in session and always refused with AUTHENTICATION_REQUIRED, for every role. It works now' },
      { type: 'fix', description: 'A month that is already closed no longer offers the "Close month" button. The panel now knows how many plans are left to send, so a month whose plans are all graded shows as done instead of inviting a click that is bound to fail' },
      { type: 'feature', description: 'The department dashboard can be filtered by division, and every KPI and chart on the page narrows with it, not just one widget' },
      { type: 'feature', description: 'New Division Breakdown panel: each division\'s completion rate with its plans, those waiting for a grade, and their scores. Divisions that filed nothing still appear, because those are the ones that need to be seen' },
      { type: 'feature', description: 'Admin Dashboard has a "Division" dimension on the Performance chart, next to Department and PIC' },
      { type: 'feature', description: 'The sidebar lists divisions under the open department; clicking one opens the dashboard already filtered' },
      { type: 'improvement', description: 'The month-close panel was rewritten: the title and explanation use plain language, a button that cannot be pressed says why, and 19 error codes became sentences you can act on. Before, only 3 were translated and the rest showed as raw codes' },
      { type: 'improvement', description: 'The division choice is kept in the page address, so a filtered view can be bookmarked, shared, and survives a refresh' },
      { type: 'improvement', description: 'Division views only appear for companies that turn on the division hierarchy; companies that do not see no change' },
      { type: 'fix', description: 'Options in the Department and Workspace dropdowns in the sidebar were unreadable. The text inherited the pale colour of the dark sidebar theme while the list was drawn on white, so only the highlighted row was visible' },
      { type: 'fix', description: 'Department changes an admin made could revert on reload. The org-structure sync used a 22 July snapshot that Team Management never updated, so moves after that date were silently undone. Twelve profiles were affected and have been restored to the current structure' },
      { type: 'fix', description: 'A secondary department can no longer replace someone\'s primary department when the org-structure sync runs' },
      { type: 'feature', description: 'New option on the user form: "Restrict to their division only". A ticked leader sees and edits only the action plans in their division, not the whole department; before, one division\'s head could read the other divisions\' work. It covers viewing, adding, editing, and deleting, and the person cannot lift the restriction themselves' },
      { type: 'improvement', description: 'The division restriction only applies in departments that have divisions. A leader who also serves in a department without divisions keeps that department in full, since there is no division there to restrict to' },
      { type: 'fix', description: 'The month-close panel respects the division restriction. Before, a restricted leader still saw the other divisions\' names and plan counts, and the Close Month button offered to send every plan in the department, including the neighbouring divisions\'' },
      { type: 'security', description: 'A leader restricted to their division cannot close the month for the whole department; the server rejects it, rather than only hiding the button. They mark their division ready, and the department head still decides when to close' },
      { type: 'feature', description: 'Division Leader status can be set straight from the user form in Team Management. Before, it was only in Admin Settings, far from where people are managed. The division leader is the one who can mark the division ready at month close' },
      { type: 'improvement', description: 'The division restriction is separate from Division Leader status: one limits what someone sees, the other grants the right to mark the month ready. Making someone a Division Leader never silently removes their access' },
    ],
  },
  {
    version: '1.21.0',
    date: '2026-08-28',
    title: 'Divisions in Bulk Operations and Reports by Period',
    changes: [
      { type: 'feature', description: 'Division filter and column in Bulk Operations. They only appear for companies with active divisions; other tenants see no change' },
      { type: 'feature', description: 'Plans that already have results, evidence, a grade, or a submission are now kept out of bulk sweeps, and the delete confirmation counts them explicitly, so the evidence behind reported figures is not deleted with them' },
      { type: 'feature', description: 'Reports group units by the period each unit operated, not by today\'s org structure. A unit that ran Jan to May shows those months and then stops, with a note of its active period' },
      { type: 'fix', description: 'Breakdown rows add up to the header figure again. Departments retired mid-year were counted in the total but missing from every breakdown, a gap of 97 plans (78 of them already graded)' },
      { type: 'fix', description: 'The "carried over from last month" badge no longer appears on ordinary plans. 96 plans across eleven departments carried the badge for chains they were never part of, because the old matching used action plan text that can repeat within a month' },
      { type: 'fix', description: 'The division choice follows the selected department and turns off when that department has no divisions. Before, impossible pairs such as CFC with an SM division could be chosen and always returned zero rows' },
      { type: 'fix', description: 'All Action Plans fills again when viewing all subsidiaries together (group context)' },
      { type: 'fix', description: 'Plans from departments that were folded into divisions now appear in Bulk Operations, mapped to their successor division' },
      { type: 'fix', description: 'PIC lookup during import is limited to the active company. The same name in two tenants could link to another tenant\'s profile and make the import fail' },
    ],
  },
  {
    version: '1.20.0',
    date: '2026-08-26',
    title: 'Bulk Delete, Divisions in Team Management, and Export Fixes',
    changes: [
      { type: 'feature', description: 'Delete plans in bulk across a month range; before, they had to go one by one. It uses the same soft delete: who, when, and a reason are required, so a mistaken sweep can still be restored' },
      { type: 'feature', description: 'Carry-over chain markers when sweeping a month range: amber means the chain started before the range and should probably be kept, gray means it started inside the range and is safe to delete' },
      { type: 'feature', description: 'Team Management shows each user\'s division, marks division leaders, filters by division, and sets membership right from the user form. Before, this was only possible in Admin Settings' },
      { type: 'fix', description: 'The Status column on import is finally read. The template had it, but every imported plan was forced to Open, so a backlog from a spreadsheet arrived without results and had to be typed again. An unrecognised value now fails its row instead of quietly becoming Open' },
      { type: 'fix', description: 'The Score column in every export is finally filled. It was always empty because it read a column that did not exist, so every backup ever taken was missing all its grades' },
      { type: 'fix', description: 'Exports now include the PIC for new plans, carry-over status, Late Level, Max Score, division, submission status, and the reference to the original plan' },
      { type: 'fix', description: 'The Data Management export is no longer silently cut off at 1000 rows' },
      { type: 'fix', description: 'Deleting and restoring a plan is now recorded in the activity log. Before, there was no trace of any deletion anywhere in the audit history' },
      { type: 'fix', description: 'Division codes on import are matched within the row\'s department, not by code alone. The same code in two departments could link to the wrong division' },
      { type: 'fix', description: 'Users from archived departments now show correctly with an Archived marker, and archived departments can be chosen again in Additional Access so access to old plans is not lost' },
      { type: 'improvement', description: 'Every table column can be sorted, with months in calendar order rather than alphabetical, which had put Aug before Jun when choosing a range to delete' },
    ],
  },
  {
    version: '1.19.0',
    date: '2026-08-20',
    title: 'Division Hierarchy and Scope Moves',
    changes: [
      { type: 'feature', description: 'Departments can now have divisions, turned on per company. Companies that do not turn it on see no change' },
      { type: 'feature', description: 'Move a department to become a division under another department, or promote a division to a standalone department, in one action from the Departments tab' },
      { type: 'feature', description: 'A division can mark its month "ready", and a department can only be finalized after its divisions report' },
      { type: 'improvement', description: 'A move applies from the chosen month onward. Plans, audit entries, and reports for earlier months keep their old scope, so a mid-year restructure does not rewrite history' },
      { type: 'improvement', description: 'Backdating into a closed month is still possible, but it must be requested explicitly with a written reason; only then do submitted plans move too' },
      { type: 'improvement', description: 'Archived units are never deleted. They leave the sidebar and new-plan input, but keep their history and can be opened from the Archived view' },
      { type: 'improvement', description: 'The department page shows the pre-move history of units folded into its divisions, so no data becomes unreachable after an old unit is retired' },
      { type: 'security', description: 'Every move runs as one complete transaction with a preview hash that rejects stale intent, so an old tab cannot apply a plan that has since changed' },
    ],
  },
  {
    version: '1.18.1',
    date: '2026-07-08',
    title: 'PIC Names in Excel Export Fixed',
    changes: [
      { type: 'fix', description: 'PIC names in the Excel export now match the table and the PDF; when the full name is empty, the email is used instead' },
      { type: 'fix', description: 'The per-department Excel export uses the same name lookup, so it no longer differs from the other exports' },
    ],
  },
  {
    version: '1.18.0',
    date: '2026-07-03',
    title: 'Usage Analytics',
    changes: [
      { type: 'feature', description: 'New Usage Analytics page: see when and how often users actually open the platform, not only when they submit' },
      { type: 'feature', description: 'An hour by day heatmap shows when users open the platform across the week' },
      { type: 'feature', description: 'A daily curve (opens and unique users) and an Active Users chart (DAU/WAU) with stickiness show engagement trends' },
      { type: 'feature', description: 'Engagement ratio per department (views vs writes). A high ratio means the team tracks actively instead of only recording at the deadline' },
      { type: 'improvement', description: 'Lightweight event tracking (page view, login, write) runs fire-and-forget, so it never slows down or interrupts the UI' },
    ],
  },
  {
    version: '1.17.0',
    date: '2026-07-02',
    title: 'Clickable Failure Reason Drill-Down',
    changes: [
      { type: 'feature', description: 'Rows in the Risk & Bottleneck widget\'s "By Reason" tab are now clickable and open All Action Plans filtered to Not Achieved and the chosen reason' },
      { type: 'improvement', description: 'The reason filter shows as a removable chip in All Action Plans, and the department and month scope from the dashboard carries over' },
    ],
  },
  {
    version: '1.16.0',
    date: '2026-07-02',
    title: 'Consolidated Unique Plan Count',
    changes: [
      { type: 'feature', description: 'The Total Plans card now shows the number of unique initiatives in its footer. Monthly repeats and carry-over chains count once, not once per month row' },
      { type: 'improvement', description: 'The unique figure only appears when there are repeats (unique < total), with a tooltip explanation so it does not confuse' },
    ],
  },
  {
    version: '1.15.0',
    date: '2026-06-22',
    title: 'Verified Completion Rate',
    changes: [
      { type: 'improvement', description: 'Completion rate and every completion chart now count only plans an admin has verified (Achieved and scored)' },
      { type: 'improvement', description: 'Plans a user marked Achieved but that are not yet verified no longer inflate the completion rate; they show as "+N pending verify" on the card' },
      { type: 'improvement', description: 'The completion rate tooltip shows the estimated rate if every pending plan were verified, so departments still see where they stand' },
      { type: 'improvement', description: 'The Achieved card still counts every plan users marked, with a "X verified · Y pending" sub-line so the verification gap is visible without hiding the status count' },
    ],
  },
  {
    version: '1.14.0',
    date: '2026-06-22',
    title: 'AI Executive Report: Per-Topic Analysis',
    changes: [
      { type: 'feature', description: 'Generate AI Report now analyses one topic per slide in sequence, so one slide failing or timing out does not wipe the others' },
      { type: 'feature', description: 'Each AI slide shows a headline, highlighted figures (chosen by the AI), and specific analysis points, with a retry per slide' },
      { type: 'improvement', description: 'The AI uses the reasoning model and gets topic-specific data (at-risk plan titles, PICs, blockers, carry-overs) so the analysis is sharp, not generic' },
      { type: 'improvement', description: 'Progressive rendering: each slide\'s AI status (pending, loading, done, error) is visible while generation runs' },
      { type: 'improvement', description: 'AI results per slide are now saved to the database, so finished slides are not lost when you leave the page and load again when you return' },
    ],
  },
  {
    version: '1.13.0',
    date: '2026-06-22',
    title: 'Open Card and Status Distribution',
    changes: [
      { type: 'feature', description: 'New "Open" card on All Action Plans for plans that are still Open (no update yet), which makes them easy to capture for reports' },
      { type: 'feature', description: 'Status Distribution panel with a stacked bar (Open, In Progress, Achieved, Not Achieved) and percentages, clickable to filter the table' },
      { type: 'improvement', description: 'The All Action Plans header uses a 2+5 layout: 2 scoring cards and the distribution panel on top, 5 status count cards below' },
    ],
  },
  {
    version: '1.12.0',
    date: '2026-06-22',
    title: 'Monthly Submission Matrix',
    changes: [
      { type: 'feature', description: 'Submission Matrix: a department by month grid to check quickly which departments have submitted their monthly action plans and which have not' },
      { type: 'feature', description: 'Status per cell: Finalized (all submitted), Partial (some, shown as x/y), Not submitted, and N/A (no plans)' },
      { type: 'feature', description: 'A footer with the percentage of departments finalized per month, and a percentage column per department across the year' },
      { type: 'improvement', description: 'Year filter and a new "Submission Matrix" item in the Overview section of the sidebar' },
    ],
  },
  {
    version: '1.11.0',
    date: '2026-06-08',
    title: 'Visual Executive Report',
    changes: [
      { type: 'improvement', description: 'Monthly Executive Report was rebuilt as a visual deck: completion trend, department ranking, priority calibration, and failure analysis charts (Recharts)' },
      { type: 'improvement', description: 'Each slide\'s insight is condensed into one short Verdict Line, so the report is no longer text-heavy' },
      { type: 'improvement', description: 'Priority calibration flags red automatically when Ultra High completion is lower than High' },
      { type: 'improvement', description: 'The failure slide flags a data blind spot when Unspecified reasons exceed 30%' },
      { type: 'improvement', description: 'AI insight focuses on the headline and board memo on the Decision Agenda slide; the report stays complete even when AI is not generated' },
      { type: 'feature', description: 'Needs Grading in Action Center is now a table with filters: search (plan, goal, PIC), department, month, and priority' },
      { type: 'fix', description: 'Confirm Resolution on an escalation no longer fails. The update uses the correct attention_level column and clears the blocker automatically' },
    ],
  },
  {
    version: '1.10.0',
    date: '2026-05-15',
    title: 'Monthly Executive Report Generator',
    changes: [
      { type: 'feature', description: 'Monthly Executive Report Generator: a 16:9 slide-sized HTML report for executive review and conversion to PPT or PDF' },
      { type: 'feature', description: 'The report covers a KPI snapshot, department performance, risk and bottleneck analysis, evidence quality, a carry-over watchlist, and an action agenda' },
      { type: 'feature', description: 'AI Narrative for the executive summary, risks, recommendations, and next actions, using a server-side Edge Function' },
      { type: 'improvement', description: 'AI Narrative now appears per slide as a Management Insight: diagnosis, implication, decision needed, and recommended action' },
      { type: 'improvement', description: 'The last slide is now an Executive Decision Agenda with a board memo, top decisions, and board questions' },
      { type: 'improvement', description: 'Generate AI Insights now uses a sharper management-analysis prompt with a headline insight, anomalies, a department spotlight, hidden risks, and action recommendations' },
      { type: 'improvement', description: 'A print mode for the report: the sidebar and filters are hidden and each slide prints as its own 16:9 page' },
    ],
  },
  {
    version: '1.9.0',
    date: '2026-05-13',
    title: 'AI Evidence Assessment',
    changes: [
      { type: 'feature', description: 'AI Evidence Assessment in the Grade Modal: an admin can ask the AI to compare the target evidence with what the user submitted' },
      { type: 'feature', description: 'Token usage is shown per analysis: an estimate before the call, input tokens, output tokens, total tokens, and cached result' },
      { type: 'feature', description: 'Admin Settings now configures AI Evidence Assessment: tunnel URL, model, timeout, enable/disable, and vision mode' },
      { type: 'security', description: 'The AI API key stays server-side in Supabase secrets; the Settings page only stores non-secret configuration' },
      { type: 'improvement', description: 'The analyze-evidence Edge Function stores the AI result, an evidence snapshot, token usage, a cache hash, and limitations for files or links it could not read' },
    ],
  },
  {
    version: '1.8.0',
    date: '2026-05-07',
    title: 'Bulk Operations',
    changes: [
      { type: 'feature', description: 'Bulk Operations page with PIC Transfer, to move every plan from one PIC to another (when someone resigns or moves)' },
      { type: 'feature', description: 'Bulk Update: select several plans and change PIC, Status, Category, or Focus Area at once' },
      { type: 'feature', description: 'Preview the affected plans before a transfer to see which plans will move' },
      { type: 'improvement', description: 'Searchable PIC dropdown in Bulk Operations: type a name or email to filter quickly' },
      { type: 'improvement', description: 'A custom confirmation modal replaces the browser\'s built-in dialog' },
      { type: 'fix', description: 'Search in the action plan table now finds PICs by name (before, it only searched the old text field)' },
      { type: 'improvement', description: 'PIC Transfer is now recorded in the Activity Log (audit trail) for every plan moved' },
      { type: 'improvement', description: 'Bulk Update is also recorded in the Activity Log, with the before and after values' },
      { type: 'improvement', description: 'PIC Transfer can move every month or only this month onward (older plans stay with the previous PIC)' },
    ],
  },
  {
    version: '1.7.2',
    date: '2026-05-07',
    title: 'Announcements and Fixes',
    changes: [
      { type: 'feature', description: 'System Announcement now shows as a global banner on every page, not only in maintenance mode' },
      { type: 'improvement', description: 'Users can dismiss an announcement (click X), and it comes back if an admin changes the message' },
      { type: 'improvement', description: 'Announcements are coloured by type: blue (Info), yellow (Warning), red (Critical)' },
      { type: 'feature', description: 'Quick Period Presets: click "This Month", "Last Month", "This Quarter", or "Year to Date" in the month filter to set a range without picking by hand' },
      { type: 'fix', description: 'Announcements now follow the signed-in user\'s company (before, they were hard-coded to one company)' },
      { type: 'security', description: 'Fixed a data leak on page refresh: another subsidiary\'s data no longer flashes before the page finishes loading' },
    ],
  },
  {
    version: '1.7.0',
    date: '2026-05-07',
    title: 'Dashboard Export and AI Analysis',
    changes: [
      { type: 'feature', description: 'Dashboard Export in 4 formats: PDF (visual screenshot), Excel (structured data), JSON (raw data), and Copy for AI (markdown to paste into ChatGPT or Claude)' },
      { type: 'feature', description: 'Copy for AI: one click copies a dashboard summary as a markdown table, ready to paste into an AI tool for analysis' },
      { type: 'improvement', description: 'Dashboard PDF breaks pages per widget, so no widget is split across pages' },
      { type: 'improvement', description: 'Dashboard PDF shows scrollable widgets in full (content expands automatically on export)' },
      { type: 'fix', description: 'The Risk & Bottleneck chart now shows the correct failure reasons from gap_category (before, always "Unspecified")' },
    ],
  },
  {
    version: '1.6.1',
    date: '2026-05-07',
    title: 'PDF Export, Sorting, and Security Fixes',
    changes: [
      { type: 'improvement', description: 'PDF Export: the table now fills the page width proportionally, with no empty space on the right' },
      { type: 'improvement', description: 'PDF Export: the PIC column now shows the full name (before, only "-")' },
      { type: 'improvement', description: 'PDF Export: the Proof of Evidence column is now a blue link you can click in a PDF viewer' },
      { type: 'fix', description: 'Sorting the PIC column in the action plan table now works correctly' },
      { type: 'fix', description: 'The maintenance banner now shows on the login page before a user tries to sign in' },
      { type: 'fix', description: 'The maintenance and sandbox banners no longer leave a gap or cut off the sidebar' },
      { type: 'security', description: 'Clone company attributes is now available to Holding Admins only' },
      { type: 'security', description: 'Sign-in during maintenance mode is now checked on the server; only admins can get in' },
      { type: 'security', description: 'Fixed cross-company data isolation in the carry-over duplicate check and history chain' },
    ],
  },
  {
    version: '1.6.0',
    date: '2026-04-25',
    title: 'Corporate Branding and Personalisation',
    changes: [
      { type: 'feature', description: 'Sidebar Theme Switcher: choose between 3 sidebar themes, Corporate (company blue), Dark, and Light' },
      { type: 'feature', description: 'Changelog page: a history of platform updates that every user can open, with a "New" badge in the sidebar when there is an update' },
      { type: 'improvement', description: 'Every accent colour changed from teal to corporate blue (#02378D): buttons, focus rings, loading, toasts, badges, and links' },
      { type: 'improvement', description: 'The login page was redesigned with a split-panel layout, company branding, and a responsive design' },
      { type: 'fix', description: 'Fixed text contrast in the light theme: the company switcher, holding admin section, and dropdowns are now clearly readable' },
    ],
  },
  {
    version: '1.5.0',
    date: '2026-04-25',
    title: 'Carry-Over Improvements and Sandbox Mode',
    changes: [
      { type: 'feature', description: 'Carry-over duplicate warning: the system detects and warns when a carry-over would create a duplicate plan in the target month' },
      { type: 'feature', description: 'A confirmation modal when saving a carry-over with a detected duplicate, at every entry point (Edit Plan, Resolution Wizard, Grading)' },
      { type: 'feature', description: 'Recurring Group ID: plans created by importing a month range or by repeat are linked automatically for more accurate duplicate detection' },
      { type: 'feature', description: 'Carry-over history in the Grade Modal and View Detail: a visual chain and the full history (score, feedback, dates) from the original month' },
      { type: 'feature', description: 'Carry-over filter in the action plan table: filter by carry-over level (Late Month 1, 2, 3+, or Non Carry Over)' },
      { type: 'feature', description: 'Sandbox Mode: create a sandbox company for testing without affecting production data, with a visual indicator (banner and amber sidebar)' },
      { type: 'feature', description: 'Clone Company Attributes: copy departments, settings, dropdown options, and sample plans from an existing subsidiary when creating a new company' },
      { type: 'fix', description: 'The Grade Modal now shows every attachment the user uploaded (before, only 1)' },
      { type: 'fix', description: 'The View Detail Modal now shows "Evidence (Target Output)", the description of the evidence the user must submit' },
      { type: 'fix', description: 'Fixed isFinal carry-over detection: the "final carry-over" warning now appears correctly in the Grade Modal and View Detail' },
      { type: 'improvement', description: 'Long names in the sidebar department list are truncated to stay on one line' },
      { type: 'improvement', description: 'The create subsidiary modal now scrolls instead of overflowing the viewport' },
    ],
  },
  {
    version: '1.4.0',
    date: '2026-04-24',
    title: 'Dynamic Carry-Over Levels',
    changes: [
      { type: 'feature', description: 'The carry-over penalty can now be configured with any number of levels (before, at most 2)' },
      { type: 'feature', description: 'Admins can set the penalty array in Settings, for example [80, 60, 40, 20]' },
      { type: 'improvement', description: 'Visual severity tiers for carry-over: amber (level 1), orange (level 2), rose (level 3+), red with a skull (final)' },
    ],
  },
];

/**
 * Get the latest version string from changelog.
 */
export function getLatestVersion() {
  return CHANGELOG.length > 0 ? CHANGELOG[0].version : '0.0.0';
}
