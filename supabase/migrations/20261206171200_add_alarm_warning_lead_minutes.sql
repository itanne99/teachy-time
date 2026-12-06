ALTER TABLE public.alarms
  ADD COLUMN IF NOT EXISTS warning_lead_minutes integer CHECK (warning_lead_minutes >= 1 AND warning_lead_minutes <= 60);
