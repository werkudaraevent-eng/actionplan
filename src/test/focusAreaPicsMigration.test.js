import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sql = readFileSync(resolve(projectRoot, 'supabase/migrations/20261217100000_focus_area_pics.sql'), 'utf8');
const section = (from, to) => sql.slice(sql.indexOf(from), to ? sql.indexOf(to) : undefined);

describe('focus area PIC grading migration', () => {
  it('lets a PIC grade from the start year, own department included', () => {
    const grade = section('CREATE OR REPLACE FUNCTION public.can_grade_action_plan', '-- ── 3.');
    expect(grade).toContain('v_plan.year >= public.focus_area_pic_start_year(v_plan.company_id)');
    expect(grade).toContain('public.user_is_focus_area_pic(v_plan.company_id, v_plan.area_focus)');
    expect(grade).not.toContain('user_has_department_access');
    expect(grade).toContain("v_role IN ('admin', 'administrator')");
  });

  it('defaults to 2027 and one PIC per focus area, matching the client defaults', () => {
    expect(sql).toMatch(/focus_area_pic_start_year'\)::numeric::integer END[\s\S]*?\), 2027\);/);
    expect(sql).toMatch(/allow_multiple_focus_area_pics'\)::boolean END[\s\S]*?\), false\);/);
    expect(sql).toContain("MESSAGE = 'FOCUS_AREA_SINGLE_PIC'");
  });

  it('only admins appoint PICs', () => {
    for (const cmd of ['INSERT', 'UPDATE', 'DELETE']) {
      expect(sql).toMatch(new RegExp(`FOR ${cmd} TO authenticated[\\s\\S]*?user_is_company_admin\\(company_id\\)`));
    }
  });

  it('limits a grader-only update to the grading fields', () => {
    const guard = section('CREATE OR REPLACE FUNCTION public.guard_grader_only_plan_update', 'DROP TRIGGER IF EXISTS action_plan_grader_column_guard');
    expect(guard).toContain("(to_jsonb(NEW) - v_allowed) IS DISTINCT FROM (to_jsonb(OLD) - v_allowed)");
    expect(guard).toContain('GRADER_SCORE_VIA_RPC_ONLY');
    expect(guard).toContain('GRADER_MAY_ONLY_RETURN_TO_DRAFT');
    expect(guard).toContain('GRADER_REVIEWER_MUST_BE_SELF');
    expect(guard).not.toMatch(/'(action_plan|area_focus|department_code|company_id|year|month)'/);
  });

  it('matches focus areas the same way as the client', () => {
    expect(sql).toContain("lower(regexp_replace(btrim(m.label), '\\s+', ' ', 'g'))");
  });
});
