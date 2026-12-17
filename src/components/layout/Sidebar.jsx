import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import * as Tooltip from '@radix-ui/react-tooltip';
import { Building2, LogOut, LayoutDashboard, ClipboardList, Table, Settings, Users, ListChecks, UserCircle, ChevronDown, ChevronRight, History, Shield, Gavel, Crown, Globe, ScrollText, Layers, Presentation, CalendarCheck, Activity, Network, Compass, PanelLeftClose, PanelLeftOpen, Target } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDepartmentContext } from '../../context/DepartmentContext';
import { useCompanyContext } from '../../context/CompanyContext';
import { useDepartments } from '../../hooks/useDepartments';
import { useDivisions } from '../../hooks/useDivisions';
import { usePermission } from '../../hooks/usePermission';
import { useMyFocusAreas } from '../../hooks/useMyFocusAreas';
import { supabase } from '../../lib/supabase';
import { getLatestVersion } from '../../data/changelog';
import { CORPORATE_THEME, SANDBOX_THEME, getSavedSidebarCollapsed, saveSidebarCollapsed, getSavedDeptsOpen, saveDeptsOpen } from '../../data/sidebarThemes';

// A native <option> inherits its colour from the <select>, but the OS paints the open
// list on its own background rather than the select's. The sidebar sets pale text for
// the closed control, so the options came out nearly white on the white popup and only
// the highlighted row, which the OS repaints with system colours, could be read.
//
// Pinning the list to dark-on-white keeps it legible on both platforms, instead of
// depending on whatever the popup happens to be drawn with.
const OPTION_LIST_STYLES = '[&>option]:bg-white [&>option]:text-gray-900 [&>option:disabled]:text-gray-400';

