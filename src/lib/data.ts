import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Tables = Database["public"]["Tables"];
export type Student = Tables["students"]["Row"];
export type Lesson = Tables["lessons"]["Row"];
export type Invoice = Tables["invoices"]["Row"];
export type Resource = Tables["resources"]["Row"];
export type TutorSettings = Tables["tutor_settings"]["Row"];

function must<T>(res: { data: T | null; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(res.error.message);
  return res.data as NonNullable<T>;
}

export const studentsQuery = queryOptions({
  queryKey: ["students"],
  queryFn: async () =>
    must<Student[]>(await supabase.from("students").select("*").order("name")),
});

export const lessonsQuery = queryOptions({
  queryKey: ["lessons"],
  queryFn: async () =>
    must<Lesson[]>(
      await supabase.from("lessons").select("*").order("lesson_date", { ascending: false }).limit(500),
    ),
});

export const invoicesQuery = queryOptions({
  queryKey: ["invoices"],
  queryFn: async () =>
    must<Invoice[]>(await supabase.from("invoices").select("*").order("created_at", { ascending: false })),
});

export const resourcesQuery = queryOptions({
  queryKey: ["resources"],
  queryFn: async () =>
    must<Resource[]>(
      await supabase
        .from("resources")
        .select("*")
        .order("last_opened_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false }),
    ),
});

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: async () => {
    const res = await supabase.from("tutor_settings").select("*").maybeSingle();
    if (res.error) throw new Error(res.error.message);
    return res.data;
  },
});

export { must };
