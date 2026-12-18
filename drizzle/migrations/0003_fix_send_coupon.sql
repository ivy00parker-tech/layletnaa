CREATE OR REPLACE FUNCTION public.lailatna_send_coupon(p_user uuid, p_title text, p_cost integer) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE u public.users; c public.couples; partner uuid; new_id uuid; BEGIN
SELECT * INTO u FROM public.users WHERE users.id=p_user;
SELECT * INTO c FROM public.couples WHERE couples.id=u.couple_id;
partner := CASE WHEN u.role='husband' THEN c.wife_id ELSE c.husband_id END;
IF partner IS NULL THEN RAISE EXCEPTION 'اربطا حسابيكما أولًا'; END IF;
PERFORM public.lailatna_spend_coins(u.id, p_cost, 'coupon');
INSERT INTO public.matches_and_coupons(couple_id,from_user,to_user,title,cost) VALUES (c.id,u.id,partner,left(trim(p_title),80),p_cost) RETURNING matches_and_coupons.id INTO new_id;
RETURN new_id; END $$;