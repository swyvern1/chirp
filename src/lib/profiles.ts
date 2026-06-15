import { supabase } from "@/integrations/supabase/client";

export type MiniProfile = { id: string; username: string; display_name: string; avatar_url: string | null };

export async function fetchProfilesByIds(ids: string[]): Promise<Map<string, MiniProfile>> {
  const unique = Array.from(new Set(ids));
  if (unique.length === 0) return new Map();
  const { data } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url")
    .in("id", unique);
  const map = new Map<string, MiniProfile>();
  (data ?? []).forEach((p) => map.set(p.id, p));
  return map;
}
