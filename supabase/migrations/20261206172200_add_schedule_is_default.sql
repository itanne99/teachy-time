ALTER TABLE public.schedules
  ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;

-- Backfill: mark each user's 'main' schedule (case-insensitive) as default, else lowest id
WITH ranked AS (
  SELECT DISTINCT ON (user_id) id
  FROM public.schedules
  ORDER BY user_id, (LOWER(name) = 'main') DESC, id ASC
)
UPDATE public.schedules
SET is_default = true
WHERE id IN (SELECT id FROM ranked)
  AND user_id NOT IN (
    SELECT user_id FROM public.schedules WHERE is_default = true
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_schedules_user_default
  ON public.schedules (user_id)
  WHERE is_default = true;

CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
  first_name_val text;
  last_name_val text;
  full_name_val text;
BEGIN
  full_name_val := new.raw_user_meta_data->>'full_name';
  first_name_val := split_part(full_name_val, ' ', 1);

  IF position(' ' in full_name_val) > 0 THEN
    last_name_val := substring(full_name_val from position(' ' in full_name_val) + 1);
  ELSE
    last_name_val := '';
  END IF;

  insert into public.profile (user_id, email, created_by, first_name, last_name)
  values (new.id, new.email, new.id, first_name_val, last_name_val);

  insert into public.schedules (user_id, name, is_default)
  values (new.id, 'main', true);

  return new;
END;
$$;
