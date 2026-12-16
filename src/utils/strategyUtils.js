// Goal/Strategy is free text on action_plans, so the same strategy can arrive
// in different letter case or spacing (e.g. "Target HQL" vs "target HQL" from an
// Excel import). Charts must treat those as one strategy.

export const UNCATEGORIZED_STRATEGY = 'Uncategorized';

/** Comparison key: trimmed, single-spaced, lower case. */
export function strategyKey(value) {
  return (value ?? '').toString().trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Display form: trimmed and single-spaced, case kept. */
export function cleanStrategy(value) {
  return (value ?? '').toString().trim().replace(/\s+/g, ' ');
}

const upperCount = (text) => (text.match(/[A-Z]/g) || []).length;

/**
 * Returns a function plan -> display label. Plans whose strategy differs only in
 * case or spacing get the same label: the master dropdown label when one matches,
 * otherwise the most capitalised spelling (master labels are Title Case, so this
 * picks the master form when any plan uses it), then the most used one.
 */
export function buildStrategyLabeler(plans, masterLabels = []) {
  const master = new Map();
  masterLabels.forEach((label) => {
    const key = strategyKey(label);
    if (key && !master.has(key)) master.set(key, cleanStrategy(label));
  });

  const counts = new Map(); // key -> Map(spelling -> count)
  (plans || []).forEach((plan) => {
    const key = strategyKey(plan?.goal_strategy);
    if (!key || master.has(key)) return;
    const spelling = cleanStrategy(plan.goal_strategy);
    if (!counts.has(key)) counts.set(key, new Map());
    const bySpelling = counts.get(key);
    bySpelling.set(spelling, (bySpelling.get(spelling) || 0) + 1);
  });

  const labels = new Map(master);
  counts.forEach((bySpelling, key) => {
    const [best] = [...bySpelling.entries()].sort((a, b) =>
      upperCount(b[0]) - upperCount(a[0]) || b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    labels.set(key, best[0]);
  });

  return (plan) => {
    const key = strategyKey(plan?.goal_strategy);
    return key ? labels.get(key) : UNCATEGORIZED_STRATEGY;
  };
}

/** Snap free text to the matching master label (case/spacing-insensitive), else clean it. */
export function matchMasterStrategy(value, masterLabels = []) {
  const key = strategyKey(value);
  if (!key) return '';
  const hit = masterLabels.find((label) => strategyKey(label) === key);
  return hit ? cleanStrategy(hit) : cleanStrategy(value);
}
