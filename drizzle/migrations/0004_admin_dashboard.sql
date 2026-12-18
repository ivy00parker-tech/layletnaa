CREATE TABLE public.admin_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), admin_id uuid NOT NULL, action text NOT NULL, details jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.admin_logs TO service_role;
ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms_config ADD COLUMN icon text NOT NULL DEFAULT '🌙';
ALTER TABLE public.rooms_config DROP CONSTRAINT IF EXISTS rooms_config_engine_type_check;
ALTER TABLE public.rooms_config ADD CONSTRAINT rooms_config_engine_type_check CHECK (engine_type IN ('truth_or_dare','roleplay','questions'));
ALTER TABLE public.cards_library ADD COLUMN target_role text NOT NULL DEFAULT 'any' CHECK (target_role IN ('any','husband','wife')), ADD COLUMN timer_seconds integer NOT NULL DEFAULT 60 CHECK (timer_seconds BETWEEN 10 AND 600);
UPDATE public.app_settings SET value = jsonb_build_object('free_key_per_day',1,'referral_keys',1,'welcome_keys',2,'welcome_coins',5) || value WHERE key='economy';
CREATE OR REPLACE FUNCTION public.lailatna_econ(p_key text, p_default integer) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT COALESCE((SELECT (value->>p_key)::integer FROM public.app_settings WHERE key='economy'), p_default) $$;
REVOKE ALL ON FUNCTION public.lailatna_econ(text,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lailatna_econ(text,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.lailatna_refill(p_user uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
UPDATE public.users SET daily_coins=public.lailatna_econ('daily_coins',5), free_key=public.lailatna_econ('free_key_per_day',1), last_refill_at=now() WHERE id=p_user AND (last_refill_at IS NULL OR last_refill_at <= now()-interval '24 hours');
END $$;
CREATE OR REPLACE FUNCTION public.lailatna_referral(p_user uuid, p_ref_tg bigint) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE u public.users; r public.users; k integer := public.lailatna_econ('referral_keys',1); BEGIN
SELECT * INTO u FROM public.users WHERE id=p_user FOR UPDATE;
IF u.referred_by IS NOT NULL OR u.tg_id=p_ref_tg THEN RETURN false; END IF;
SELECT * INTO r FROM public.users WHERE tg_id=p_ref_tg FOR UPDATE;
IF r.id IS NULL THEN RETURN false; END IF;
UPDATE public.users SET referred_by=p_ref_tg WHERE id=u.id;
UPDATE public.users SET permanent_keys=permanent_keys+k WHERE id=r.id;
INSERT INTO public.transactions(user_id,couple_id,kind,currency,amount) VALUES (r.id,r.couple_id,'referral','key',k);
RETURN true; END $$;
DO $do$ BEGIN
EXECUTE replace(pg_get_functiondef('public.lailatna_pair(uuid,text)'::regprocedure), 'permanent_keys=2,vault_coins=5', 'permanent_keys=public.lailatna_econ(''welcome_keys'',2),vault_coins=public.lailatna_econ(''welcome_coins'',5)');
END $do$;