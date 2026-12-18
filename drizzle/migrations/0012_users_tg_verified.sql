ALTER TABLE public.users ADD COLUMN tg_verified boolean NOT NULL DEFAULT false;
UPDATE public.users SET tg_verified = true WHERE tg_id > 0 AND tg_id < 9000000000 AND nickname NOT LIKE 'اختبار%';