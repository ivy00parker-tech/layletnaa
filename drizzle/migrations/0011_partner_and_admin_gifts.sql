CREATE OR REPLACE FUNCTION public.lailatna_gift_avatar(p_from uuid, p_to uuid, p_avatar text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE u public.users; t public.users; cost integer; daily integer;
BEGIN
SELECT * INTO u FROM public.users WHERE id=p_from FOR UPDATE;
SELECT * INTO t FROM public.users WHERE id=p_to FOR UPDATE;
IF u.id IS NULL OR t.id IS NULL OR u.couple_id IS NULL OR u.couple_id IS DISTINCT FROM t.couple_id OR u.id=t.id THEN RAISE EXCEPTION 'الشريك غير مرتبط'; END IF;
IF EXISTS(SELECT 1 FROM public.avatar_ownership WHERE user_id=p_to AND avatar_id=p_avatar) THEN RAISE EXCEPTION 'شريكك يملك هذا الأفاتار بالفعل'; END IF;
SELECT coin_cost INTO cost FROM public.avatar_catalog WHERE id=p_avatar AND coin_cost>0;
IF cost IS NULL THEN RAISE EXCEPTION 'الأفاتار غير متاح بعملات اللعبة'; END IF;
IF u.daily_coins+u.vault_coins<cost THEN RAISE EXCEPTION 'رصيد العملات غير كافٍ'; END IF;
daily:=least(u.daily_coins,cost);
UPDATE public.users SET daily_coins=daily_coins-daily,vault_coins=vault_coins-(cost-daily) WHERE id=p_from;
INSERT INTO public.avatar_ownership(user_id,avatar_id,charge_id) VALUES(p_to,p_avatar,'gift-avatar:'||gen_random_uuid()::text);
INSERT INTO public.transactions(user_id,couple_id,kind,currency,amount) VALUES(p_from,u.couple_id,'avatar_gift','coin',-cost);
RETURN true; END $$;

CREATE OR REPLACE FUNCTION public.lailatna_admin_gift(p_user uuid, p_keys integer, p_coins integer, p_avatar text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE u public.users;
BEGIN
IF p_keys<0 OR p_coins<0 THEN RAISE EXCEPTION 'قيمة غير صالحة'; END IF;
SELECT * INTO u FROM public.users WHERE id=p_user FOR UPDATE;
IF u.id IS NULL THEN RAISE EXCEPTION 'المستخدم غير موجود'; END IF;
UPDATE public.users SET permanent_keys=permanent_keys+p_keys, vault_coins=vault_coins+p_coins WHERE id=p_user;
IF p_keys>0 THEN INSERT INTO public.transactions(user_id,couple_id,kind,currency,amount) VALUES(p_user,u.couple_id,'admin_gift','key',p_keys); END IF;
IF p_coins>0 THEN INSERT INTO public.transactions(user_id,couple_id,kind,currency,amount) VALUES(p_user,u.couple_id,'admin_gift','coin',p_coins); END IF;
IF p_avatar IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.avatar_ownership WHERE user_id=p_user AND avatar_id=p_avatar) THEN
  IF NOT EXISTS(SELECT 1 FROM public.avatar_catalog WHERE id=p_avatar) THEN RAISE EXCEPTION 'الأفاتار غير موجود'; END IF;
  INSERT INTO public.avatar_ownership(user_id,avatar_id,charge_id) VALUES(p_user,p_avatar,'admin-avatar:'||gen_random_uuid()::text);
END IF;
END $$;

REVOKE ALL ON FUNCTION public.lailatna_gift_avatar(uuid,uuid,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lailatna_admin_gift(uuid,integer,integer,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lailatna_gift_avatar(uuid,uuid,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.lailatna_admin_gift(uuid,integer,integer,text) TO service_role;