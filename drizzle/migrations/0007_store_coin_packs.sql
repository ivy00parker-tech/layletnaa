CREATE OR REPLACE FUNCTION public.lailatna_credit_pack(p_user uuid, p_keys integer, p_coins integer, p_charge text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE u public.users; BEGIN
IF p_keys < 0 OR p_coins < 0 OR p_keys + p_coins = 0 THEN RETURN false; END IF;
IF EXISTS (SELECT 1 FROM public.transactions WHERE external_id IN (p_charge, p_charge || ':coin')) THEN RETURN false; END IF;
SELECT * INTO u FROM public.users WHERE id=p_user FOR UPDATE;
IF u.id IS NULL THEN RETURN false; END IF;
UPDATE public.users SET permanent_keys=permanent_keys+p_keys, vault_coins=vault_coins+p_coins WHERE id=u.id;
IF p_keys > 0 THEN INSERT INTO public.transactions(user_id,couple_id,kind,currency,amount,external_id) VALUES (u.id,u.couple_id,'stars_purchase','key',p_keys,p_charge); END IF;
IF p_coins > 0 THEN INSERT INTO public.transactions(user_id,couple_id,kind,currency,amount,external_id) VALUES (u.id,u.couple_id,'stars_purchase','coin',p_coins,p_charge || ':coin'); END IF;
RETURN true; END $$;
REVOKE ALL ON FUNCTION public.lailatna_credit_pack(uuid,integer,integer,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lailatna_credit_pack(uuid,integer,integer,text) TO service_role;
UPDATE public.app_settings SET value='[
 {"name":"باقة البداية","stars":50,"keys":3,"coins":0,"active":true,"popular":false},
 {"name":"باقة العشاق","stars":120,"keys":8,"coins":0,"active":true,"popular":false},
 {"name":"باقة الليالي","stars":250,"keys":20,"coins":0,"active":true,"popular":false},
 {"name":"حفنة عملات","stars":25,"keys":0,"coins":30,"active":true,"popular":false},
 {"name":"كنز العملات","stars":100,"keys":0,"coins":150,"active":true,"popular":false},
 {"name":"باقة السهرة","stars":150,"keys":8,"coins":60,"active":true,"popular":true},
 {"name":"باقة الحب الكاملة","stars":300,"keys":20,"coins":200,"active":true,"popular":false}
]'::jsonb WHERE key='stars_packs';