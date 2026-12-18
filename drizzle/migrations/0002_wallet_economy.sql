ALTER TABLE public.users ADD COLUMN last_refill_at timestamptz, ADD COLUMN referred_by bigint;
ALTER TABLE public.transactions ADD COLUMN external_id text UNIQUE;

CREATE TABLE public.matches_and_coupons (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE, from_user uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, to_user uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, title text NOT NULL, cost integer NOT NULL DEFAULT 0, status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent','redeemed')), created_at timestamptz NOT NULL DEFAULT now(), redeemed_at timestamptz);
GRANT ALL ON public.matches_and_coupons TO service_role;
ALTER TABLE public.matches_and_coupons ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER coupons_ring AFTER INSERT OR UPDATE ON public.matches_and_coupons FOR EACH ROW EXECUTE FUNCTION public.lailatna_room_ring();

CREATE OR REPLACE FUNCTION public.lailatna_refill(p_user uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
UPDATE public.users SET daily_coins=5, free_key=1, last_refill_at=now() WHERE id=p_user AND (last_refill_at IS NULL OR last_refill_at <= now()-interval '24 hours');
END $$;

CREATE OR REPLACE FUNCTION public.lailatna_convert(p_user uuid, p_rate integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE u public.users; BEGIN
SELECT * INTO u FROM public.users WHERE id=p_user FOR UPDATE;
IF p_rate < 1 OR u.vault_coins < p_rate THEN RAISE EXCEPTION 'تحتاج % عملات في الخزنة', p_rate; END IF;
UPDATE public.users SET vault_coins=vault_coins-p_rate, permanent_keys=permanent_keys+1 WHERE id=u.id;
INSERT INTO public.transactions(user_id,couple_id,kind,currency,amount) VALUES (u.id,u.couple_id,'convert','coin',-p_rate),(u.id,u.couple_id,'convert','key',1);
END $$;

CREATE OR REPLACE FUNCTION public.lailatna_send_coupon(p_user uuid, p_title text, p_cost integer) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE u public.users; c public.couples; partner uuid; id uuid; BEGIN
SELECT * INTO u FROM public.users WHERE id=p_user;
SELECT * INTO c FROM public.couples WHERE id=u.couple_id;
partner := CASE WHEN u.role='husband' THEN c.wife_id ELSE c.husband_id END;
IF partner IS NULL THEN RAISE EXCEPTION 'اربطا حسابيكما أولًا'; END IF;
PERFORM public.lailatna_spend_coins(u.id, p_cost, 'coupon');
INSERT INTO public.matches_and_coupons(couple_id,from_user,to_user,title,cost) VALUES (c.id,u.id,partner,left(trim(p_title),80),p_cost) RETURNING matches_and_coupons.id INTO id;
RETURN id; END $$;

CREATE OR REPLACE FUNCTION public.lailatna_credit_stars(p_user uuid, p_keys integer, p_charge text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE u public.users; BEGIN
IF EXISTS (SELECT 1 FROM public.transactions WHERE external_id=p_charge) THEN RETURN false; END IF;
SELECT * INTO u FROM public.users WHERE id=p_user FOR UPDATE;
IF u.id IS NULL THEN RETURN false; END IF;
UPDATE public.users SET permanent_keys=permanent_keys+p_keys WHERE id=u.id;
INSERT INTO public.transactions(user_id,couple_id,kind,currency,amount,external_id) VALUES (u.id,u.couple_id,'stars_purchase','key',p_keys,p_charge);
RETURN true; END $$;

CREATE OR REPLACE FUNCTION public.lailatna_referral(p_user uuid, p_ref_tg bigint) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE u public.users; r public.users; BEGIN
SELECT * INTO u FROM public.users WHERE id=p_user FOR UPDATE;
IF u.referred_by IS NOT NULL OR u.tg_id=p_ref_tg THEN RETURN false; END IF;
SELECT * INTO r FROM public.users WHERE tg_id=p_ref_tg FOR UPDATE;
IF r.id IS NULL THEN RETURN false; END IF;
UPDATE public.users SET referred_by=p_ref_tg WHERE id=u.id;
UPDATE public.users SET permanent_keys=permanent_keys+1 WHERE id=r.id;
INSERT INTO public.transactions(user_id,couple_id,kind,currency,amount) VALUES (r.id,r.couple_id,'referral','key',1);
RETURN true; END $$;

REVOKE ALL ON FUNCTION public.lailatna_refill(uuid), public.lailatna_convert(uuid,integer), public.lailatna_send_coupon(uuid,text,integer), public.lailatna_credit_stars(uuid,integer,text), public.lailatna_referral(uuid,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lailatna_refill(uuid), public.lailatna_convert(uuid,integer), public.lailatna_send_coupon(uuid,text,integer), public.lailatna_credit_stars(uuid,integer,text), public.lailatna_referral(uuid,bigint) TO service_role;

UPDATE public.app_settings SET value = value || '{"daily_coins":5,"coins_per_key":10,"coupon_cost":3,"custom_coupon_cost":5}'::jsonb WHERE key='economy';