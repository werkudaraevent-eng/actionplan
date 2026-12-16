import { describe, it, expect } from 'vitest';
import { getNeedsUpdate } from './needsUpdateUtils';

const now = new Date(2026, 11, 16); // 16 Dec 2026
const plan = (over) => ({
  id: Math.random().toString(36).slice(2),
  year: 2026,
  month: 'Dec',
  status: 'Open',
  submission_status: 'draft',
  action_plan: 'Plan',
  ...over,
});

describe('getNeedsUpdate', () => {
  it('keeps open and in-progress plans of this month and earlier months', () => {
    const result = getNeedsUpdate([
      plan({ month: 'Dec', status: 'On Progress' }),
      plan({ month: 'Nov', status: 'Open' }),
    ], now);
    expect(result).toHaveLength(2);
  });

  it('leaves out finished, submitted, drop-pending and future plans', () => {
    const result = getNeedsUpdate([
      plan({ status: 'Achieved' }),
      plan({ status: 'Not Achieved' }),
      plan({ status: 'Waiting Approval' }),
      plan({ submission_status: 'submitted' }),
      plan({ is_drop_pending: true }),
      plan({ year: 2027, month: 'Jan' }),
    ], now);
    expect(result).toEqual([]);
  });

  it('leaves out plans from other years', () => {
    expect(getNeedsUpdate([plan({ year: 2025, month: 'Dec' })], now)).toEqual([]);
    expect(getNeedsUpdate([plan({ year: '2026' })], now)).toHaveLength(1);
  });

  it('marks earlier months overdue and lists them first, oldest first', () => {
    const result = getNeedsUpdate([
      plan({ month: 'Dec', action_plan: 'current' }),
      plan({ month: 'Nov', action_plan: 'nov' }),
      plan({ month: 'Sep', action_plan: 'sep' }),
    ], now);
    expect(result.map((r) => r.plan.action_plan)).toEqual(['sep', 'nov', 'current']);
    expect(result.map((r) => r.isOverdue)).toEqual([true, true, false]);
  });

  it('puts Open before On Progress within a month', () => {
    const result = getNeedsUpdate([
      plan({ status: 'On Progress', action_plan: 'a' }),
      plan({ status: 'Open', action_plan: 'b' }),
    ], now);
    expect(result.map((r) => r.plan.status)).toEqual(['Open', 'On Progress']);
  });

  it('handles empty input', () => {
    expect(getNeedsUpdate(undefined, now)).toEqual([]);
  });
});
