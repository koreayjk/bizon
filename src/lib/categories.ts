import type { SupabaseClient } from "@supabase/supabase-js";

export type CategoryGroup = { id: string; name: string; children: { id: string; name: string }[] };

/** Two-level industry list (major -> minor), names in the viewer's language. */
export async function getCategoryGroups(supabase: SupabaseClient, locale: string): Promise<CategoryGroup[]> {
  const { data } = await supabase
    .from("categories")
    .select("id, parent_id, name_en, name_ko, sort_order")
    .eq("is_active", true)
    .order("sort_order");
  const rows = data ?? [];
  const label = (c: { name_en: string; name_ko: string }) => (locale === "ko" ? c.name_ko : c.name_en);
  return rows
    .filter((c) => c.parent_id === null)
    .map((p) => ({
      id: p.id as string,
      name: label(p),
      children: rows.filter((c) => c.parent_id === p.id).map((c) => ({ id: c.id as string, name: label(c) })),
    }))
    .filter((g) => g.children.length > 0);
}
