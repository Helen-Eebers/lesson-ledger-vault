CREATE TABLE public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  year_level text,
  subject text,
  parent_name text,
  parent_email text,
  parent_phone text,
  hourly_rate numeric(10,2) NOT NULL DEFAULT 0,
  default_minutes integer NOT NULL DEFAULT 60,
  notes text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.students TO authenticated;
GRANT ALL ON public.students TO service_role;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own students" ON public.students FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX students_user_idx ON public.students (user_id, name);

CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  number text NOT NULL,
  issued_on date NOT NULL DEFAULT current_date,
  due_on date NOT NULL DEFAULT (current_date + 7),
  total numeric(10,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid','paid')),
  payment_link text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoices TO authenticated;
GRANT ALL ON public.invoices TO service_role;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own invoices" ON public.invoices FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX invoices_user_idx ON public.invoices (user_id, created_at desc);
CREATE INDEX invoices_student_idx ON public.invoices (student_id);

CREATE TABLE public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  lesson_date timestamptz NOT NULL DEFAULT now(),
  duration_minutes integer NOT NULL DEFAULT 60,
  status text NOT NULL CHECK (status IN ('completed','no_show','cancelled')),
  rate numeric(10,2) NOT NULL DEFAULT 0,
  amount numeric(10,2) NOT NULL DEFAULT 0,
  invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lessons TO authenticated;
GRANT ALL ON public.lessons TO service_role;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own lessons" ON public.lessons FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX lessons_user_idx ON public.lessons (user_id, lesson_date desc);
CREATE INDEX lessons_student_idx ON public.lessons (student_id);
CREATE INDEX lessons_invoice_idx ON public.lessons (invoice_id);

CREATE TABLE public.resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL,
  url text NOT NULL,
  tags text[] NOT NULL DEFAULT '{}',
  last_opened_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.resources TO authenticated;
GRANT ALL ON public.resources TO service_role;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own resources" ON public.resources FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX resources_user_idx ON public.resources (user_id, created_at desc);

CREATE TABLE public.tutor_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  business_name text,
  abn text,
  default_payment_link text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tutor_settings TO authenticated;
GRANT ALL ON public.tutor_settings TO service_role;
ALTER TABLE public.tutor_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own settings" ON public.tutor_settings FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));