/**
 * Sidebar colours. Each theme maps semantic roles to Tailwind classes.
 *
 * There used to be three themes a user could pick from (Corporate, Dark, Light). Only
 * the sidebar changed with them, the Light one failed contrast in five places, and
 * Werkudara blue is the product's identity, so Corporate is now the only one. A
 * `sidebar_theme` value left in localStorage by the old picker is simply ignored.
 *
 * Corporate Blue: #02378D
 */
export const CORPORATE_THEME = {
  id: 'corporate',
  container: 'bg-[#02378D]',
  headerBorder: 'border-[#01296a]',
  textPrimary: 'text-white',
  textSecondary: 'text-blue-200',
  textMuted: 'text-blue-100',
  navActive: 'bg-white/20 text-white',
  navHover: 'hover:bg-white/10 hover:text-white',
  navText: 'text-blue-100',
  selectBg: 'bg-[#01296a]',
  selectBorder: 'border-blue-400/30',
  selectText: 'text-blue-100',
  badgeBg: 'bg-[#01296a]/60',
  divider: 'border-white/10',
  // The line between groups in the icon rail. A background, not a border colour: the
  // rule is an empty 1px box, so a border class left it invisible.
  rule: 'bg-white/15',
  // A plain mark when a company has no logo_url: the company's initial on a flat tile.
  logoFallback: 'bg-white/15',
};

// Sandbox companies get amber, so nobody mistakes test data for the real thing.
export const SANDBOX_THEME = {
  id: 'sandbox',
  container: 'bg-amber-800',
  headerBorder: 'border-amber-700',
  textPrimary: 'text-white',
  textSecondary: 'text-amber-300',
  textMuted: 'text-amber-100',
  navActive: 'bg-amber-600 text-white',
  navHover: 'hover:bg-amber-700/50 hover:text-white',
  navText: 'text-amber-100',
  selectBg: 'bg-amber-900/80',
  selectBorder: 'border-amber-600',
  selectText: 'text-amber-100',
  badgeBg: 'bg-amber-900/30',
  divider: 'border-amber-700/50',
  rule: 'bg-amber-600/60',
  logoFallback: 'bg-amber-600',
};

// Collapsed sidebar preference: a per-device display choice, not something that belongs
// to the account. Someone who narrows the sidebar on a small laptop should not have it
// narrowed on their desktop.
//
// Kept separately for wide screens and for screens under 1280px. With nothing saved, a
// wide screen starts with the full sidebar and a narrow one with the rail.
const COLLAPSED_KEYS = { wide: 'sidebar_collapsed', narrow: 'sidebar_collapsed_narrow' };

export function getSavedSidebarCollapsed(screen = 'wide') {
  const saved = localStorage.getItem(COLLAPSED_KEYS[screen]);
  if (saved === null) return screen === 'narrow';
  return saved === 'true';
}

export function saveSidebarCollapsed(screen, collapsed) {
  localStorage.setItem(COLLAPSED_KEYS[screen], collapsed ? 'true' : 'false');
}

// Whether the admin department list is unfolded. Same kind of choice as the rail: it
// stays on this device. Folded by default, so the menu fits a laptop screen.
export function getSavedDeptsOpen() {
  return localStorage.getItem('sidebar_depts_open') === 'true';
}

export function saveDeptsOpen(open) {
  localStorage.setItem('sidebar_depts_open', open ? 'true' : 'false');
}
