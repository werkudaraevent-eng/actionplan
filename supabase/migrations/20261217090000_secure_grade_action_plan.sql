-- Only graders can grade.
--
-- grade_action_plan is SECURITY DEFINER, so it runs past RLS, yet it never checked who was
-- calling, and EXECUTE was granted to anon as well as authenticated. Anyone holding the
-- public anon key could score any submitted plan in any company. The UI hid the grade
-- button from non-admins, but nothing on the server enforced it.
--
-- This migration:
--   * adds can_grade_action_plan(plan_id), the single place that decides who may grade.
--     Today that is a holding admin (any company) or an admin of the plan's own company,
--     matching who can open the grading modal in the app;
--   * makes grade_action_plan refuse everyone else, and record the caller as reviewer
--     instead of trusting the p_reviewed_by argument;
--   * reads the strict-grading thresholds of the plan's own company. The function still
--     read system_settings row id = 1 (Werkudara) from before settings became per company;
--   * revokes EXECUTE from anon and PUBLIC.
--
-- The signature is unchanged, so the app needs no change.

CREATE OR REPLACE FUNCTION public.can_grade_action_plan(p_plan_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role text;
  v_user_company uuid;
  v_plan_company uuid;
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

  SELECT a.company_id INTO v_plan_company
  FROM public.action_plans a
  WHERE a.id = p_plan_id;

  IF v_plan_company IS NULL OR v_plan_company IS DISTINCT FROM v_user_company THEN
    RETURN false;
  END IF;

  RETURN v_role IN ('admin', 'administrator');
END;
$$;

REVOKE ALL ON FUNCTION public.can_grade_action_plan(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_grade_action_plan(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.grade_action_plan(
  p_plan_id uuid,
  p_input_score integer,
  p_status text DEFAULT 'Achieved'::text,
  p_admin_feedback text DEFAULT NULL::text,
  p_reviewed_by uuid DEFAULT NULL::uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_strict             boolean;
  v_threshold_uh       integer;
  v_threshold_h        integer;
  v_threshold_m        integer;
  v_threshold_l        integer;
  v_company_id         uuid;
  v_category           text;
  v_max_score          integer;
  v_submission_status  text;
  v_selected_threshold integer;
  v_passing_target     integer;
  v_final_status       text;
  v_final_score        integer;
  v_cat_upper          text;
BEGIN
  -- 0. Who may grade (p_reviewed_by is kept for the signature but no longer trusted)
  IF NOT public.can_grade_action_plan(p_plan_id) THEN
    RAISE EXCEPTION 'You are not allowed to grade this plan'
      USING ERRCODE = '42501';
  END IF;

  -- 1. Fetch plan data with race-condition guard
  SELECT company_id, category, max_possible_score, submission_status
  INTO v_company_id, v_category, v_max_score, v_submission_status
  FROM public.action_plans
  WHERE id = p_plan_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Plan not found: %', p_plan_id;
  END IF;

  IF v_submission_status <> 'submitted' THEN
    RAISE EXCEPTION 'Plan is not in submitted status (may have been recalled)';
  END IF;

  -- 2. Settings of the plan's own company
  SELECT is_strict_grading_enabled, threshold_uh, threshold_h, threshold_m, threshold_l
  INTO v_strict, v_threshold_uh, v_threshold_h, v_threshold_m, v_threshold_l
  FROM public.system_settings
  WHERE company_id = v_company_id;

  v_strict := COALESCE(v_strict, false);

  -- Default max score
  IF v_max_score IS NULL OR v_max_score <= 0 THEN
    v_max_score := 100;
  END IF;

  -- Clamp input score
  v_final_score := LEAST(p_input_score, v_max_score);

  -- 3. Determine status
  IF v_strict THEN
    v_cat_upper := UPPER(COALESCE(v_category, ''));

    IF v_cat_upper LIKE 'UH%' OR v_cat_upper LIKE 'ULTRA%' THEN
      v_selected_threshold := v_threshold_uh;
    ELSIF v_cat_upper LIKE 'H%' OR v_cat_upper = 'HIGH' THEN
      v_selected_threshold := v_threshold_h;
    ELSIF v_cat_upper LIKE 'M%' OR v_cat_upper = 'MEDIUM' THEN
      v_selected_threshold := v_threshold_m;
    ELSIF v_cat_upper LIKE 'L%' OR v_cat_upper = 'LOW' THEN
      v_selected_threshold := v_threshold_l;
    ELSE
      -- Unknown category: fall back to medium threshold
      v_selected_threshold := v_threshold_m;
    END IF;

    -- Fairness: cap threshold at plan's max possible score
    v_passing_target := LEAST(v_selected_threshold, v_max_score);

    IF v_final_score >= v_passing_target THEN
      v_final_status := 'Achieved';
    ELSE
      v_final_status := 'Not Achieved';
    END IF;
  ELSE
    -- Flexible mode: respect the grader's decision
    v_final_status := p_status;
  END IF;

  -- 4. Update the plan
  UPDATE public.action_plans
  SET quality_score  = v_final_score,
      status         = v_final_status,
      admin_feedback = p_admin_feedback,
      reviewed_by    = auth.uid(),
      reviewed_at    = now(),
      updated_at     = now()
  WHERE id = p_plan_id;

  RETURN jsonb_build_object(
    'success', true,
    'final_status', v_final_status,
    'final_score', v_final_score,
    'passing_target', v_passing_target,
    'strict_mode', v_strict,
    'selected_threshold', v_selected_threshold
  );
END;
$$;

REVOKE ALL ON FUNCTION public.grade_action_plan(uuid, integer, text, text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grade_action_plan(uuid, integer, text, text, uuid) TO authenticated, service_role;
