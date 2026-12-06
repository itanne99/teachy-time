ALTER TABLE public.alarms
  DROP CONSTRAINT IF EXISTS alarms_sound_id_fkey,
  ALTER COLUMN sound_id TYPE text USING sound_id::text;
