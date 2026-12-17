-- Strategies sit under a focus area.
--
-- A focus area (master_options AREA_OF_FOCUS, e.g. Sustainability) is broken down into
-- strategies (dropdown_options category 'goal'). Until now the two lists were unrelated,
-- so a plan could pair any focus area with any strategy. A strategy now names its focus
-- area; the plan form offers the strategies of the chosen focus area, plus those not
-- filed under one yet. Plans keep storing both as text, so nothing about existing plans
-- or grading changes.

ALTER TABLE public.dropdown_options
  ADD COLUMN IF NOT EXISTS focus_area_id uuid REFERENCES public.master_options(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS dropdown_options_focus_area_idx
  ON public.dropdown_options (focus_area_id)
  WHERE focus_area_id IS NOT NULL;

COMMENT ON COLUMN public.dropdown_options.focus_area_id IS
  'For category ''goal'' (strategy): the focus area (master_options AREA_OF_FOCUS, same company) it belongs to. NULL = not filed yet.';

-- Only a strategy can have a focus area, and only one of its own company.
CREATE OR REPLACE FUNCTION public.validate_strategy_focus_area()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.focus_area_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.category IS DISTINCT FROM 'goal' THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'FOCUS_AREA_ONLY_FOR_STRATEGIES';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.master_options m
    WHERE m.id = NEW.focus_area_id
      AND m.category = 'AREA_OF_FOCUS'
      AND m.company_id IS NOT DISTINCT FROM NEW.company_id
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'FOCUS_AREA_NOT_IN_COMPANY';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_strategy_focus_area ON public.dropdown_options;
CREATE TRIGGER validate_strategy_focus_area
  BEFORE INSERT OR UPDATE OF focus_area_id, category, company_id ON public.dropdown_options
  FOR EACH ROW EXECUTE FUNCTION public.validate_strategy_focus_area();
