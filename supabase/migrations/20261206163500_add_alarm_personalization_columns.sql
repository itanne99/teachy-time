ALTER TABLE public.alarms
  ADD COLUMN IF NOT EXISTS block_color varchar(7) CHECK (block_color ~ '^#[0-9A-Fa-f]{6}$'),
  ADD COLUMN IF NOT EXISTS block_emoji varchar(16);
