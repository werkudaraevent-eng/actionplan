import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render as rtlRender, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// The sidebar sits on top of three contexts, three hooks and Supabase realtime. None of
// that is what collapsing does, so it is all stubbed and the test is left looking only at
// what the rail is supposed to change. Routing is real: the menu is made of links.
const STAFF = {
  profile: { id: 'u1', full_name: 'Bagus Contoh', role: 'staff' },
  isAdmin: false, isHoldingAdmin: false, isExecutive: false,
  isStaff: true, isLeader: false, departmentCode: 'SM', signOut: vi.fn(),
};
const ADMIN = { ...STAFF, profile: { id: 'u2', full_name: 'Ayu Admin', role: 'admin' }, isAdmin: true, isStaff: false };
let auth = STAFF;
vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../context/DepartmentContext', () => ({
  useDepartmentContext: () => ({
    currentDept: 'SM', accessibleDepts: [], switchDept: vi.fn(), hasMultipleDepts: false,
  }),
}));
vi.mock('../../context/CompanyContext', () => ({
  useCompanyContext: () => ({
    companies: [], activeCompanyId: 'c1', activeCompany: { name: 'Werkudara' },
    setActiveCompanyId: vi.fn(), canSwitchCompany: false, isHoldingContext: false, isSandbox: false,
  }),
}));
let departments = [];
vi.mock('../../hooks/useDepartments', () => ({ useDepartments: () => ({ departments, loading: false }) }));
vi.mock('../../hooks/useDivisions', () => ({ useDivisions: () => ({ divisions: [], hierarchyEnabled: false }) }));
vi.mock('../../hooks/usePermission', () => ({ usePermission: () => ({ can: () => false }) }));
vi.mock('../common/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('../../lib/supabase', () => ({ supabase: null }));
let focusAreas = { isPic: false };
vi.mock('../../hooks/useMyFocusAreas', () => ({ useMyFocusAreas: () => focusAreas }));

const { default: Sidebar } = await import('./Sidebar');

const render = (ui, path = '/workspace') => rtlRender(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>);

// Radix opens a menu on pointerdown rather than click.
const openMenu = (trigger) => fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });

