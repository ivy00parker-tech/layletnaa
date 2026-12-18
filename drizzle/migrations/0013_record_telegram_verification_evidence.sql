ALTER TABLE public.users ADD COLUMN tg_verified_at timestamptz;
COMMENT ON COLUMN public.users.tg_verified_at IS 'Set only after server-side Telegram initData signature and expiry verification; never infer verification from nickname or ID range.';
UPDATE public.users SET tg_verified = false WHERE tg_verified = true AND tg_verified_at IS NULL;