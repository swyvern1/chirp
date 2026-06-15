import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { fetchProfilesByIds } from "@/lib/profiles";
import { Composer } from "./composer";
import { PostCard, type PostWithMeta } from "./post-card";

export function Feed() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"forYou" | "following">("forYou");

  const { data: posts, isLoading } = useQuery({
    queryKey: ["feed", tab, user?.id],
    queryFn: async () => {
      let followingIds: string[] = [];
      if (tab === "following" && user) {
        const { data: f } = await supabase.from("follows").select("following_id").eq("follower_id", user.id);
        followingIds = (f ?? []).map((r) => r.following_id);
        followingIds.push(user.id);
        if (followingIds.length === 0) return [];
      }

      let q = supabase
        .from("posts")
        .select("id, content, created_at, user_id")
        .order("created_at", { ascending: false })
        .limit(50);
      if (tab === "following") q = q.in("user_id", followingIds);

      const { data: postsData, error } = await q;
      if (error) throw error;
      const ids = (postsData ?? []).map((p) => p.id);
      if (ids.length === 0) return [];

      const [profilesMap, { data: likes }, { data: comments }, myLikesRes] = await Promise.all([
        fetchProfilesByIds((postsData ?? []).map((p) => p.user_id)),
        supabase.from("likes").select("post_id").in("post_id", ids),
        supabase.from("comments").select("post_id").in("post_id", ids),
        user
          ? supabase.from("likes").select("post_id").in("post_id", ids).eq("user_id", user.id)
          : Promise.resolve({ data: [] as { post_id: string }[] }),
      ]);
      const likeCount = new Map<string, number>();
      (likes ?? []).forEach((l) => likeCount.set(l.post_id, (likeCount.get(l.post_id) ?? 0) + 1));
      const commentCount = new Map<string, number>();
      (comments ?? []).forEach((c) => commentCount.set(c.post_id, (commentCount.get(c.post_id) ?? 0) + 1));
      const myLikes = new Set((myLikesRes.data ?? []).map((l) => l.post_id));

      return (postsData ?? []).map((p) => ({
        id: p.id,
        content: p.content,
        created_at: p.created_at,
        user_id: p.user_id,
        profiles: profilesMap.get(p.user_id) ?? null,
        like_count: likeCount.get(p.id) ?? 0,
        comment_count: commentCount.get(p.id) ?? 0,
        liked_by_me: myLikes.has(p.id),
      })) as PostWithMeta[];
    },
    enabled: !!user,
  });

  useEffect(() => {
    const ch = supabase
      .channel("posts-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, () => {
        qc.invalidateQueries({ queryKey: ["feed"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "likes" }, () => {
        qc.invalidateQueries({ queryKey: ["feed"] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [qc]);

  return (
    <div>
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur border-b">
        <h1 className="px-6 pt-5 pb-3 text-xl font-bold">Home</h1>
        <div className="flex">
          {[
            { id: "forYou" as const, label: "For you" },
            { id: "following" as const, label: "Following" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 py-3 text-sm font-medium relative transition-colors hover:bg-muted ${
                tab === t.id ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {t.label}
              {tab === t.id && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-1 w-12 bg-primary rounded-full" />}
            </button>
          ))}
        </div>
      </header>

      <Composer />

      {isLoading ? (
        <div className="p-10 text-center text-muted-foreground">Loading posts…</div>
      ) : !posts || posts.length === 0 ? (
        <div className="p-10 text-center text-muted-foreground">
          {tab === "following" ? "Follow people to see their posts here." : "No posts yet. Be the first to chirp!"}
        </div>
      ) : (
        <ul>
          {posts.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </ul>
      )}
      <div className="h-16 md:h-0" />
    </div>
  );
}
