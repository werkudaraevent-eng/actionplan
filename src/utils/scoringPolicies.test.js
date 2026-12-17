import { describe, expect, it, vi } from 'vitest';

vi.mock('../lib/supabase', () => ({ supabase: {} }));

const { normalizeScoringPolicies, isEvidenceRequired, DEFAULT_SCORING_POLICIES } = await import('./picUtils');

describe('scoring policies', () => {
  it('keeps evidence mandatory for Not Achieved when the company never set the key', () => {
    expect(normalizeScoringPolicies(null)).toEqual(DEFAULT_SCORING_POLICIES);
    expect(normalizeScoringPolicies({ allow_multiple_pics: false })).toEqual({
      allow_multiple_pics: false,
      require_evidence_not_achieved: true,
      allow_multiple_focus_area_pics: false,
      focus_area_pic_start_year: 2027,
    });
  });

  it('defaults focus area grading to one PIC per area, from 2027', () => {
    const policies = normalizeScoringPolicies({});
    expect(policies.allow_multiple_focus_area_pics).toBe(false);
    expect(policies.focus_area_pic_start_year).toBe(2027);
  });

  it('keeps a stored focus area policy and ignores values of the wrong type', () => {
    expect(normalizeScoringPolicies({ allow_multiple_focus_area_pics: true, focus_area_pic_start_year: 2028 }))
      .toMatchObject({ allow_multiple_focus_area_pics: true, focus_area_pic_start_year: 2028 });
    expect(normalizeScoringPolicies({ allow_multiple_focus_area_pics: 'yes', focus_area_pic_start_year: '2028' }))
      .toMatchObject({ allow_multiple_focus_area_pics: false, focus_area_pic_start_year: 2027 });
  });

  it('honours an explicit false', () => {
    expect(normalizeScoringPolicies({ require_evidence_not_achieved: false }).require_evidence_not_achieved).toBe(false);
  });

  it('always requires evidence for Achieved, whatever the toggle says', () => {
    expect(isEvidenceRequired('Achieved', { require_evidence_not_achieved: false })).toBe(true);
    expect(isEvidenceRequired('Achieved', null)).toBe(true);
  });

  it('follows the toggle for Not Achieved', () => {
    expect(isEvidenceRequired('Not Achieved', { require_evidence_not_achieved: true })).toBe(true);
    expect(isEvidenceRequired('Not Achieved', { require_evidence_not_achieved: false })).toBe(false);
    expect(isEvidenceRequired('Not Achieved', {})).toBe(true);
  });

  it('never requires evidence for unfinished statuses', () => {
    for (const status of ['Open', 'On Progress', 'Blocked', undefined]) {
      expect(isEvidenceRequired(status, DEFAULT_SCORING_POLICIES)).toBe(false);
    }
  });
});
