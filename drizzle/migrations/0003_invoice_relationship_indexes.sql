CREATE INDEX invoices_owned_student_idx ON public.invoices(user_id, student_id);
CREATE INDEX lessons_owned_student_idx ON public.lessons(user_id, student_id);
CREATE INDEX lessons_owned_invoice_idx ON public.lessons(user_id, invoice_id);