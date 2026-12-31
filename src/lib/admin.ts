import { notFound } from "next/navigation";
import { getAppContext } from "@/lib/app-context";

/** Is the signed-in user an operator? (profiles.is_admin is never client-writable.) */
export async function getIsAdmin() {
  const { supabase, userId } = await getAppContext();
  const { data } = await supabase.from("profiles").select("is_admin").eq("id", userId).maybeSingle();
  return data?.is_admin === true;
}

/** Admin pages look like they do not exist for everyone else. */
export async function requireAdmin() {
  if (!(await getIsAdmin())) notFound();
  return getAppContext();
}
