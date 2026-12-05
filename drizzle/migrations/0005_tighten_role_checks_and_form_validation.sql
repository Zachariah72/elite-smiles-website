DROP POLICY IF EXISTS "Admins can do anything with members" ON public.members;
CREATE POLICY "Admins can do anything with members" ON public.members FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE roles && ARRAY['public'::name, 'anon'::name]
      AND position('has_role(' in COALESCE(qual, '') || ' ' || COALESCE(with_check, '')) > 0
  ) THEN
    RAISE EXCEPTION 'A public policy still calls has_role; restrict that policy to authenticated before revoking public execution';
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.submit_engagement(_kind text, _name text, _email text, _payload jsonb, _content_id uuid DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE result uuid; item public.platform_content;
BEGIN
  IF _kind NOT IN ('volunteer','membership','partnership','skills','support','in_kind','contact','story','application','event') THEN RAISE EXCEPTION 'Invalid submission type'; END IF;
  IF length(trim(_name)) < 2 OR length(_name) > 200 OR lower(trim(_email)) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' OR length(_email) > 254 OR octet_length(_payload::text) > 50000 THEN RAISE EXCEPTION 'Please check your name, email and message'; END IF;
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
  IF NEW.payload ? 'document_path' AND (NEW.payload->>'document_path') !~ '^submissions/[0-9a-f-]{36}/[0-9a-f-]{36}[.](pdf|doc|docx|jpg|jpeg|png|webp)$' THEN RAISE EXCEPTION 'Invalid document reference'; END IF;
  RETURN NEW;
END $$;
DO $$
BEGIN
  IF 'person@example.org' !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' THEN RAISE EXCEPTION 'Valid email check failed'; END IF;
  IF 'personexample.org' ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' THEN RAISE EXCEPTION 'Invalid email check failed'; END IF;
  IF 'submissions/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002.pdf' !~ '^submissions/[0-9a-f-]{36}/[0-9a-f-]{36}[.](pdf|doc|docx|jpg|jpeg|png|webp)$' THEN RAISE EXCEPTION 'Valid private document path check failed'; END IF;
END $$;