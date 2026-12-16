import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import NeedsUpdatePanel from './NeedsUpdatePanel';

const now = new Date(2026, 11, 16);
const plan = (i, over = {}) => ({
  id: `p${i}`, year: 2026, month: 'Dec', status: 'Open', submission_status: 'draft',
  action_plan: `Plan ${i}`, ...over,
});

describe('NeedsUpdatePanel', () => {
  it('shows an up-to-date message when nothing is open', () => {
    render(<NeedsUpdatePanel plans={[plan(1, { status: 'Achieved' })]} loading={false} onUpdate={() => {}} now={now} />);
    expect(screen.getByText(/You're up to date/)).toBeInTheDocument();
    expect(document.querySelectorAll('[data-needs-update-row]')).toHaveLength(0);
  });

  it('marks overdue plans and opens the plan on Update', () => {
    const onUpdate = vi.fn();
    const overdue = plan(1, { month: 'Oct', status: 'On Progress' });
    render(<NeedsUpdatePanel plans={[plan(2), overdue]} loading={false} onUpdate={onUpdate} now={now} />);
    expect(screen.getByText('2 to update, 1 from earlier months')).toBeInTheDocument();
    expect(screen.getByText('Overdue · October')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /^Update/ })[0]);
    expect(onUpdate).toHaveBeenCalledWith(overdue);
  });

  it('shows five rows, then all of them on request', () => {
    const plans = Array.from({ length: 7 }, (_, i) => plan(i));
    render(<NeedsUpdatePanel plans={plans} loading={false} onUpdate={() => {}} now={now} />);
    expect(document.querySelectorAll('[data-needs-update-row]')).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'Show all 7' }));
    expect(document.querySelectorAll('[data-needs-update-row]')).toHaveLength(7);
  });

  it('shows a loading line and no rows while loading', () => {
    render(<NeedsUpdatePanel plans={[plan(1)]} loading onUpdate={() => {}} now={now} />);
    expect(screen.getByText('Loading your plans...')).toBeInTheDocument();
    expect(document.querySelectorAll('[data-needs-update-row]')).toHaveLength(0);
  });
});

describe('NeedsUpdatePanel with locked months', () => {
  const lockSettings = { isLockEnabled: true, lockCutoffDay: 6, monthlyOverrides: [] };

  it('counts locked plans apart and offers no Update button for them', () => {
    const plans = [plan(1, { month: 'Jan' }), plan(2, { month: 'Dec' })];
    render(<NeedsUpdatePanel plans={plans} loading={false} onUpdate={() => {}} lockSettings={lockSettings} now={now} />);
    expect(document.querySelectorAll('[data-needs-update-row]')).toHaveLength(1);
    expect(screen.getByText(/1 older plan is locked/)).toBeInTheDocument();
  });

  it('does not claim the user is up to date when only locked plans remain', () => {
    render(<NeedsUpdatePanel plans={[plan(1, { month: 'Jan' })]} loading={false} onUpdate={() => {}} lockSettings={lockSettings} now={now} />);
    expect(screen.getByText('Nothing you can update right now')).toBeInTheDocument();
    expect(screen.queryByText(/up to date/)).toBeNull();
  });
});
