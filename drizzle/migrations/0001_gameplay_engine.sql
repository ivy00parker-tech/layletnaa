ALTER TABLE public.rooms_config ADD COLUMN engine_type text NOT NULL DEFAULT 'truth_or_dare' CHECK (engine_type IN ('truth_or_dare','roleplay')), ADD COLUMN heat_level integer NOT NULL DEFAULT 1 CHECK (heat_level BETWEEN 1 AND 3), ADD COLUMN has_secret_hints boolean NOT NULL DEFAULT false;

CREATE TABLE public.cards_library (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), room_id uuid NOT NULL REFERENCES public.rooms_config(id) ON DELETE CASCADE, tier text NOT NULL DEFAULT 'normal' CHECK (tier IN ('normal','spicy','black')), prompt text NOT NULL, partner_secret_hint text);
GRANT ALL ON public.cards_library TO service_role;
ALTER TABLE public.cards_library ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.active_rooms (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), couple_id uuid NOT NULL UNIQUE REFERENCES public.couples(id) ON DELETE CASCADE, room_id uuid NOT NULL REFERENCES public.rooms_config(id), room_title text NOT NULL, started_at timestamptz NOT NULL DEFAULT now(), turn_role text NOT NULL DEFAULT 'wife' CHECK (turn_role IN ('husband','wife')), heat_level integer NOT NULL DEFAULT 1, current_card_id uuid, current_card_text text NOT NULL, current_secret_hint text, has_secret_hints boolean NOT NULL DEFAULT false, timer_unlock_at timestamptz NOT NULL DEFAULT now() + interval '60 seconds', notice text, updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.active_rooms TO service_role;
ALTER TABLE public.active_rooms ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.transactions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, couple_id uuid, kind text NOT NULL, currency text NOT NULL CHECK (currency IN ('key','coin')), amount integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.transactions TO service_role;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.daily_answers (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), couple_id uuid NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE, user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE, day date NOT NULL, answer text NOT NULL, UNIQUE (couple_id, user_id, day));
GRANT ALL ON public.daily_answers TO service_role;
ALTER TABLE public.daily_answers ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.lailatna_draw(p_room uuid, p_tiers text[], p_exclude uuid) RETURNS public.cards_library LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE c public.cards_library; BEGIN
SELECT * INTO c FROM public.cards_library WHERE room_id=p_room AND tier=ANY(p_tiers) AND id IS DISTINCT FROM p_exclude ORDER BY random() LIMIT 1;
IF c.id IS NULL THEN SELECT * INTO c FROM public.cards_library WHERE room_id=p_room AND id IS DISTINCT FROM p_exclude ORDER BY random() LIMIT 1; END IF;
IF c.id IS NULL THEN SELECT * INTO c FROM public.cards_library WHERE room_id=p_room LIMIT 1; END IF;
RETURN c; END $$;

CREATE OR REPLACE FUNCTION public.lailatna_tier(p_heat integer) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT CASE WHEN p_heat>=3 THEN ARRAY['black'] WHEN p_heat=2 THEN ARRAY['spicy'] ELSE ARRAY['normal'] END $$;

