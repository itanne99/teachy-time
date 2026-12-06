-- Add custom sound columns to the alarms table idempotently
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='alarms' AND column_name='play_sound') THEN
        ALTER TABLE public.alarms ADD COLUMN play_sound boolean DEFAULT false;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='alarms' AND column_name='play_warning_sound') THEN
        ALTER TABLE public.alarms ADD COLUMN play_warning_sound boolean DEFAULT false;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='alarms' AND column_name='sound_id') THEN
        ALTER TABLE public.alarms ADD COLUMN sound_id uuid REFERENCES public.alarm_sounds(id) ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='alarms' AND column_name='warning_sound_id') THEN
        ALTER TABLE public.alarms ADD COLUMN warning_sound_id text;
    END IF;
END $$;
