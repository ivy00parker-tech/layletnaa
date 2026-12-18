-- Run using a privileged database test connection. All fixtures roll back.
BEGIN;
DO $$
DECLARE
  husband uuid := gen_random_uuid(); wife uuid := gen_random_uuid();
  couple uuid := gen_random_uuid(); room uuid;
BEGIN
  SELECT id INTO room FROM public.rooms_config LIMIT 1;
  IF room IS NULL THEN RAISE EXCEPTION 'Room catalog required'; END IF;
  INSERT INTO public.users(id,tg_id,nickname,role,vault_coins)
  VALUES(husband,900000000000011,'Session QA husband','husband',4),
        (wife,900000000000012,'Session QA wife','wife',8);
  IF EXISTS(SELECT 1 FROM public.users WHERE id IN(husband,wife) AND (tg_verified OR tg_verified_at IS NOT NULL)) THEN
    RAISE EXCEPTION 'Seeded users must not count as verified Telegram users';
  END IF;
  INSERT INTO public.couples(id,husband_id,wife_id,invite_code) VALUES(couple,husband,wife,upper('QA' || substr(replace(couple::text,'-',''),1,4)));
  UPDATE public.users SET couple_id=couple WHERE id IN(husband,wife);
  INSERT INTO public.active_rooms(couple_id,room_id,room_title,current_card_text,started_at)
  VALUES(couple,room,'QA','QA',now()-interval '14 minutes');
  IF public.lailatna_room_end(husband,false) THEN RAISE EXCEPTION 'Early session must not earn a reward'; END IF;
  IF (SELECT vault_coins FROM public.users WHERE id=husband)<>4 OR (SELECT vault_coins FROM public.users WHERE id=wife)<>8 THEN
    RAISE EXCEPTION 'Early session changed a wallet';
  END IF;
  INSERT INTO public.active_rooms(couple_id,room_id,room_title,current_card_text,started_at)
  VALUES(couple,room,'QA','QA',now()-interval '15 minutes');
  IF NOT public.lailatna_room_end(wife,false) THEN RAISE EXCEPTION 'Completed session must earn a reward'; END IF;
  IF (SELECT vault_coins FROM public.users WHERE id=husband)<>5 THEN RAISE EXCEPTION 'Husband did not receive exactly one coin'; END IF;
  IF (SELECT vault_coins FROM public.users WHERE id=wife)<>9 THEN RAISE EXCEPTION 'Wife did not receive exactly one coin'; END IF;
  IF (SELECT streak FROM public.couples WHERE id=couple)<>1 THEN RAISE EXCEPTION 'Streak must increment once'; END IF;
  IF (SELECT count(*) FROM public.transactions WHERE couple_id=couple AND kind='session_bonus' AND amount=1)<>2 THEN
    RAISE EXCEPTION 'Both wallet credits must be recorded';
  END IF;
  IF public.lailatna_room_end(husband,false) THEN RAISE EXCEPTION 'Repeated completion granted another reward'; END IF;
  IF (SELECT vault_coins FROM public.users WHERE id=husband)<>5 OR (SELECT vault_coins FROM public.users WHERE id=wife)<>9 THEN
    RAISE EXCEPTION 'Repeated completion changed a wallet';
  END IF;
END $$;
ROLLBACK;