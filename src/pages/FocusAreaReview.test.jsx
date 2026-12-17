import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';

const plans = [
  { id: 'a', year: 2027, month: 'Feb', department_code: 'HR', area_focus: 'Sustainability', action_plan: 'Cut paper use', submission_status: 'submitted', quality_score: null, status: 'Achieved' },
  { id: 'b', year: 2027, month: 'Jan', department_code: 'FIN', area_focus: 'sustainability', action_plan: 'Green vendor list', submission_status: 'submitted', quality_score: 85, status: 'Achieved' },
  { id: 'c', year: 2026, month: 'Dec', department_code: 'HR', area_focus: 'Sustainability', action_plan: 'Old plan', submission_status: 'submitted', quality_score: null, status: 'Achieved' },
  { id: 'd', year: 2027, month: 'Feb', department_code: 'HR', area_focus: 'Margin Optimization', action_plan: 'Not mine', submission_status: 'submitted', quality_score: null, status: 'Achieved' },
];
let focus = { areas: [{ id: 'f1', label: 'Sustainability' }], myFocusAreaKeys: new Set(['sustainability']), startYear: 2027, isPic: true, loading: false };

vi.mock('../context/CompanyContext', () => ({ useCompanyContext: () => ({ activeCompanyId: 'c1', loading: false }) }));
vi.mock('../hooks/useActionPlans', () => ({ useActionPlans: () => ({ plans, loading: false, gradePlan: vi.fn() }) }));
vi.mock('../hooks/useMyFocusAreas', () => ({ useMyFocusAreas: () => focus }));
vi.mock('../hooks/usePicProfiles', () => ({ usePicProfiles: () => ({ profileMap: new Map() }) }));
vi.mock('../components/common/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('../components/action-plan/GradeActionPlanModal', () => ({
  default: ({ isOpen, plan }) => (isOpen ? <div role="dialog">Grading {plan.action_plan}</div> : null),
}));

const { default: FocusAreaReview } = await import('./FocusAreaReview');

describe('FocusAreaReview', () => {
  afterEach(cleanup);

  it('lists only my focus area plans from the start year that wait for a grade', () => {
    render(<FocusAreaReview />);
    expect(screen.getByText('Cut paper use')).toBeInTheDocument();
    expect(screen.queryByText('Green vendor list')).not.toBeInTheDocument();
    expect(screen.queryByText('Old plan')).not.toBeInTheDocument();
    expect(screen.queryByText('Not mine')).not.toBeInTheDocument();
  });

  it('opens the grading modal for a plan', () => {
    render(<FocusAreaReview />);
    fireEvent.click(screen.getByRole('button', { name: 'Grade' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Grading Cut paper use');
  });

  it('keeps earlier years read-only', () => {
    render(<FocusAreaReview />);
    fireEvent.click(screen.getByRole('tab', { name: /Before start year/ }));
    expect(screen.getByText('Old plan')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /grade/i })).not.toBeInTheDocument();
  });

  it('explains the page to someone who is not a PIC', () => {
    focus = { ...focus, areas: [], myFocusAreaKeys: new Set(), isPic: false };
    render(<FocusAreaReview />);
    expect(screen.getByText(/not the PIC of a focus area/)).toBeInTheDocument();
  });
});
