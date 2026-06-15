import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNowStrict } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { fetchProfilesByIds, type MiniProfile } from "@/lib/profiles";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type Comment = {
  id: string;
  content: string;
  created_at: string;
  user_id: string;
  profile: MiniProfile | null;
};

export function Comments({ postId }: { postId: string }) {
  const { user, profile } = useAuth();
  const qc = useQueryClient();
  const [text, setText] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["comments", postId],
    queryFn: async (): Promise<Comment[]> => {
      const { data, error } = await supabase
        .from("comments")
        .select("id, content, created_at, user_id")
        .eq("post_id", postId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      const profMap = await fetchProfilesByIds((data ?? []).map((c) => c.user_id));
      return (data ?? []).map((c) => ({ ...c, profile: profMap.get(c.user_id) ?? null }));
    },
  });

  const submit = async () => {
    const content = text.trim();
    if (!content || !user) return;
    if (content.length > 280) return toast.error("Comment too long");
    const { error } = await supabase.from("comments").insert({ post_id: postId, user_id: user.id, content });
    if (error) return toast.error(error.message);
    setText("");
    qc.invalidateQueries({ queryKey: ["comments", postId] });
    qc.invalidateQueries({ queryKey: ["feed"] });
  };

  return (
    <div className="mt-3 pt-3 border-t space-y-3">
      <div className="flex gap-2">
        <Avatar className="h-8 w-8">
          <AvatarImage src={profile?.avatar_url ?? undefined} />
          <AvatarFallback>{profile?.display_name?.[0]?.toUpperCase() ?? "U"}</AvatarFallback>
        </Avatar>
        <div className="flex-1 flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Post your reply"
            className="flex-1 bg-muted rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            maxLength={280}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
          />
          <Button size="sm" onClick={submit} disabled={!text.trim()} className="rounded-full">Reply</Button>
        </div>
      </div>
      {isLoading ? (
        <p className="text-xs text-muted-foreground px-2">Loading…</p>
      ) : (
        <ul className="space-y-3">
          {(data ?? []).map((c) => (
            <li key={c.id} className="flex gap-2">
              <Avatar className="h-8 w-8">
                <AvatarImage src={c.profile?.avatar_url ?? undefined} />
                <AvatarFallback>{c.profile?.display_name?.[0]?.toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <div className="flex items-baseline gap-2 text-xs">
                  <span className="font-semibold">{c.profile?.display_name}</span>
                  <span className="text-muted-foreground">@{c.profile?.username}</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">{formatDistanceToNowStrict(new Date(c.created_at))}</span>
                </div>
                <p className="text-sm">{c.content}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
