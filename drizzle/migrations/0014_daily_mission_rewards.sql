CREATE TABLE public.daily_reward_claims (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 day date NOT NULL,
 kind text NOT NULL CHECK (kind IN ('login','answer')),
 amount integer NOT NULL CHECK (amount BETWEEN 1 AND 7),
 streak integer NOT NULL DEFAULT 1 CHECK (streak >= 1),
 UNIQUE(user_id,day,kind)
);
GRANT ALL ON public.daily_reward_claims TO service_role;
ALTER TABLE public.daily_reward_claims ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.lailatna_daily_rewards(p_user uuid,p_claim text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 d date := (now() AT TIME ZONE 'UTC')::date;
 u public.users%ROWTYPE;
 streak_now integer;
 login_done boolean;
 answer_done boolean;
 answered boolean;
 room_done boolean;
 reward integer;
 granted integer := 0;
BEGIN
 SELECT * INTO u FROM public.users WHERE id=p_user FOR UPDATE;
 IF NOT FOUND OR NOT u.tg_verified OR u.tg_verified_at IS NULL THEN RAISE EXCEPTION 'Telegram verification required'; END IF;
 SELECT streak INTO streak_now FROM public.daily_reward_claims WHERE user_id=p_user AND day=d AND kind='login';
 login_done := FOUND;
 IF NOT login_done THEN
  SELECT streak+1 INTO streak_now FROM public.daily_reward_claims WHERE user_id=p_user AND day=d-1 AND kind='login';
  streak_now := coalesce(streak_now,1);
 END IF;
 reward := least(streak_now,7);
 SELECT EXISTS(SELECT 1 FROM public.daily_answers WHERE user_id=p_user AND day=d) INTO answered;
 SELECT EXISTS(SELECT 1 FROM public.daily_reward_claims WHERE user_id=p_user AND day=d AND kind='answer') INTO answer_done;
 SELECT EXISTS(SELECT 1 FROM public.transactions WHERE user_id=p_user AND kind='session_bonus' AND created_at >= d::timestamp AT TIME ZONE 'UTC' AND created_at < (d+1)::timestamp AT TIME ZONE 'UTC') INTO room_done;
 IF p_claim IS NOT NULL THEN
  IF p_claim NOT IN ('login','answer') THEN RAISE EXCEPTION 'Invalid daily reward'; END IF;
  IF p_claim='answer' AND NOT answered THEN RAISE EXCEPTION 'Answer today first'; END IF;
  INSERT INTO public.daily_reward_claims(user_id,day,kind,amount,streak)
   VALUES(p_user,d,p_claim,CASE WHEN p_claim='login' THEN reward ELSE 1 END,streak_now)
   ON CONFLICT(user_id,day,kind) DO NOTHING;
  IF FOUND THEN
   granted := CASE WHEN p_claim='login' THEN reward ELSE 1 END;
   UPDATE public.users SET vault_coins=vault_coins+granted WHERE id=p_user;
   INSERT INTO public.transactions(user_id,couple_id,kind,currency,amount,external_id)
   VALUES(p_user,u.couple_id,'daily_reward','coins',granted,'daily:'||p_user::text||':'||d::text||':'||p_claim);
  END IF;
  IF p_claim='login' THEN login_done := true; ELSE answer_done := true; END IF;
 END IF;
 RETURN jsonb_build_object('day',d,'streak',streak_now,'loginReward',reward,'loginClaimed',login_done,'answerAvailable',answered,'answerClaimed',answer_done,'roomDone',room_done,'granted',granted);
END $$;
REVOKE ALL ON FUNCTION public.lailatna_daily_rewards(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.lailatna_daily_rewards(uuid,text) TO service_role;