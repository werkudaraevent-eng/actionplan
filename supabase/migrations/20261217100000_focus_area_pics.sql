-- Focus area PICs grade the plans of their focus area.
--
-- Until now only admins graded. Each company now appoints one or more PICs per focus area
-- (master_options category 'AREA_OF_FOCUS', stored on a plan as the label in
-- action_plans.area_focus). A focus area's plans are spread over every department, so a
-- PIC needs to see and grade them across departments. Decisions (user, 2026-12-17):
--
--   * admins (and holding admins) keep grading everything, as a fallback;
--   * PIC grading starts with the 2027 plans. The first year is per company, in
--     system_settings.scoring_policies.focus_area_pic_start_year (default 2027); earlier
--     plans stay with the admin. A PIC can still see them;
--   * a PIC also grades the plans of their own department;
--   * one PIC per focus area by default. scoring_policies.allow_multiple_focus_area_pics
--     (default false) lets a company appoint more.
--
-- Plans whose focus area has no PIC, or whose focus area was typed in by hand, are graded
-- by the admin as before.
--
-- Builds on 20261217090000_secure_grade_action_plan.sql (can_grade_action_plan).

-- ── 1. Who is PIC of which focus area ───────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.focus_area_pics (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id    uuid NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  focus_area_id uuid NOT NULL REFERENCES public.master_options(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    uuid DEFAULT auth.uid(),
  CONSTRAINT focus_area_pics_unique UNIQUE (focus_area_id, user_id)
);

CREATE INDEX IF NOT EXISTS focus_area_pics_user_idx ON public.focus_area_pics (user_id);
CREATE INDEX IF NOT EXISTS focus_area_pics_company_idx ON public.focus_area_pics (company_id);

COMMENT ON TABLE public.focus_area_pics IS
  'PICs appointed per focus area (master_options AREA_OF_FOCUS). A PIC grades the submitted plans of that focus area in every department, from the company''s start year on.';

-- Company policies (system_settings.scoring_policies), with their defaults.
CREATE OR REPLACE FUNCTION public.company_allows_multiple_focus_area_pics(p_company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE((
    SELECT CASE WHEN jsonb_typeof(s.scoring_policies -> 'allow_multiple_focus_area_pics') = 'boolean'
                THEN (s.scoring_policies ->> 'allow_multiple_focus_area_pics')::boolean END
    FROM public.system_settings s
    WHERE s.company_id = p_company_id
  ), false);
$$;

CREATE OR REPLACE FUNCTION public.focus_area_pic_start_year(p_company_id uuid)
RETURNS integer
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE((
    SELECT CASE WHEN jsonb_typeof(s.scoring_policies -> 'focus_area_pic_start_year') = 'number'
                THEN (s.scoring_policies ->> 'focus_area_pic_start_year')::numeric::integer END
    FROM public.system_settings s
    WHERE s.company_id = p_company_id
  ), 2027);
$$;

REVOKE ALL ON FUNCTION public.company_allows_multiple_focus_area_pics(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.focus_area_pic_start_year(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.company_allows_multiple_focus_area_pics(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.focus_area_pic_start_year(uuid) TO authenticated, service_role;

-- The focus area and the person must both belong to the row's company, and a focus area
-- has one PIC unless the company allows more.
CREATE OR REPLACE FUNCTION public.validate_focus_area_pic()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.master_options m
    WHERE m.id = NEW.focus_area_id
      AND m.category = 'AREA_OF_FOCUS'
      AND m.company_id = NEW.company_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'FOCUS_AREA_NOT_IN_COMPANY';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = NEW.user_id
      AND p.company_id = NEW.company_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'FOCUS_AREA_PIC_NOT_IN_COMPANY';
  END IF;

  IF NOT public.company_allows_multiple_focus_area_pics(NEW.company_id)
    AND EXISTS (
      SELECT 1 FROM public.focus_area_pics f
      WHERE f.focus_area_id = NEW.focus_area_id
        AND f.id IS DISTINCT FROM NEW.id
    )
  THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'FOCUS_AREA_SINGLE_PIC';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_focus_area_pic ON public.focus_area_pics;
CREATE TRIGGER validate_focus_area_pic
  BEFORE INSERT OR UPDATE ON public.focus_area_pics
  FOR EACH ROW EXECUTE FUNCTION public.validate_focus_area_pic();

-- Admin of the company, or holding admin.
CREATE OR REPLACE FUNCTION public.user_is_company_admin(p_company_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid()
      AND (
        lower(p.role) = 'holding_admin'
        OR (p.company_id = p_company_id AND lower(p.role) IN ('admin', 'administrator'))
      )
  );
$$;

REVOKE ALL ON FUNCTION public.user_is_company_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_is_company_admin(uuid) TO authenticated, service_role;

ALTER TABLE public.focus_area_pics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS focus_area_pics_select ON public.focus_area_pics;
CREATE POLICY focus_area_pics_select ON public.focus_area_pics
  FOR SELECT TO authenticated
  USING (
    company_id = (SELECT p.company_id FROM public.profiles p WHERE p.id = auth.uid())
    OR public.user_is_company_admin(company_id)
  );

DROP POLICY IF EXISTS focus_area_pics_insert_admin ON public.focus_area_pics;
CREATE POLICY focus_area_pics_insert_admin ON public.focus_area_pics
  FOR INSERT TO authenticated
  WITH CHECK (public.user_is_company_admin(company_id));

DROP POLICY IF EXISTS focus_area_pics_update_admin ON public.focus_area_pics;
CREATE POLICY focus_area_pics_update_admin ON public.focus_area_pics
  FOR UPDATE TO authenticated
  USING (public.user_is_company_admin(company_id))
  WITH CHECK (public.user_is_company_admin(company_id));

DROP POLICY IF EXISTS focus_area_pics_delete_admin ON public.focus_area_pics;
CREATE POLICY focus_area_pics_delete_admin ON public.focus_area_pics
  FOR DELETE TO authenticated
  USING (public.user_is_company_admin(company_id));

REVOKE ALL ON public.focus_area_pics FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.focus_area_pics TO authenticated;

-- Is the caller a PIC of this focus area? Matched by label: case and outer spacing ignored,
-- inner runs of spaces collapsed (same as normalizeFocusArea in src/utils/focusAreaPicUtils.js).
CREATE OR REPLACE FUNCTION public.user_is_focus_area_pic(p_company_id uuid, p_area_focus text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT p_area_focus IS NOT NULL
    AND btrim(p_area_focus) <> ''
    AND EXISTS (
      SELECT 1
      FROM public.focus_area_pics f
      JOIN public.master_options m ON m.id = f.focus_area_id
      WHERE f.user_id = auth.uid()
        AND f.company_id = p_company_id
        AND m.is_active
        AND lower(regexp_replace(btrim(m.label), '\s+', ' ', 'g'))
          = lower(regexp_replace(btrim(p_area_focus), '\s+', ' ', 'g'))
    );
$$;

REVOKE ALL ON FUNCTION public.user_is_focus_area_pic(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.user_is_focus_area_pic(uuid, text) TO authenticated, service_role;

-- ── 2. Who may grade ────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.can_grade_action_plan(p_plan_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
  v_user_company uuid;
  v_plan public.action_plans%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN false;
  END IF;

  SELECT lower(p.role), p.company_id
  INTO v_role, v_user_company
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF v_role IS NULL THEN
    RETURN false;
  END IF;

  IF v_role = 'holding_admin' THEN
    RETURN true;
  END IF;

  SELECT * INTO v_plan
  FROM public.action_plans a
  WHERE a.id = p_plan_id;

  IF v_plan.id IS NULL OR v_plan.company_id IS DISTINCT FROM v_user_company THEN
    RETURN false;
  END IF;

  IF v_role IN ('admin', 'administrator') THEN
    RETURN true;
  END IF;

  -- Focus area PIC, for plans from the company's start year on (own department included).
  RETURN v_plan.deleted_at IS NULL
    AND v_plan.year >= public.focus_area_pic_start_year(v_plan.company_id)
    AND public.user_is_focus_area_pic(v_plan.company_id, v_plan.area_focus);
END;
$$;

REVOKE ALL ON FUNCTION public.can_grade_action_plan(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_grade_action_plan(uuid) TO authenticated, service_role;

-- ── 3. PICs see every plan of their focus area ──────────────────────────────────────

DROP POLICY IF EXISTS action_plans_select_focus_area_pic ON public.action_plans;
CREATE POLICY action_plans_select_focus_area_pic ON public.action_plans
  FOR SELECT TO authenticated
  USING (deleted_at IS NULL AND public.user_is_focus_area_pic(company_id, area_focus));

-- ── 4. Graders may write the grading fields, and only those ────────────────────────
--
-- The grading modal writes a few fields directly (revision verdict, failure reason, drop
-- and carry-over markers). A PIC usually has no update right on another department's
-- plans, so this policy gives graders one, and the guard below limits what a caller who
-- is here only as a grader may change.

DROP POLICY IF EXISTS action_plans_update_grader ON public.action_plans;
CREATE POLICY action_plans_update_grader ON public.action_plans
  FOR UPDATE TO authenticated
  USING (public.can_grade_action_plan(id))
  WITH CHECK (public.can_grade_action_plan(id));

CREATE OR REPLACE FUNCTION public.guard_grader_only_plan_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_allowed text[] := ARRAY[
    'status', 'quality_score', 'admin_feedback', 'submission_status',
    'reviewed_by', 'reviewed_at', 'temporary_unlock_expiry',
    'gap_category', 'specify_reason',
    'resolution_type', 'is_carry_over', 'is_drop_pending', 'carried_to_month',
    'updated_at'
  ];
BEGIN
  -- RPCs (SECURITY DEFINER, owned by postgres) and the finalizer are trusted.
  IF current_user IN ('postgres', 'division_finalizer', 'service_role', 'supabase_admin')
    OR auth.uid() IS NULL
  THEN
    RETURN NEW;
  END IF;

  -- Anyone with a normal edit right on this plan is not limited here.
  IF public.can_update_action_plan(
    OLD.company_id, OLD.department_code, OLD.division_id, OLD.pic_ids, OLD.support_pic_ids
  ) THEN
    RETURN NEW;
  END IF;

  -- From here the caller can only be updating as a focus area grader.
  IF (to_jsonb(NEW) - v_allowed) IS DISTINCT FROM (to_jsonb(OLD) - v_allowed) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'GRADER_MAY_ONLY_CHANGE_GRADING_FIELDS';
  END IF;

  -- Before grading: only a submitted plan. After grading: only the grader's own result.
  IF OLD.submission_status IS DISTINCT FROM 'submitted'
    AND OLD.reviewed_by IS DISTINCT FROM auth.uid()
  THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'GRADER_PLAN_NOT_SUBMITTED';
  END IF;

  -- Scores are set by grade_action_plan; directly a grader may only clear one (revision).
  IF NEW.quality_score IS DISTINCT FROM OLD.quality_score AND NEW.quality_score IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'GRADER_SCORE_VIA_RPC_ONLY';
  END IF;

  -- A grader can send a plan back to draft, never submit it.
  IF NEW.submission_status IS DISTINCT FROM OLD.submission_status
    AND NEW.submission_status IS DISTINCT FROM 'draft'
  THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'GRADER_MAY_ONLY_RETURN_TO_DRAFT';
  END IF;

  IF NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
    AND NEW.reviewed_by IS DISTINCT FROM auth.uid()
  THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'GRADER_REVIEWER_MUST_BE_SELF';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS action_plan_grader_column_guard ON public.action_plans;
CREATE TRIGGER action_plan_grader_column_guard
  BEFORE UPDATE ON public.action_plans
  FOR EACH ROW EXECUTE FUNCTION public.guard_grader_only_plan_update();

-- ── 5. Carry-over and history for graders ───────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.carry_over_plan(p_plan_id uuid, p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_plan public.action_plans%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'AUTHENTICATION_REQUIRED';
  END IF;

  SELECT * INTO v_plan
  FROM public.action_plans
  WHERE id = p_plan_id
    AND deleted_at IS NULL;

  IF v_plan.id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0002', MESSAGE = 'CARRY_OVER_PLAN_NOT_FOUND';
  END IF;

  IF public.can_update_action_plan(
    v_plan.company_id,
    v_plan.department_code,
    v_plan.division_id,
    v_plan.pic_ids,
    v_plan.support_pic_ids
  ) IS NOT TRUE
    AND public.can_grade_action_plan(p_plan_id) IS NOT TRUE
  THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'CARRY_OVER_SCOPE_DENIED';
  END IF;

  RETURN public.create_carry_over_plan_internal(p_plan_id, auth.uid());
END;
$$;

-- A PIC can read the history of plans they can see, and log a drop they decided.
DROP POLICY IF EXISTS audit_logs_select_focus_area_pic ON public.audit_logs;
CREATE POLICY audit_logs_select_focus_area_pic ON public.audit_logs
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.action_plans ap
    WHERE ap.id = audit_logs.action_plan_id
      AND public.user_is_focus_area_pic(ap.company_id, ap.area_focus)
  ));

DROP POLICY IF EXISTS audit_logs_insert_grader ON public.audit_logs;
CREATE POLICY audit_logs_insert_grader ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.can_grade_action_plan(action_plan_id)
  );
