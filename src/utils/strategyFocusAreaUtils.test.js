import { describe, expect, it } from 'vitest';
import { strategiesForFocusArea, strategyFitsFocusArea } from './strategyFocusAreaUtils';

const areas = [{ id: 'wf', label: 'Workforce Optimization' }, { id: 'su', label: 'Sustainability' }];
const goals = [
  { id: 'g1', label: '11. Salary System', focus_area_id: 'wf' },
  { id: 'g2', label: '20. Green Office', focus_area_id: 'su' },
  { id: 'g3', label: '99. Not filed yet', focus_area_id: null },
];

describe('strategiesForFocusArea', () => {
  it('offers the focus area strategies plus unfiled ones', () => {
    expect(strategiesForFocusArea(goals, areas, 'sustainability ').map((g) => g.id)).toEqual(['g2', 'g3']);
  });

  it('offers everything when no listed focus area is chosen', () => {
    expect(strategiesForFocusArea(goals, areas, '')).toHaveLength(3);
    expect(strategiesForFocusArea(goals, areas, 'Typed by hand')).toHaveLength(3);
  });
});

describe('strategyFitsFocusArea', () => {
  it('drops a listed strategy of another focus area', () => {
    expect(strategyFitsFocusArea('11. Salary System', goals, areas, 'Sustainability')).toBe(false);
    expect(strategyFitsFocusArea('20. Green Office', goals, areas, 'Sustainability')).toBe(true);
  });

  it('keeps unfiled, typed-in and empty strategies', () => {
    expect(strategyFitsFocusArea('99. Not filed yet', goals, areas, 'Sustainability')).toBe(true);
    expect(strategyFitsFocusArea('My own strategy', goals, areas, 'Sustainability')).toBe(true);
    expect(strategyFitsFocusArea('', goals, areas, 'Sustainability')).toBe(true);
  });
});
