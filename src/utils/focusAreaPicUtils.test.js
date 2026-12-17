import { describe, expect, it } from 'vitest';
import { canPicGradePlan, groupFocusAreaPlans, normalizeFocusArea } from './focusAreaPicUtils';

const mine = { myFocusAreaKeys: new Set(['sustainability']), startYear: 2027 };
const plan = (over = {}) => ({
  id: 'p', year: 2027, area_focus: 'Sustainability', submission_status: 'submitted', quality_score: null, ...over,
});

describe('normalizeFocusArea', () => {
  it('ignores case and spacing like the database', () => {
    expect(normalizeFocusArea('  Sustainability ')).toBe('sustainability');
    expect(normalizeFocusArea('Margin   Optimization')).toBe('margin optimization');
    expect(normalizeFocusArea(null)).toBe('');
  });
});

describe('canPicGradePlan', () => {
  it('grades a submitted, ungraded plan of my focus area from the start year', () => {
    expect(canPicGradePlan(plan(), mine)).toBe(true);
    expect(canPicGradePlan(plan({ area_focus: 'sustainability ' }), mine)).toBe(true);
  });

  it('leaves earlier years, other areas, drafts, graded and deleted plans alone', () => {
    expect(canPicGradePlan(plan({ year: 2026 }), mine)).toBe(false);
    expect(canPicGradePlan(plan({ area_focus: 'Margin Optimization' }), mine)).toBe(false);
    expect(canPicGradePlan(plan({ area_focus: '' }), mine)).toBe(false);
    expect(canPicGradePlan(plan({ submission_status: 'draft' }), mine)).toBe(false);
    expect(canPicGradePlan(plan({ quality_score: 0 }), mine)).toBe(false);
    expect(canPicGradePlan(plan({ deleted_at: '2027-01-01' }), mine)).toBe(false);
  });
});

describe('groupFocusAreaPlans', () => {
  it('sorts my plans into to grade, graded, in progress and before start', () => {
    const groups = groupFocusAreaPlans([
      plan({ id: 'a' }),
      plan({ id: 'b', quality_score: 80 }),
      plan({ id: 'c', submission_status: 'draft' }),
      plan({ id: 'd', year: 2026 }),
      plan({ id: 'e', area_focus: 'Margin Optimization' }),
    ], mine);
    expect(groups.toGrade.map((p) => p.id)).toEqual(['a']);
    expect(groups.graded.map((p) => p.id)).toEqual(['b']);
    expect(groups.inProgress.map((p) => p.id)).toEqual(['c']);
    expect(groups.beforeStart.map((p) => p.id)).toEqual(['d']);
  });
});