// In the icon rail a destination has no visible words, so its name has to appear on
// hover and on keyboard focus alike. A `title` tooltip does neither reliably: it waits
// a second and never shows for focus. Radix renders into a portal, so the nav's own
// scroll container does not clip it either.
function RailTip({ label, show, children }) {
  if (!show) return children;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="right"
          sideOffset={10}
          className="z-[9999] rounded-md bg-gray-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg"
        >
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

// One destination in the menu. A real link, so it opens in a new tab with Ctrl/Cmd+click
// or a middle click, shows its address on hover, and tells a screen reader which page
// is current.
function NavItem({ to, icon: Icon, label, active, collapsed, theme, tour, count = 0, countLabel, idleClass, activeClass, className = 'mb-1' }) {
  const name = count > 0 ? `${label}, ${countLabel} waiting` : label;
  return (
    <RailTip label={name} show={collapsed}>
      <Link
        to={to}
        data-tour={tour}
        aria-current={active ? 'page' : undefined}
        aria-label={collapsed ? name : undefined}
        className={`relative w-full py-2.5 rounded-lg transition-colors flex items-center gap-2 ${collapsed ? 'justify-center px-0' : 'px-3'} ${className} ${active ? (activeClass || theme.navActive) : (idleClass || `${theme.navText} ${theme.navHover}`)}`}
      >
        <Icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
        {collapsed ? (
          // No room for a number beside a 16px icon, so the rail marks that something
          // is waiting and the tooltip and accessible name carry the count.
          count > 0 && <span aria-hidden="true" className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-400" />
        ) : (
          <>
            <span className="text-sm flex-1 min-w-0 truncate">{label}</span>
            {count > 0 && (
              <span className="bg-red-600 text-white text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                {countLabel}
              </span>
            )}
          </>
        )}
      </Link>
    </RailTip>
  );
}

function GroupLabel({ collapsed, theme, children, className = '' }) {
  if (collapsed) return <div className={`h-px my-3 mx-2 ${theme.rule}`} aria-hidden="true" />;
  return <p className={`${theme.textSecondary} text-xs uppercase tracking-wider mb-2 px-2 ${className}`}>{children}</p>;
}

const NARROW_QUERY = '(max-width: 1279px)';

function useNarrowScreen() {
  const [narrow, setNarrow] = useState(() => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(NARROW_QUERY).matches);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const query = window.matchMedia(NARROW_QUERY);
    const onChange = (event) => setNarrow(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return narrow;
}

const MENU_ITEM = 'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-gray-200 outline-none cursor-pointer data-[highlighted]:bg-white/10 data-[highlighted]:text-white';

export default function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, isAdmin, isHoldingAdmin, isExecutive, isStaff, departmentCode, signOut } = useAuth();
  const { currentDept, accessibleDepts, switchDept, hasMultipleDepts } = useDepartmentContext();
  const { can } = usePermission();
  const { companies, activeCompanyId, activeCompany, setActiveCompanyId, canSwitchCompany, isHoldingContext, isSandbox } = useCompanyContext();
  // Focus area PICs get their grading page in the workspace menu (admins grade everywhere already).
  const { isPic: isFocusAreaPic } = useMyFocusAreas(isHoldingContext ? null : activeCompanyId);

  // MULTI-TENANT: Use company-scoped departments for the sidebar list
  // This is the same hook used by DepartmentContext, scoped to activeCompanyId
  const { departments, loading: deptLoading } = useDepartments(activeCompanyId);

  // Divisions hang under their department in the list below. A company that never
  // enabled the hierarchy gets an empty list and the tree stays flat, exactly as before.
  const { divisions, hierarchyEnabled } = useDivisions(activeCompanyId);
  const divisionsByDept = useMemo(() => {
    if (!hierarchyEnabled) return new Map();
    const grouped = new Map();
    for (const division of divisions) {
      if (!grouped.has(division.department_code)) grouped.set(division.department_code, []);
      grouped.get(division.department_code).push(division);
    }
    return grouped;
  }, [divisions, hierarchyEnabled]);

  // Collapsed to an icon rail. Everything keeps its place and its icon; only the words
  // and the controls too wide to survive 64px are withheld.
  //
  // Below 1280px the full sidebar takes a quarter of the screen, so there it starts as
  // a rail. Each width keeps its own choice: widening the sidebar on a small laptop does
  // not widen it on a desktop monitor, and the other way round.
  const isNarrowScreen = useNarrowScreen();
  const [collapsedWide, setCollapsedWide] = useState(() => getSavedSidebarCollapsed('wide'));
  const [collapsedNarrow, setCollapsedNarrow] = useState(() => getSavedSidebarCollapsed('narrow'));
  const collapsed = isNarrowScreen ? collapsedNarrow : collapsedWide;
  const toggleCollapsed = () => {
    const screen = isNarrowScreen ? 'narrow' : 'wide';
    const setter = isNarrowScreen ? setCollapsedNarrow : setCollapsedWide;
    setter((previous) => {
      saveSidebarCollapsed(screen, !previous);
      return !previous;
    });
  };

  // The department list grows with the company and used to push System, and Admin
  // Settings with it, below the bottom of a 900px laptop screen. Folded, it shows only
  // the department in view, so the menu keeps one height however many there are.
  const [deptsOpen, setDeptsOpen] = useState(getSavedDeptsOpen);
  const toggleDepts = () => {
    setDeptsOpen((previous) => {
      saveDeptsOpen(!previous);
      return !previous;
    });
  };

  const theme = isSandbox ? SANDBOX_THEME : CORPORATE_THEME;

  // Check if user has unread changelog entries
  const [hasNewChangelog, setHasNewChangelog] = useState(() => {
    const lastSeen = localStorage.getItem('changelog_last_seen');
    const latest = getLatestVersion();
    return lastSeen !== latest;
  });

  // Re-check when navigating away from changelog page
  useEffect(() => {
    const lastSeen = localStorage.getItem('changelog_last_seen');
    const latest = getLatestVersion();
    setHasNewChangelog(lastSeen !== latest);
  }, [location.pathname]);

  // Pending unlock requests count (Admin only)
  const [pendingCount, setPendingCount] = useState(0);

  // Pending drop requests count (Admin + Executive)
  const [pendingDropCount, setPendingDropCount] = useState(0);

  const [showUserMenu, setShowUserMenu] = useState(false);

  // Switching company or department used to wait half a second behind a spinner and
  // then announce itself in a toast. The page heading already says where you are, so
  // both were only delay. The pages show their own loading state while data arrives.
  const handleWorkspaceSwitch = (newCompanyId) => {
    if (newCompanyId === activeCompanyId) return;
    setActiveCompanyId(newCompanyId);
  };

  const handleDeptDropdownSwitch = (newCode, navigateTo) => {
    if (newCode === currentDept) return;
    switchDept(newCode);
    navigate(navigateTo);
  };

  useEffect(() => {
    if (!isAdmin || !supabase) return;

    // Fetch initial count — scoped to active company
    // Count BATCHES (grouped by dept+month+year+requester), not raw items
    const fetchCount = async () => {
      let query = supabase
        .from('action_plans')
        .select('department_code, month, year, unlock_requested_by')
        .eq('unlock_status', 'pending')
        .is('deleted_at', null);

      // MULTI-TENANT: scope to active company
      if (activeCompanyId) {
        query = query.eq('company_id', activeCompanyId);
      }

      const { data, error } = await query;
      if (!error && data) {
        // Group by batch key to count actionable requests
        const batches = new Set(
          data.map(r => `${r.department_code}-${r.month}-${r.year}-${r.unlock_requested_by}`)
        );
        setPendingCount(batches.size);
      }
    };

    fetchCount();

    // Subscribe to changes
    const channel = supabase
      .channel('pending_unlock_count')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'action_plans' },
        () => fetchCount()
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [isAdmin, activeCompanyId]);

  // Fetch pending drop requests count (Admin + Executive) — from action_plans directly
  useEffect(() => {
    if (!isAdmin && !isExecutive) return;
    if (!supabase) return;

    const fetchDropCount = async () => {
      let query = supabase
        .from('action_plans')
        .select('*', { count: 'exact', head: true })
        .eq('is_drop_pending', true)
        .is('deleted_at', null);

      // MULTI-TENANT: scope to active company
      if (activeCompanyId) {
        query = query.eq('company_id', activeCompanyId);
      }

      const { count, error } = await query;
      if (!error) setPendingDropCount(count || 0);
    };

    fetchDropCount();

    const channel = supabase
      .channel('pending_drop_count')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'action_plans' },
        () => fetchDropCount()
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [isAdmin, isExecutive, activeCompanyId]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  // Get department name for dept_head users
  const getUserDeptName = () => {
    const dept = departments.find((d) => d.code === departmentCode);
    return dept ? dept.name : departmentCode;
  };

  const isActive = (path) => location.pathname === path;
  const isInDept = (code) => location.pathname.startsWith(`/dept/${code}/`);
  const activeDivision = new URLSearchParams(location.search).get('division');

  const actionCenterCount = pendingDropCount + (isAdmin ? pendingCount : 0);
  const actionCenterCountLabel = actionCenterCount > 99 ? '99+' : actionCenterCount;

  // Staff and leaders with one department used to see its name as loose text under the
  // menu, where it looked like a link and was not one. It belongs with the company name.
  const showOwnDeptInHeader = !isAdmin && !isExecutive && !hasMultipleDepts && !!departmentCode;
  const headerSubtitle = isSandbox ? 'Sandbox Environment' : showOwnDeptInHeader ? getUserDeptName() : 'Action Plan Tracker';

  const navProps = { collapsed, theme };
  const userName = profile?.full_name || 'Account';
  const roleLabel = isHoldingAdmin ? 'Holding Admin' : isAdmin ? 'Administrator' : isExecutive ? 'Executive' : isStaff ? 'Staff' : 'Leader';
  const userMenuName = `${userName}, account menu${hasNewChangelog ? ', new updates in changelog' : ''}`;

  return (
    <Tooltip.Provider delayDuration={150}>
    <aside aria-label="Sidebar" className={`${collapsed ? 'w-16 min-w-16' : 'w-64 min-w-64'} flex-shrink-0 ${theme.container} h-full flex flex-col relative z-40 transition-[width] duration-200`}>
      {/* Header — Dynamic Tenant Branding */}
      <div className={`${collapsed ? 'p-2' : 'p-4'} border-b ${theme.headerBorder} flex-shrink-0`}>
        <div className={`flex items-center ${collapsed ? 'flex-col gap-2' : 'gap-3'}`}>
          <div className="w-9 h-9 flex-shrink-0 rounded-lg overflow-hidden shadow-sm">
            {activeCompany?.logo_url ? (
              <div className="w-full h-full bg-white rounded-lg border border-white/20 p-1 flex items-center justify-center">
                <img
                  src={activeCompany.logo_url}
                  alt={activeCompany.name}
                  className="w-full h-full object-contain"
                  onError={(e) => { e.target.parentElement.style.display = 'none'; e.target.parentElement.nextSibling.style.display = 'flex'; }}
                />
              </div>
            ) : null}
            <div
              className={`w-full h-full ${theme.logoFallback} rounded-lg flex items-center justify-center ${activeCompany?.logo_url ? 'hidden' : ''}`}
            >
              <span className={`${theme.textPrimary} font-bold text-sm`}>
                {(activeCompany?.name || 'W').charAt(0).toUpperCase()}
              </span>
            </div>
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className={`${theme.textPrimary} font-bold text-sm truncate`} title={activeCompany?.name || 'Werkudara Group'}>
                {activeCompany?.name || 'Werkudara Group'}
              </p>
              <p className={`${theme.textSecondary} text-xs truncate`} title={headerSubtitle}>
                {headerSubtitle}
              </p>
            </div>
          )}

          {/* Stays reachable in both states: beside the name when open, under the mark
              when railed, since a rail has no room for anything on the same line. */}
          <RailTip label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} show>
            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              className={`flex-shrink-0 p-1.5 rounded-lg transition-colors ${theme.navText} ${theme.navHover}`}
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" aria-hidden="true" /> : <PanelLeftClose className="w-4 h-4" aria-hidden="true" />}
            </button>
          </RailTip>
        </div>
      </div>

      {/* Company Switcher — visible only to holding_admin with multiple companies */}
      {canSwitchCompany && !collapsed && (
        <div className="px-3 pb-3 pt-3 flex-shrink-0">
          <div className="bg-amber-500/15 border-amber-500/30 border rounded-lg p-2.5">
            <label htmlFor="company-switcher" className="text-amber-300 text-xs uppercase tracking-wider font-semibold flex items-center gap-1.5 mb-1.5">
              {isHoldingContext ? (
                <>
                  <Globe className="w-3 h-3" aria-hidden="true" />
                  Active Context: Holding
                </>
              ) : (
                <>
                  <Building2 className="w-3 h-3" aria-hidden="true" />
                  Active Subsidiary
                </>
              )}
            </label>
            <select
              id="company-switcher"
              value={activeCompanyId || ''}
              onChange={(e) => handleWorkspaceSwitch(e.target.value)}
              className={`w-full max-w-full ${theme.selectBg} ${theme.selectText} ${OPTION_LIST_STYLES} text-sm rounded-md px-2.5 py-1.5 border border-amber-500/40 focus:border-amber-400 focus:ring-1 focus:ring-amber-400/50 outline-none appearance-none cursor-pointer transition-all hover:opacity-90 overflow-hidden text-ellipsis`}
              style={{ backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%23fbbf24' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`, backgroundPosition: 'right 0.5rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.25rem' }}
            >
              {/* Holding entity at the top */}
              {companies.filter(c => c.name === 'Werkudara Group').map(c => (
                <option key={c.id} value={c.id}>
                  Group Overview
                </option>
              ))}
              {/* Separator */}
              {companies.some(c => c.name === 'Werkudara Group') && companies.some(c => c.name !== 'Werkudara Group') && (
                <option disabled>{'\u2500\u2500 Subsidiaries \u2500\u2500'}</option>
              )}
              {/* Operational subsidiaries */}
              {companies.filter(c => c.name !== 'Werkudara Group').map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Navigation - Scrollable with thin scrollbar on hover */}
      <nav aria-label="Main" className={`flex-1 overflow-y-auto scrollbar-hover ${collapsed ? 'p-2' : 'p-3'}`}>
        {isAdmin || isExecutive ? (
          <>
            {/* ADMIN/EXECUTIVE VIEW: Full menu (read-only for Executive) */}
            <GroupLabel {...navProps}>Overview</GroupLabel>
            <NavItem {...navProps} to="/dashboard" icon={LayoutDashboard} label="Company Dashboard" tour="nav-dashboard" active={isActive('/dashboard')} />
            <NavItem {...navProps} to="/plans" icon={ListChecks} label="All Action Plans" tour="nav-plans" active={isActive('/plans')} />
            <NavItem {...navProps} to="/action-center" icon={Gavel} label="Action Center" tour="nav-action-center" active={isActive('/action-center')} count={actionCenterCount} countLabel={actionCenterCountLabel} />
            <NavItem {...navProps} to="/reports/monthly-executive" icon={Presentation} label="Executive Report" active={isActive('/reports/monthly-executive')} />
            <NavItem {...navProps} to="/reports/submission-matrix" icon={CalendarCheck} label="Submission Matrix" active={isActive('/reports/submission-matrix')} />
            <NavItem {...navProps} to="/reports/usage-analytics" icon={Activity} label="Usage Analytics" active={isActive('/reports/usage-analytics')} className="mb-3" />

            {(() => {
              const toggleName = deptsOpen ? 'Show only the current department' : `Show all ${departments.length} departments`;
              return (
                <RailTip label={toggleName} show={collapsed}>
                  <button
                    type="button"
                    onClick={toggleDepts}
                    aria-expanded={deptsOpen}
                    aria-controls="sidebar-department-list"
                    aria-label={collapsed ? toggleName : undefined}
                    className={`w-full py-2.5 mb-1 rounded-lg transition-colors flex items-center gap-2 ${collapsed ? 'justify-center px-0' : 'px-3'} ${theme.navText} ${theme.navHover}`}
                  >
                    <Building2 className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                    {!collapsed && <span className="text-sm flex-1 text-left">Departments</span>}
                    {!collapsed && departments.length > 0 && <span className={`text-xs ${theme.textSecondary}`}>{departments.length}</span>}
                    {deptsOpen
                      ? <ChevronDown className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
                      : <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />}
                  </button>
                </RailTip>
              );
            })()}
            <div id="sidebar-department-list" className="space-y-1">
              {/* Three of these four branches are a sentence and nothing else, which a
                  64px rail cannot show. Only the list of departments survives collapsing. */}
              {(isHoldingContext || deptLoading || departments.length === 0) && (collapsed || !deptsOpen) ? null
                : isHoldingContext ? (
                <div className={`flex items-center gap-2 px-3 py-2 ${theme.textSecondary} text-xs`}>
                  <Globe className="w-3 h-3 text-amber-400 flex-shrink-0" aria-hidden="true" />
                  <span>Select a subsidiary to view departments</span>
                </div>
              ) : deptLoading ? (
                <div className={`px-3 py-2 ${theme.textMuted} text-sm`}>Loading departments...</div>
              ) : departments.length === 0 ? (
                <div className={`px-3 py-2 ${theme.textMuted} text-sm`}>No departments found</div>
              ) : (
                <ul className="space-y-1">
                  {departments.filter((dept) => deptsOpen || isInDept(dept.code)).map((dept) => {
                    const inDept = isInDept(dept.code);
                    const dashboardPath = `/dept/${dept.code}/dashboard`;
                    const plansPath = `/dept/${dept.code}/plans`;
                    const deptDivisions = divisionsByDept.get(dept.code) || [];
                    const subLink = (active) => `w-full min-w-0 px-2 py-1.5 rounded-md transition-colors flex items-center gap-2 text-xs ${active ? 'bg-white/15 text-white font-semibold' : `${theme.navText} ${theme.navHover}`}`;
                    return (
                      <li key={dept.code}>
                        <RailTip label={dept.name} show={collapsed}>
                          <Link
                            to={plansPath}
                            aria-current={inDept ? 'true' : undefined}
                            aria-label={collapsed ? dept.name : undefined}
                            className={`w-full min-w-0 py-2.5 rounded-lg transition-colors flex items-center gap-2 ${collapsed ? 'justify-center px-0' : 'px-3'} ${inDept ? theme.navActive : `${theme.navText} ${theme.navHover}`}`}
                          >
                            <span aria-hidden={collapsed ? 'true' : undefined} className={`flex-shrink-0 text-center font-mono text-sm ${theme.badgeBg} rounded px-1.5 py-0.5 whitespace-nowrap`}>
                              {dept.code}
                            </span>
                            {!collapsed && <span className="text-sm truncate min-w-0" title={dept.name}>{dept.name}</span>}
                          </Link>
                        </RailTip>

                        {/* The department in view opens up into its two pages and its
                            divisions. The rest stay closed so a long list stays readable. */}
                        {!collapsed && inDept && (
                          <ul className="ml-4 pl-3 border-l border-white/15 space-y-0.5 mt-0.5 mb-1">
                            <li>
                              <Link to={dashboardPath} aria-current={isActive(dashboardPath) && !activeDivision ? 'page' : undefined} className={subLink(isActive(dashboardPath) && !activeDivision)}>
                                <LayoutDashboard className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                                <span>Dashboard</span>
                              </Link>
                            </li>
                            <li>
                              <Link to={plansPath} aria-current={isActive(plansPath) ? 'page' : undefined} className={subLink(isActive(plansPath))}>
                                <Table className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                                <span>Action Plans</span>
                              </Link>
                            </li>
                            {deptDivisions.map((division) => {
                              const active = isActive(dashboardPath) && activeDivision === String(division.id);
                              return (
                                <li key={division.id}>
                                  <Link
                                    to={`${dashboardPath}?division=${division.id}`}
                                    aria-current={active ? 'page' : undefined}
                                    className={subLink(active)}
                                    title={division.name}
                                  >
                                    <Network className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                                    <span className="font-mono flex-shrink-0">{division.code}</span>
                                    <span className="truncate min-w-0">{division.name}</span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* System menu - Admin always sees full menu, others see based on permissions */}
            {isAdmin && (
              <>
                <GroupLabel {...navProps} className="mt-4">System</GroupLabel>
                <NavItem {...navProps} to="/users" icon={Users} label="Team Management" tour="nav-users" active={isActive('/users')} />
                <NavItem {...navProps} to="/audit-log" icon={History} label="Activity Log" active={isActive('/audit-log')} />
                <NavItem {...navProps} to="/bulk-operations" icon={Layers} label="Bulk Operations" active={isActive('/bulk-operations')} />
                <NavItem {...navProps} to="/permissions" icon={Shield} label="Access Control" active={isActive('/permissions')} />
                <NavItem {...navProps} to="/settings" icon={Settings} label="Admin Settings" tour="nav-settings" active={isActive('/settings')} />
              </>
            )}

            {/* Holding Admin — only for holding_admin users */}
            {isHoldingAdmin && (
              <>
                {collapsed
                  ? <div className={`h-px my-3 mx-2 ${theme.rule}`} aria-hidden="true" />
                  : <p className="text-amber-400 text-xs uppercase tracking-wider mb-2 mt-4 px-2">Holding Admin</p>}
                <NavItem
                  {...navProps}
                  to="/holding"
                  icon={Crown}
                  label="Manage Subsidiaries"
                  active={isActive('/holding')}
                  activeClass="bg-amber-600/80 text-white"
                  idleClass="text-amber-200 hover:bg-amber-700/30"
                  className=""
                />
              </>
            )}

            {/* Team Management for non-admin users with permission */}
            {!isAdmin && can('user', 'view') && (
              <>
                <GroupLabel {...navProps} className="mt-4">System</GroupLabel>
                <NavItem {...navProps} to="/users" icon={Users} label="Team Management" active={isActive('/users')} />
              </>
            )}
          </>
        ) : (
          <>
            {/* STAFF and LEADER VIEW */}
            <GroupLabel {...navProps}>My Workspace</GroupLabel>

            {/* Department Switcher - Show if the user has multiple departments */}
            {hasMultipleDepts && !collapsed && (
              <div className="mb-3 px-2">
                <label htmlFor="sidebar-dept-switcher" className={`block ${theme.textSecondary} text-xs mb-1`}>Department</label>
                <div className="relative">
                  <select
                    id="sidebar-dept-switcher"
                    value={currentDept}
                    onChange={(e) => handleDeptDropdownSwitch(e.target.value, isStaff ? '/workspace' : `/dept/${e.target.value}/dashboard`)}
                    className={`w-full px-3 py-2 pr-8 ${theme.selectBg} border ${theme.selectBorder} rounded-lg ${theme.selectText} ${OPTION_LIST_STYLES} text-sm appearance-none cursor-pointer ${theme.navHover} transition-colors focus:outline-none focus:ring-2 focus:ring-white/20`}
                  >
                    {accessibleDepts.map((dept) => (
                      <option key={dept.code} value={dept.code}>
                        {dept.code} - {dept.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className={`absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 ${theme.textMuted} pointer-events-none`} aria-hidden="true" />
                </div>
              </div>
            )}

            {isFocusAreaPic && (
              <NavItem {...navProps} to="/focus-area-review" icon={Target} label="Focus Area Review" active={isActive('/focus-area-review')} />
            )}

            {isStaff ? (
              <>
                <NavItem {...navProps} to="/workspace" icon={ClipboardList} label="My Action Plans" tour="nav-workspace" active={isActive('/workspace')} />
                {/* Allow staff to view department dashboard */}
                <NavItem {...navProps} to={`/dept/${currentDept}/dashboard`} icon={LayoutDashboard} label="Team Overview" active={isActive(`/dept/${currentDept}/dashboard`)} className="" />
              </>
            ) : (
              <>
                <NavItem {...navProps} to={`/dept/${currentDept}/dashboard`} icon={LayoutDashboard} label="Dashboard" tour="nav-dashboard" active={isActive(`/dept/${currentDept}/dashboard`)} />
                <NavItem {...navProps} to={`/dept/${currentDept}/plans`} icon={Table} label="Manage Action Plans" tour="nav-plans" active={isActive(`/dept/${currentDept}/plans`)} className="" />
              </>
            )}
          </>
        )}
      </nav>

      {/* Footer — account menu. Radix gives it Escape to close, focus moved into the
          list and back to the button, arrow keys, and the ARIA a menu button needs. */}
      <div className={`${collapsed ? 'p-2' : 'p-3'} border-t ${theme.divider} flex-shrink-0 relative`}>
        <DropdownMenu.Root open={showUserMenu} onOpenChange={setShowUserMenu} modal={false}>
          <RailTip label={userMenuName} show={collapsed && !showUserMenu}>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                data-tour="profile-menu"
                aria-label={collapsed ? userMenuName : undefined}
                className={`relative w-full flex items-center rounded-lg transition-colors ${collapsed ? 'justify-center px-0 py-2' : 'gap-2.5 px-2.5 py-2'} ${theme.navText} ${theme.navHover}`}
              >
                <div aria-hidden="true" className={`w-7 h-7 flex-shrink-0 rounded-full flex items-center justify-center text-white font-semibold text-xs overflow-hidden ${isHoldingAdmin && !profile?.avatar_url ? 'bg-amber-600' : `${theme.logoFallback}`}`}>
                  {profile?.avatar_url ? (
                    <img src={profile.avatar_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span>{isHoldingAdmin ? <Crown className="w-3.5 h-3.5" /> : (profile?.full_name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || '?')}</span>
                  )}
                </div>
                {!collapsed && (
                  <>
                    <div className="min-w-0 flex-1 text-left">
                      <p className={`${theme.textPrimary} font-medium text-sm truncate leading-tight`}>{userName}</p>
                      <p className={`${theme.textSecondary} text-xs truncate leading-tight`}>{roleLabel}</p>
                    </div>
                    <ChevronDown aria-hidden="true" className={`w-3.5 h-3.5 ${theme.textSecondary} transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
                    {hasNewChangelog && <span className="sr-only">New updates in changelog</span>}
                  </>
                )}
                {hasNewChangelog && (
                  <span aria-hidden="true" className={`absolute w-2 h-2 bg-emerald-400 rounded-full ${collapsed ? 'top-1.5 right-2' : 'top-2 right-3'}`} />
                )}
              </button>
            </DropdownMenu.Trigger>
          </RailTip>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              side="top"
              align="start"
              sideOffset={8}
              collisionPadding={8}
              style={collapsed ? undefined : { width: 'var(--radix-dropdown-menu-trigger-width)' }}
              className={`${collapsed ? 'w-56' : ''} z-50 overflow-hidden rounded-xl border border-gray-700 bg-gray-900 p-1 shadow-xl`}
            >
              <DropdownMenu.Item asChild className={MENU_ITEM}>
                <Link to="/profile">
                  <UserCircle className="w-4 h-4" aria-hidden="true" />
                  My Profile
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Item asChild className={MENU_ITEM}>
                <Link to="/guide">
                  <Compass className="w-4 h-4" aria-hidden="true" />
                  User Guide
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Item asChild className={MENU_ITEM}>
                <Link to="/changelog">
                  <ScrollText className="w-4 h-4" aria-hidden="true" />
                  <span className="flex-1 text-left">Changelog</span>
                  {hasNewChangelog && (
                    <span className="px-1.5 py-0.5 text-xs font-bold bg-emerald-400 text-emerald-900 rounded-full">New</span>
                  )}
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="my-1 border-t border-gray-700" />
              <DropdownMenu.Item onSelect={handleSignOut} className={`${MENU_ITEM} text-red-400 data-[highlighted]:bg-red-900/30 data-[highlighted]:text-red-300`}>
                <LogOut className="w-4 h-4" aria-hidden="true" />
                Sign Out
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </aside>
    </Tooltip.Provider>
  );
}