describe('Sidebar collapse', () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  it('starts wide, with the words showing', () => {
    const { container } = render(<Sidebar />);

    expect(container.firstChild.className).toContain('min-w-64');
    expect(screen.getByText('My Action Plans')).toBeInTheDocument();
    expect(screen.getByText('Werkudara')).toBeInTheDocument();
  });

  it('narrows to a rail and drops the words, keeping the buttons', () => {
    const { container } = render(<Sidebar />);
    fireEvent.click(screen.getByRole('button', { name: /Collapse sidebar/i }));

    expect(container.firstChild.className).toContain('min-w-16');
    expect(screen.queryByText('My Action Plans')).not.toBeInTheDocument();
    // The destination itself survives, named for assistive technology and in a tooltip.
    expect(screen.getByRole('link', { name: 'My Action Plans' })).toBeInTheDocument();
  });

  it('names every railed link so an icon alone is never the only clue', () => {
    render(<Sidebar />);
    fireEvent.click(screen.getByRole('button', { name: /Collapse sidebar/i }));

    for (const label of ['My Action Plans', 'Team Overview']) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument();
    }
  });

  it('marks the page in view as current, and only that one', () => {
    render(<Sidebar />);

    expect(screen.getByRole('link', { name: 'My Action Plans' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Team Overview' })).not.toHaveAttribute('aria-current');
  });

  it('builds the menu from real links, so they open in a new tab', () => {
    render(<Sidebar />);

    expect(screen.getByRole('link', { name: 'My Action Plans' })).toHaveAttribute('href', '/workspace');
    expect(screen.getByRole('link', { name: 'Team Overview' })).toHaveAttribute('href', '/dept/SM/dashboard');
  });

  it('shows a single-department user their department beside the company name', () => {
    render(<Sidebar />);

    // The mocked hook has no department list, so the code stands in for the name.
    expect(screen.getByText('SM')).toBeInTheDocument();
    expect(screen.queryByText('Action Plan Tracker')).not.toBeInTheDocument();
  });

  it('hides the company name but keeps its mark', () => {
    render(<Sidebar />);
    fireEvent.click(screen.getByRole('button', { name: /Collapse sidebar/i }));

    expect(screen.queryByText('Werkudara')).not.toBeInTheDocument();
    expect(screen.getByText('W')).toBeInTheDocument();
  });

  it('reduces the profile to an avatar, and still opens its menu', () => {
    render(<Sidebar />);
    fireEvent.click(screen.getByRole('button', { name: /Collapse sidebar/i }));

    expect(screen.queryByText('Bagus Contoh')).not.toBeInTheDocument();

    // Once the label is gone the button still has to say whose menu it is.
    const profileButton = screen.getByRole('button', { name: /Bagus Contoh, account menu/ });
    expect(profileButton).toHaveAttribute('data-tour', 'profile-menu');

    openMenu(profileButton);
    expect(screen.getByRole('menuitem', { name: 'User Guide' })).toBeInTheDocument();
  });

  it('opens the account menu from the keyboard and closes it with Escape', () => {
    render(<Sidebar />);
    const profileButton = document.querySelector('[data-tour="profile-menu"]');
    expect(profileButton).toHaveAttribute('aria-haspopup', 'menu');
    expect(profileButton).toHaveAttribute('aria-expanded', 'false');

    fireEvent.keyDown(profileButton, { key: 'Enter' });
    expect(profileButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menuitem', { name: 'Sign Out' })).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(profileButton).toHaveAttribute('aria-expanded', 'false');
  });

  it('goes back to full width', () => {
    const { container } = render(<Sidebar />);
    fireEvent.click(screen.getByRole('button', { name: /Collapse sidebar/i }));
    fireEvent.click(screen.getByRole('button', { name: /Expand sidebar/i }));

    expect(container.firstChild.className).toContain('min-w-64');
    expect(screen.getByText('My Action Plans')).toBeInTheDocument();
  });

  it('remembers the choice for next time', () => {
    render(<Sidebar />);
    fireEvent.click(screen.getByRole('button', { name: /Collapse sidebar/i }));
    expect(localStorage.getItem('sidebar_collapsed')).toBe('true');

    cleanup();
    const { container } = render(<Sidebar />);
    expect(container.firstChild.className).toContain('min-w-16');
  });

  it('reports its state to assistive technology', () => {
    render(<Sidebar />);
    const toggle = screen.getByRole('button', { name: /Collapse sidebar/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: /Expand sidebar/i })).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('Admin department list', () => {
  beforeEach(() => {
    localStorage.clear();
    auth = ADMIN;
    departments = [
      { code: 'MKT', name: 'Marketing' },
      { code: 'FIN', name: 'Finance' },
      { code: 'OPS', name: 'Operations' },
    ];
  });
  afterEach(() => {
    cleanup();
    auth = STAFF;
    departments = [];
  });

  it('starts folded, showing only the department in view', () => {
    render(<Sidebar />, '/dept/FIN/plans');

    const toggle = screen.getByRole('button', { name: /Departments/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('link', { name: /Finance/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Marketing/ })).not.toBeInTheDocument();
    // System stays reachable right below.
    expect(screen.getByRole('link', { name: 'Admin Settings' })).toBeInTheDocument();
  });

  it('shows no department when none is open, until unfolded', () => {
    render(<Sidebar />, '/dashboard');
    // Department links read as their code, then their name.
    expect(screen.queryByRole('link', { name: /^(MKT|FIN|OPS)/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Departments/ }));
    for (const name of [/^MKT\s*Marketing$/, /^FIN\s*Finance$/, /^OPS\s*Operations$/]) {
      expect(screen.getByRole('link', { name })).toBeInTheDocument();
    }
  });

  it('remembers that the list was unfolded', () => {
    render(<Sidebar />, '/dashboard');
    fireEvent.click(screen.getByRole('button', { name: /Departments/ }));
    expect(localStorage.getItem('sidebar_depts_open')).toBe('true');

    cleanup();
    render(<Sidebar />, '/dashboard');
    expect(screen.getByRole('button', { name: /Departments/ })).toHaveAttribute('aria-expanded', 'true');
  });

  it('names the fold button in the rail', () => {
    localStorage.setItem('sidebar_collapsed', 'true');
    render(<Sidebar />, '/dashboard');
    expect(screen.getByRole('button', { name: 'Show all 3 departments' })).toBeInTheDocument();
  });
});

describe('Sidebar on a screen under 1280px', () => {
  const setNarrow = (matches) => {
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: query.includes('max-width: 1279px') ? matches : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  };
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    delete window.matchMedia;
  });

  it('starts as a rail', () => {
    setNarrow(true);
    const { container } = render(<Sidebar />);
    expect(container.firstChild.className).toContain('min-w-16');
  });

  it('keeps its own choice, apart from the wide screen one', () => {
    setNarrow(true);
    render(<Sidebar />);
    fireEvent.click(screen.getByRole('button', { name: /Expand sidebar/i }));
    expect(localStorage.getItem('sidebar_collapsed_narrow')).toBe('false');
    expect(localStorage.getItem('sidebar_collapsed')).toBeNull();

    cleanup();
    setNarrow(false);
    localStorage.setItem('sidebar_collapsed', 'true');
    const { container } = render(<Sidebar />);
    expect(container.firstChild.className).toContain('min-w-16');
  });
});

describe('Sidebar focus area review', () => {
  beforeEach(() => { localStorage.clear(); auth = STAFF; });
  afterEach(() => { cleanup(); focusAreas = { isPic: false }; });

  it('shows Focus Area Review only to a focus area PIC', () => {
    render(<Sidebar />);
    expect(screen.queryByRole('link', { name: 'Focus Area Review' })).not.toBeInTheDocument();
    cleanup();

    focusAreas = { isPic: true };
    render(<Sidebar />);
    expect(screen.getByRole('link', { name: 'Focus Area Review' })).toHaveAttribute('href', '/focus-area-review');
  });
});
