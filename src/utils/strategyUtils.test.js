import { describe, it, expect } from 'vitest';
import { buildStrategyLabeler, matchMasterStrategy, strategyKey } from './strategyUtils';

describe('strategyKey', () => {
  it('ignores case and extra spaces', () => {
    expect(strategyKey('  9. Refining Market  Segmentation to Target HQL ')).toBe(
      strategyKey('9. refining market segmentation to target hql'),
    );
  });
});

describe('buildStrategyLabeler', () => {
  const plans = [
    { goal_strategy: '2. Integrated Business System' },
    { goal_strategy: '2. Integrated business system' },
    { goal_strategy: '2. Integrated business system' },
    { goal_strategy: '9. Refining Market Segmentation to Target HQL' },
    { goal_strategy: '9. Refining Market Segmentation to target HQL ' },
    { goal_strategy: '' },
    { goal_strategy: null },
  ];

  it('gives case variants one label (most capitalised spelling)', () => {
    const labelOf = buildStrategyLabeler(plans);
    const labels = new Set(plans.map(labelOf));
    expect(labels).toEqual(new Set([
      '2. Integrated Business System',
      '9. Refining Market Segmentation to Target HQL',
      'Uncategorized',
    ]));
  });

  it('prefers the master label when given', () => {
    const labelOf = buildStrategyLabeler(plans, ['2. Integrated Business System']);
    expect(labelOf(plans[1])).toBe('2. Integrated Business System');
  });
});

describe('matchMasterStrategy', () => {
  const master = ['1. Enhance SLA Performance', '9. Refining Market Segmentation to Target HQL'];
  it('snaps to the master spelling', () => {
    expect(matchMasterStrategy(' 1. enhance  SLA performance', master)).toBe('1. Enhance SLA Performance');
  });
  it('keeps unknown text, cleaned', () => {
    expect(matchMasterStrategy('  New  strategy ', master)).toBe('New strategy');
  });
});
