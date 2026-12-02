CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_select_own ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY profiles_insert_own ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
INSERT INTO public.profiles (user_id, display_name, avatar_url)
SELECT u.id,
       COALESCE(NULLIF(trim(u.raw_user_meta_data->>'display_name'), ''), NULLIF(trim(u.raw_user_meta_data->>'full_name'), ''), NULLIF(trim(u.raw_user_meta_data->>'name'), ''), ''),
       CASE
         WHEN COALESCE(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture', '') ~ '^https://' THEN COALESCE(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture')
         ELSE NULL
       END
FROM auth.users AS u
ON CONFLICT (user_id) DO NOTHING;
CREATE OR REPLACE FUNCTION public.touch_profile_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
CREATE TRIGGER profiles_touch_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_profile_updated_at();
CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE avatar text;
BEGIN
  avatar := COALESCE(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture');
  INSERT INTO public.profiles (user_id, display_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'display_name'), ''), NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''), ''),
    CASE WHEN avatar ~ '^https://' THEN avatar ELSE NULL END
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.handle_new_user_profile() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_created_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_profile();
ALTER TABLE public.members ADD COLUMN approval_status text NOT NULL DEFAULT 'pending';
UPDATE public.members SET approval_status = 'approved';
ALTER TABLE public.members ADD CONSTRAINT members_approval_status_check CHECK (approval_status IN ('pending', 'approved', 'rejected'));
CREATE INDEX members_approval_status_created_idx ON public.members (approval_status, created_at DESC);
CREATE SEQUENCE public.members_member_number_seq MINVALUE 1 START WITH 1;
SELECT setval('public.members_member_number_seq', COALESCE(MAX((substring(member_no FROM 7 FOR 4))::bigint), 0) + 1, false)
FROM public.members
WHERE member_no ~ '^MBWUF-[0-9]{4}-[0-9]{2}$';
CREATE OR REPLACE FUNCTION public.generate_member_number()
RETURNS text
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$ SELECT 'MBWUF-' || lpad(nextval('public.members_member_number_seq')::text, 4, '0') || '-' || to_char(current_date, 'YY') $$;
REVOKE ALL ON FUNCTION public.generate_member_number() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_member_number() TO service_role;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF _user_id IS NULL OR auth.uid() IS NULL OR _user_id <> auth.uid() THEN
    RETURN false;
  END IF;
  RETURN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = _role);
END $$;
CREATE OR REPLACE FUNCTION public.prepare_member_registration()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
    NEW.user_id := auth.uid();
    NEW.email := COALESCE(NULLIF(auth.jwt()->>'email', ''), NEW.email);
    NEW.member_no := public.generate_member_number();
    NEW.approval_status := 'pending';
    NEW.date_joined := CURRENT_DATE;
  ELSIF NEW.approval_status IS DISTINCT FROM OLD.approval_status THEN
    IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
      RAISE EXCEPTION 'Only administrators can change membership approval status';
    END IF;
    IF NEW.approval_status = 'approved' AND OLD.approval_status <> 'approved' THEN
      NEW.date_joined := CURRENT_DATE;
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.prepare_member_registration() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER member_registration_control BEFORE INSERT OR UPDATE ON public.members FOR EACH ROW EXECUTE FUNCTION public.prepare_member_registration();
CREATE OR REPLACE FUNCTION public.verify_member(_member_no text)
RETURNS TABLE(full_name text, member_no text, membership_type text, date_joined date)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT NULL::text, m.member_no, NULL::text, NULL::date
  FROM public.members AS m
  WHERE m.member_no = _member_no AND m.approval_status = 'approved'
  LIMIT 1
$$;
CREATE OR REPLACE FUNCTION public.submit_engagement(_kind text, _name text, _email text, _payload jsonb, _content_id uuid DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE result uuid; item public.platform_content;
BEGIN
  IF _kind NOT IN ('volunteer','membership','partnership','skills','support','in_kind','contact','story','application','event') THEN RAISE EXCEPTION 'Invalid submission type'; END IF;
  IF length(trim(_name)) < 2 OR length(_name) > 200 OR _email !~ '^[^[:space:]@]+@[^[:space:]@]+\\.[^[:space:]@]+$' OR length(_email) > 254 OR octet_length(_payload::text) > 50000 THEN RAISE EXCEPTION 'Please check your name, email and message'; END IF;
  IF coalesce((_payload->>'consent')::boolean, false) = false THEN RAISE EXCEPTION 'Consent is required'; END IF;
  IF _kind IN ('application','event') THEN
    SELECT * INTO item FROM public.platform_content WHERE id = _content_id AND status IN ('published','scheduled') AND published_at <= now();
    IF item.id IS NULL OR (item.deadline IS NOT NULL AND item.deadline <= now()) OR (_kind = 'application' AND item.kind <> 'opportunity') OR (_kind = 'event' AND item.kind <> 'event') THEN RAISE EXCEPTION 'This call is no longer accepting submissions'; END IF;
  END IF;
  INSERT INTO public.engagement_submissions(kind, full_name, email, payload, content_id)
  VALUES (_kind, trim(_name), lower(trim(_email)), _payload, _content_id)
  RETURNING id INTO result;
  RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.validate_engagement_submission()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.payload ? 'document_path' AND (NEW.payload->>'document_path') !~ '^submissions/[0-9a-f-]{36}/[0-9a-f-]{36}\\.(pdf|doc|docx|jpg|jpeg|png|webp)$' THEN RAISE EXCEPTION 'Invalid document reference'; END IF;
  RETURN NEW;
END $$;
DROP POLICY IF EXISTS "Anyone can view member photos" ON storage.objects;
CREATE POLICY "Members read own photos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'member-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Admins read member photos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'member-photos' AND public.has_role(auth.uid(), 'admin'::public.app_role));