CREATE OR REPLACE FUNCTION public.lailatna_spend_coins(p_user uuid, p_amount integer, p_kind text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE u public.users; d integer; BEGIN
SELECT * INTO u FROM public.users WHERE id=p_user FOR UPDATE;
IF u.daily_coins + u.vault_coins < p_amount THEN RAISE EXCEPTION 'رصيد العملات غير كافٍ'; END IF;
d := LEAST(u.daily_coins, p_amount);
UPDATE public.users SET daily_coins=daily_coins-d, vault_coins=vault_coins-(p_amount-d) WHERE id=p_user;
INSERT INTO public.transactions(user_id,couple_id,kind,currency,amount) VALUES(p_user,u.couple_id,p_kind,'coin',-p_amount);
END $$;

CREATE OR REPLACE FUNCTION public.lailatna_room_open(p_user uuid, p_room uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE u public.users; cp public.couples; r public.rooms_config; c public.cards_library; f integer; a uuid; BEGIN
SELECT * INTO u FROM public.users WHERE id=p_user FOR UPDATE;
SELECT * INTO cp FROM public.couples WHERE id=u.couple_id FOR UPDATE;
IF cp.husband_id IS NULL OR cp.wife_id IS NULL THEN RAISE EXCEPTION 'اربطا حسابيكما أولًا'; END IF;
IF EXISTS (SELECT 1 FROM public.active_rooms WHERE couple_id=cp.id) THEN RAISE EXCEPTION 'لديكما غرفة مفتوحة الآن'; END IF;
SELECT * INTO r FROM public.rooms_config WHERE id=p_room AND published;
IF r.id IS NULL THEN RAISE EXCEPTION 'الغرفة غير متاحة'; END IF;
IF u.free_key + u.permanent_keys < r.key_cost THEN RAISE EXCEPTION 'المفاتيح غير كافية'; END IF;
f := LEAST(u.free_key, r.key_cost);
UPDATE public.users SET free_key=free_key-f, permanent_keys=permanent_keys-(r.key_cost-f) WHERE id=u.id;
IF r.key_cost > 0 THEN INSERT INTO public.transactions(user_id,couple_id,kind,currency,amount) VALUES(u.id,cp.id,'room_open','key',-r.key_cost); END IF;
c := public.lailatna_draw(r.id, public.lailatna_tier(1), NULL);
INSERT INTO public.active_rooms(couple_id,room_id,room_title,turn_role,heat_level,current_card_id,current_card_text,current_secret_hint,has_secret_hints) VALUES(cp.id,r.id,r.title,u.role,1,c.id,COALESCE(c.prompt,'ابدآ بنظرة طويلة صامتة ♥'),c.partner_secret_hint,r.has_secret_hints OR c.partner_secret_hint IS NOT NULL) RETURNING id INTO a;
RETURN a; END $$;

CREATE OR REPLACE FUNCTION public.lailatna_room_act(p_user uuid, p_action text, p_text text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE u public.users; s public.active_rooms; c public.cards_library; h integer; BEGIN
SELECT * INTO u FROM public.users WHERE id=p_user;
SELECT * INTO s FROM public.active_rooms WHERE couple_id=u.couple_id FOR UPDATE;
IF s.id IS NULL THEN RAISE EXCEPTION 'لا توجد غرفة مفتوحة'; END IF;
IF p_action='done' THEN
  IF u.role<>s.turn_role THEN RAISE EXCEPTION 'الدور على شريكك'; END IF;
  IF now() < s.timer_unlock_at THEN RAISE EXCEPTION 'انتظر انتهاء المؤقت'; END IF;
  h := LEAST(3, s.heat_level+1);
  c := public.lailatna_draw(s.room_id, public.lailatna_tier(h), s.current_card_id);
  UPDATE public.active_rooms SET turn_role=CASE WHEN turn_role='wife' THEN 'husband' ELSE 'wife' END, heat_level=h, current_card_id=c.id, current_card_text=c.prompt, current_secret_hint=c.partner_secret_hint, timer_unlock_at=now()+interval '60 seconds', notice='تم التنفيذ ✅ دور جديد', updated_at=now() WHERE id=s.id;
ELSIF p_action='swap' THEN
  PERFORM public.lailatna_spend_coins(u.id,1,'spice_swap');
  c := public.lailatna_draw(s.room_id, ARRAY['normal'], s.current_card_id);
  UPDATE public.active_rooms SET current_card_id=c.id, current_card_text=c.prompt, current_secret_hint=c.partner_secret_hint, timer_unlock_at=now()+interval '60 seconds', notice='تم تبديل الكارت 🔄', updated_at=now() WHERE id=s.id;
ELSIF p_action='fire' THEN
  PERFORM public.lailatna_spend_coins(u.id,2,'spice_fire');
  c := public.lailatna_draw(s.room_id, ARRAY['spicy','black'], s.current_card_id);
  UPDATE public.active_rooms SET current_card_id=c.id, current_card_text=c.prompt, current_secret_hint=c.partner_secret_hint, heat_level=GREATEST(heat_level,2), timer_unlock_at=now()+interval '60 seconds', notice='كارت ناري 🔥', updated_at=now() WHERE id=s.id;
ELSIF p_action='time' THEN
  PERFORM public.lailatna_spend_coins(u.id,2,'spice_time');
  UPDATE public.active_rooms SET timer_unlock_at=GREATEST(timer_unlock_at,now())+interval '60 seconds', notice='تمت مضاعفة الوقت ⏳', updated_at=now() WHERE id=s.id;
ELSIF p_action='command' THEN
  IF p_text IS NULL OR length(trim(p_text))=0 THEN RAISE EXCEPTION 'اكتب الأمر أولًا'; END IF;
  PERFORM public.lailatna_spend_coins(u.id,3,'spice_command');
  UPDATE public.active_rooms SET current_card_id=NULL, current_card_text='👑 '||left(trim(p_text),200), current_secret_hint=NULL, turn_role=CASE WHEN u.role='wife' THEN 'husband' ELSE 'wife' END, timer_unlock_at=now()+interval '60 seconds', notice='أمر حر 👑 من شريكك', updated_at=now() WHERE id=s.id;
ELSIF p_action='calm' THEN
  c := public.lailatna_draw(s.room_id, ARRAY['normal'], s.current_card_id);
  UPDATE public.active_rooms SET current_card_id=c.id, current_card_text=c.prompt, current_secret_hint=c.partner_secret_hint, heat_level=1, timer_unlock_at=now()+interval '30 seconds', notice='🛡️ تهدئة: خففنا الإيقاع، خذا نفسًا معًا', updated_at=now() WHERE id=s.id;
ELSE RAISE EXCEPTION 'إجراء غير معروف'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.lailatna_room_end(p_user uuid, p_force boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE u public.users; s public.active_rooms; ok boolean; BEGIN
SELECT * INTO u FROM public.users WHERE id=p_user;
SELECT * INTO s FROM public.active_rooms WHERE couple_id=u.couple_id FOR UPDATE;
IF s.id IS NULL THEN RETURN false; END IF;
ok := p_force OR now()-s.started_at >= interval '15 minutes';
IF ok THEN
  UPDATE public.couples SET streak=streak+1 WHERE id=s.couple_id;
  UPDATE public.users SET vault_coins=vault_coins+1 WHERE couple_id=s.couple_id;
  INSERT INTO public.transactions(user_id,couple_id,kind,currency,amount) SELECT id,s.couple_id,'session_bonus','coin',1 FROM public.users WHERE couple_id=s.couple_id;
END IF;
DELETE FROM public.active_rooms WHERE id=s.id;
RETURN ok; END $$;

REVOKE ALL ON FUNCTION public.lailatna_draw(uuid,text[],uuid), public.lailatna_spend_coins(uuid,integer,text), public.lailatna_room_open(uuid,uuid), public.lailatna_room_act(uuid,text,text), public.lailatna_room_end(uuid,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lailatna_draw(uuid,text[],uuid), public.lailatna_spend_coins(uuid,integer,text), public.lailatna_room_open(uuid,uuid), public.lailatna_room_act(uuid,text,text), public.lailatna_room_end(uuid,boolean) TO service_role;

-- Data-free doorbell: both phones refetch through the verified server function.
CREATE OR REPLACE FUNCTION public.lailatna_room_ring() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
PERFORM realtime.send('{}'::jsonb, 'room', 'room-'||COALESCE(NEW.couple_id,OLD.couple_id)::text, false);
RETURN NULL; END $$;
CREATE TRIGGER active_rooms_ring AFTER INSERT OR UPDATE OR DELETE ON public.active_rooms FOR EACH ROW EXECUTE FUNCTION public.lailatna_room_ring();
CREATE TRIGGER daily_answers_ring AFTER INSERT ON public.daily_answers FOR EACH ROW EXECUTE FUNCTION public.lailatna_room_ring();

INSERT INTO public.app_settings(key,value,is_public) VALUES
('economy','{"daily_coins":3,"free_key_per_day":1,"session_bonus_coins":1,"session_min_minutes":15,"timer_seconds":60}',true),
('stars_packs','[{"name":"باقة البداية","stars":50,"keys":3},{"name":"باقة العشاق","stars":120,"keys":8},{"name":"باقة الليالي","stars":250,"keys":20}]',true)
ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, is_public=true;

WITH r AS (INSERT INTO public.rooms_config(title,description,key_cost,published,engine_type,heat_level,has_secret_hints) VALUES
('تحدي أو حقيقة 🔥','أسئلة جريئة وتحديات مرحة بالتناوب',1,true,'truth_or_dare',1,false),
('غرفة فندق الغرباء 🎭','لقاء أول بين غريبين في بهو فندق، ولكل منكما سر',2,true,'roleplay',2,true),
('غرفة الجرأة والسيطرة ⛓️','من يقود الليلة؟ أوامر واضحة وحدود محترمة',3,true,'roleplay',3,false)
RETURNING id,title)
INSERT INTO public.cards_library(room_id,tier,prompt,partner_secret_hint)
SELECT r.id,v.tier,v.prompt,v.hint FROM r JOIN (VALUES
('تحدي أو حقيقة 🔥','normal','حقيقة: ما أول شيء لفت انتباهك فيّ؟',NULL),
('تحدي أو حقيقة 🔥','normal','تحدٍّ: دلّك كتفي شريكك دقيقة كاملة دون كلام',NULL),
('تحدي أو حقيقة 🔥','spicy','حقيقة: ما الحلم الذي لم تخبرني به بعد؟',NULL),
('تحدي أو حقيقة 🔥','spicy','تحدٍّ: قبّل شريكك في مكان يختاره هو',NULL),
('تحدي أو حقيقة 🔥','black','تحدٍّ: اهمس بثلاث رغبات لليلة في أذن شريكك',NULL),
('تحدي أو حقيقة 🔥','black','حقيقة: صف بالتفصيل أجمل ليلة قضيناها معًا',NULL),
('غرفة فندق الغرباء 🎭','normal','عرّف نفسك لشريكك باسم مستعار وقصة وصول للفندق','يتظاهر بأنه رجل أعمال مستعجل؛ حاولي إبطاءه'),
('غرفة فندق الغرباء 🎭','normal','اطلب من الغريب مشاركتك طاولة القهوة','سيرفض أولًا؛ ابتسم وأصرّ بلطف'),
('غرفة فندق الغرباء 🎭','spicy','امدح شيئًا محددًا في مظهر الغريب واقترب خطوة','يحب أن يُلمس معصمه أثناء المديح'),
('غرفة فندق الغرباء 🎭','spicy','ادعُ الغريب إلى رقصة بطيئة في البهو','دعه يقود في البداية ثم تولَّ القيادة'),
('غرفة فندق الغرباء 🎭','black','سلّم الغريب مفتاح غرفتك دون أن تقول كلمة','تنتظر أن تُمسك يدها قبل أن تأخذ المفتاح'),
('غرفة فندق الغرباء 🎭','black','اكشف سر شخصيتك المستعارة همسًا','السر الأجمل: أنه جاء من أجلك وحدك'),
('غرفة الجرأة والسيطرة ⛓️','normal','القائد يختار موسيقى الليلة ويحدد مكان الجلوس',NULL),
('غرفة الجرأة والسيطرة ⛓️','normal','أغمض عينيك واتبع صوت شريكك فقط لدقيقة',NULL),
('غرفة الجرأة والسيطرة ⛓️','spicy','القائد يقرر أين تبدأ القبلة وأين تنتهي',NULL),
('غرفة الجرأة والسيطرة ⛓️','spicy','ممنوع لمس شريكك بيديك حتى نهاية المؤقت',NULL),
('غرفة الجرأة والسيطرة ⛓️','black','أعطِ شريكك ثلاثة أوامر، وعليه التنفيذ ببطء',NULL),
('غرفة الجرأة والسيطرة ⛓️','black','تبادلا القيادة فجأة: من كان يأمر صار ينفّذ',NULL)
) AS v(title,tier,prompt,hint) ON v.title=r.title;