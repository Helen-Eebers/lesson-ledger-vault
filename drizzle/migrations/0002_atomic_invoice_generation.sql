CREATE UNIQUE INDEX invoices_user_number_unique ON public.invoices(user_id, number);
CREATE OR REPLACE FUNCTION public.generate_invoice(p_student_id uuid, p_payment_link text, p_due_on date)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE v_user uuid := auth.uid(); v_id uuid; v_ids uuid[]; v_total numeric; v_number integer;
BEGIN
 IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in to create an invoice'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.students WHERE id = p_student_id AND user_id = v_user) THEN RAISE EXCEPTION 'Student not found'; END IF;
 IF p_payment_link IS NOT NULL AND p_payment_link <> '' AND p_payment_link !~ '^https://(buy\.stripe\.com|checkout\.stripe\.com)/' THEN RAISE EXCEPTION 'Use a Stripe payment link'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
 SELECT array_agg(id), sum(amount) INTO v_ids, v_total FROM (SELECT id, amount FROM public.lessons WHERE user_id = v_user AND student_id = p_student_id AND invoice_id IS NULL AND status IN ('completed', 'no_show') FOR UPDATE) AS pending;
 IF v_ids IS NULL THEN RAISE EXCEPTION 'No unbilled lessons for this student'; END IF;
 SELECT coalesce(max(substring(number from '[0-9]+')::integer), 0) + 1 INTO v_number FROM public.invoices WHERE user_id = v_user;
 INSERT INTO public.invoices(user_id, student_id, number, total, due_on, payment_link) VALUES(v_user, p_student_id, 'INV-' || lpad(v_number::text, 4, '0'), v_total, p_due_on, nullif(p_payment_link, '')) RETURNING id INTO v_id;
 UPDATE public.lessons SET invoice_id = v_id WHERE id = ANY(v_ids) AND user_id = v_user;
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.generate_invoice(uuid, text, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.generate_invoice(uuid, text, date) TO authenticated;
ALTER TABLE public.students ADD CONSTRAINT students_owner_id_unique UNIQUE(user_id, id);
ALTER TABLE public.invoices ADD CONSTRAINT invoices_owned_student_fk FOREIGN KEY(user_id, student_id) REFERENCES public.students(user_id, id);
ALTER TABLE public.lessons ADD CONSTRAINT lessons_owned_student_fk FOREIGN KEY(user_id, student_id) REFERENCES public.students(user_id, id);
ALTER TABLE public.invoices ADD CONSTRAINT invoices_owner_id_unique UNIQUE(user_id, id);
ALTER TABLE public.lessons ADD CONSTRAINT lessons_owned_invoice_fk FOREIGN KEY(user_id, invoice_id) REFERENCES public.invoices(user_id, id);