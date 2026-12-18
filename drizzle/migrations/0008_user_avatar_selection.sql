ALTER TABLE public.users ADD COLUMN avatar_id text NOT NULL DEFAULT 'free-1';
ALTER TABLE public.users ADD CONSTRAINT users_avatar_id_valid CHECK (avatar_id IN ('free-1','free-2','free-3','free-4','free-5'));
CREATE OR REPLACE FUNCTION public.lailatna_select_avatar(p_user uuid,p_avatar text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF p_avatar NOT IN ('free-1','free-2','free-3','free-4','free-5') THEN RAISE EXCEPTION 'الأفاتار غير متاح'; END IF; UPDATE public.users SET avatar_id=p_avatar WHERE id=p_user; IF NOT FOUND THEN RAISE EXCEPTION 'الحساب غير موجود'; END IF; END $$;
REVOKE ALL ON FUNCTION public.lailatna_select_avatar(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.lailatna_select_avatar(uuid,text) TO service_role;