import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const sql = readFileSync(resolve(projectRoot, 'supabase/migrations/20261217120000_strategy_focus_area.sql'), 'utf8');

describe('strategy focus area migration', () => {
  it('adds a nullable link that empties when the focus area is deleted', () => {
    expect(sql).toContain('ADD COLUMN IF NOT EXISTS focus_area_id uuid REFERENCES public.master_options(id) ON DELETE SET NULL');
    expect(sql).not.toMatch(/ADD COLUMN[^;]*NOT NULL/);
  });

  it('only lets a strategy point at a focus area of its own company', () => {
    expect(sql).toContain("NEW.category IS DISTINCT FROM 'goal'");
    expect(sql).toContain("m.category = 'AREA_OF_FOCUS'");
    expect(sql).toContain('m.company_id IS NOT DISTINCT FROM NEW.company_id');
  });

  it('leaves action_plans alone', () => {
    expect(sql).not.toMatch(/ALTER TABLE public\.action_plans|UPDATE public\.action_plans/);
  });
});
