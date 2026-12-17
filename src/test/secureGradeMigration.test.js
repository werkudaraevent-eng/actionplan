import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sql = readFileSync(
  resolve(projectRoot, 'supabase/migrations/20261217090000_secure_grade_action_plan.sql'),
  'utf8'
);

describe('grade_action_plan only runs for graders', () => {
  it('checks the caller before touching the plan', () => {
    const body = sql.slice(sql.indexOf('CREATE OR REPLACE FUNCTION public.grade_action_plan'));
    const check = body.indexOf('public.can_grade_action_plan(p_plan_id)');
    const update = body.indexOf('UPDATE public.action_plans');
    expect(check).toBeGreaterThan(-1);
    expect(check).toBeLessThan(update);
    expect(body).toContain("ERRCODE = '42501'");
  });

  it('records the caller as reviewer instead of trusting the argument', () => {
    expect(sql).toMatch(/reviewed_by\s*=\s*auth\.uid\(\)/);
    expect(sql).not.toMatch(/reviewed_by\s*=\s*p_reviewed_by/);
  });

  it("reads the plan's own company settings, not row id 1", () => {
    expect(sql).toContain('WHERE company_id = v_company_id');
    expect(sql).not.toMatch(/WHERE id = 1/);
  });

  it('allows holding admins anywhere and admins only in their own company', () => {
    const helper = sql.slice(
      sql.indexOf('CREATE OR REPLACE FUNCTION public.can_grade_action_plan'),
      sql.indexOf('CREATE OR REPLACE FUNCTION public.grade_action_plan')
    );
    expect(helper).toContain("v_role = 'holding_admin'");
    expect(helper).toContain('v_plan_company IS DISTINCT FROM v_user_company');
    expect(helper).toContain("v_role IN ('admin', 'administrator')");
    expect(helper).not.toContain("'executive'");
  });

  it('takes EXECUTE away from anon', () => {
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.grade_action_plan(uuid, integer, text, text, uuid) FROM PUBLIC, anon');
    expect(sql).toContain('REVOKE ALL ON FUNCTION public.can_grade_action_plan(uuid) FROM PUBLIC, anon');
  });
});
