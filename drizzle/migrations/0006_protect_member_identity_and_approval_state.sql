CREATE OR REPLACE FUNCTION public.prepare_member_registration()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE actor_is_admin boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
    NEW.user_id := auth.uid();
    NEW.email := COALESCE(NULLIF(auth.jwt()->>'email', ''), NEW.email);
    NEW.member_no := public.generate_member_number();
    NEW.approval_status := 'pending';
    NEW.date_joined := CURRENT_DATE;
    RETURN NEW;
  END IF;

  actor_is_admin := auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::public.app_role);
  IF NOT actor_is_admin AND (
    NEW.user_id IS DISTINCT FROM OLD.user_id OR
    NEW.member_no IS DISTINCT FROM OLD.member_no OR
    NEW.full_name IS DISTINCT FROM OLD.full_name OR
    NEW.id_number IS DISTINCT FROM OLD.id_number OR
    NEW.email IS DISTINCT FROM OLD.email OR
    NEW.membership_type IS DISTINCT FROM OLD.membership_type OR
    NEW.date_joined IS DISTINCT FROM OLD.date_joined OR
    NEW.approval_status IS DISTINCT FROM OLD.approval_status
  ) THEN
    RAISE EXCEPTION 'Only administrators can change verified membership details';
  END IF;

  IF actor_is_admin AND NEW.approval_status = 'approved' AND OLD.approval_status <> 'approved' THEN
    NEW.date_joined := CURRENT_DATE;
  END IF;
  RETURN NEW;
END $$;