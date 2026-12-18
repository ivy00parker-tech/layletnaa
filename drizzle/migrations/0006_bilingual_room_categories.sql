ALTER TABLE public.rooms_config ADD COLUMN title_en text, ADD COLUMN description_en text, ADD COLUMN category text NOT NULL DEFAULT 'truth_dare', ADD COLUMN level integer NOT NULL DEFAULT 1;
ALTER TABLE public.cards_library ADD COLUMN card_text_en text, ADD COLUMN partner_secret_hint_en text;
UPDATE public.rooms_config SET category='truth_dare', level=1, title_en='Truth or Dare 🔥', description_en='Bold questions and playful dares, taking turns' WHERE title='تحدي أو حقيقة 🔥';
UPDATE public.rooms_config SET category='roleplay', level=2, title_en='Strangers Hotel 🎭', description_en='A first meeting between two strangers in a hotel lobby' WHERE title='غرفة فندق الغرباء 🎭';
UPDATE public.rooms_config SET category='dominance', level=3, title_en='Boldness & Control ⛓️', description_en='Who leads tonight? Clear commands, respected limits' WHERE title='غرفة الجرأة والسيطرة ⛓️';
ALTER TABLE public.rooms_config ADD CONSTRAINT rooms_config_category_check CHECK (category IN ('truth_dare','roleplay','dominance'));
ALTER TABLE public.rooms_config ADD CONSTRAINT rooms_config_level_check CHECK (level BETWEEN 1 AND 3);
WITH r AS (INSERT INTO public.rooms_config(title,title_en,description,description_en,key_cost,published,engine_type,heat_level,has_secret_hints,icon,category,level) VALUES
('حقيقة أو تحدٍّ: إثارة','Truth or Dare: Tease','تحديات أدفأ وأسئلة أقرب','Warmer dares and closer questions',1,true,'truth_or_dare',2,false,'🔥','truth_dare',2),
('حقيقة أو تحدٍّ: جرأة قصوى','Truth or Dare: Extreme','بلا تردد.. لليالي الجريئة','No hesitation, for bold nights',2,true,'truth_or_dare',3,false,'🌶️','truth_dare',3),
('موعد أول','First Date','تمثيل لقاء أول خجول','Act out a shy first date',0,true,'roleplay',1,true,'🎭','roleplay',1),
('ليلة الأسرار','Night of Secrets','أدوار جريئة وأسرار مخفية','Daring roles and hidden secrets',3,true,'roleplay',3,true,'🕯️','roleplay',3),
('القائد اللطيف','Gentle Lead','أوامر خفيفة لبداية هادئة','Light commands for a soft start',1,true,'roleplay',1,false,'⛓️','dominance',1),
('من يقود؟','Who Leads?','تبادل السيطرة بالتناوب','Take turns holding control',2,true,'roleplay',2,false,'👑','dominance',2)
RETURNING id,title)
INSERT INTO public.cards_library(room_id,tier,prompt,card_text_en)
SELECT r.id,v.tier,v.p,v.e FROM r JOIN (VALUES
('حقيقة أو تحدٍّ: إثارة','normal','حقيقة: ما أكثر ما يثيرك في صوتي؟','Truth: What excites you most about my voice?'),
('حقيقة أو تحدٍّ: إثارة','spicy','تحدٍّ: قبّل رقبة شريكك ببطء ١٠ ثوانٍ','Dare: Slowly kiss your partner''s neck for 10 seconds'),
('حقيقة أو تحدٍّ: إثارة','spicy','حقيقة: ما أجمل لمسة تلقيتها مني؟','Truth: What is the best touch you got from me?'),
('حقيقة أو تحدٍّ: جرأة قصوى','spicy','تحدٍّ: اختر مكانًا ليقبّلك فيه شريكك','Dare: Choose where your partner kisses you'),
('حقيقة أو تحدٍّ: جرأة قصوى','black','حقيقة: اعترف برغبة لم تقلها من قبل','Truth: Confess a desire you never said before'),
('حقيقة أو تحدٍّ: جرأة قصوى','black','تحدٍّ: أغمض عيني شريكك وفاجئه','Dare: Blindfold your partner and surprise them'),
('موعد أول','normal','عرّف نفسك كأنكما تلتقيان لأول مرة','Introduce yourself as if you just met'),
('موعد أول','normal','امدح شيئًا لاحظته في الغريب','Compliment something you noticed about the stranger'),
('موعد أول','spicy','اطلب رقم الغريب بأجمل طريقة','Ask for the stranger''s number in the sweetest way'),
('ليلة الأسرار','spicy','همس بسرّك الأول لشريكك','Whisper your first secret to your partner'),
('ليلة الأسرار','black','نفّذ رغبة شريكك السرية دقيقة واحدة','Fulfil your partner''s secret wish for one minute'),
('ليلة الأسرار','black','اكشف دورك الحقيقي ببطء','Slowly reveal your true role'),
('القائد اللطيف','normal','اطلب من شريكك عناقًا طويلًا','Ask your partner for a long hug'),
('القائد اللطيف','normal','وجّه شريكك ليدلّك كتفيك','Guide your partner to massage your shoulders'),
('القائد اللطيف','spicy','اختر أين يجلس شريكك ولا يتحرك','Choose where your partner sits, no moving'),
('من يقود؟','spicy','أعطِ ثلاثة أوامر قصيرة لشريكك','Give your partner three short commands'),
('من يقود؟','spicy','الآن تبادلا: شريكك يأمر','Now switch: your partner commands'),
('من يقود؟','black','قُد الليلة دقيقتين كاملتين','Lead the night for two full minutes')
) AS v(t,tier,p,e) ON v.t=r.title;