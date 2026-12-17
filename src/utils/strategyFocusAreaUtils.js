import { normalizeFocusArea } from './focusAreaPicUtils';

/**
 * Strategies (dropdown_options category 'goal') can sit under a focus area
 * (dropdown_options.focus_area_id → master_options AREA_OF_FOCUS).
 *
 * The plan form offers the strategies of the chosen focus area plus the ones not yet
 * filed under any focus area, so nothing disappears before an admin has sorted them.
 * With no focus area chosen (or a typed-in one) every strategy is offered.
 */
export function findFocusAreaOption(areaOptions, areaLabel) {
  const key = normalizeFocusArea(areaLabel);
  if (!key) return null;
  return (areaOptions || []).find((option) => normalizeFocusArea(option.label) === key) || null;
}

export function strategiesForFocusArea(goalOptions, areaOptions, areaLabel) {
  const area = findFocusAreaOption(areaOptions, areaLabel);
  if (!area) return goalOptions || [];
  return (goalOptions || []).filter((goal) => !goal.focus_area_id || goal.focus_area_id === area.id);
}

/**
 * When the focus area changes, keep the chosen strategy unless it is a listed strategy
 * filed under a different focus area. Typed-in strategies are always kept.
 */
export function strategyFitsFocusArea(strategyLabel, goalOptions, areaOptions, areaLabel) {
  if (!strategyLabel) return true;
  const goal = (goalOptions || []).find((option) => option.label === strategyLabel);
  if (!goal || !goal.focus_area_id) return true;
  const area = findFocusAreaOption(areaOptions, areaLabel);
  return !area || goal.focus_area_id === area.id;
}
