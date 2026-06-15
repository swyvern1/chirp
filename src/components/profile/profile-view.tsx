import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { PostCard, type PostWithMeta } from "@/components/feed/post-card";
import { FollowButton } from "./follow-button";
import { fetchProfilesByIds } from "@/lib/profiles";
import { EditProfileDialog } from "./edit-profile-dialog";
import { CalendarDays } from "lucide-react";
import { format } from "date-fns";

export function ProfileView({ username }: { username: string }) {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile", username],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, display_name, bio, avatar_url, created_at")
        .eq("username", username)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: stats } = useQuery({
    queryKey: ["profile-stats", profile?.id],
    queryFn: async () => {
      if (!profile) return { followers: 0, following: 0 };
      const [{ count: followers }, { count: following }] = await Promise.all([
        supabase.from("follows").select("*", { count: "exact", head: true }).eq("following_id", profile.id),
        supabase.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", profile.id),
      ]);
      return { followers: followers ?? 0, following: following ?? 0 };
    },
    enabled: !!profile,
  });

  const { data: posts } = useQuery({
    queryKey: ["profile-posts", profile?.id],
    queryFn: async () => {
      if (!profile) return [];
      const { data, error } = await supabase
        .from("posts")
        .select("id, content, created_at, user_id")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const ids = (data ?? []).map((p) => p.id);
      if (ids.length === 0) return [];
      const [profMap, { data: likes }, { data: comments }, myLikesRes] = await Promise.all([
        fetchProfilesByIds([profile.id]),
        supabase.from("likes").select("post_id").in("post_id", ids),
        supabase.from("comments").select("post_id").in("post_id", ids),
        user ? supabase.from("likes").select("post_id").in("post_id", ids).eq("user_id", user.id) : Promise.resolve({ data: [] as { post_id: string }[] }),
      ]);
      const lc = new Map<string, number>();
      (likes ?? []).forEach((l) => lc.set(l.post_id, (lc.get(l.post_id) ?? 0) + 1));
      const cc = new Map<string, number>();
      (comments ?? []).forEach((c) => cc.set(c.post_id, (cc.get(c.post_id) ?? 0) + 1));
      const my = new Set((myLikesRes.data ?? []).map((l) => l.post_id));
      return (data ?? []).map((p) => ({
        id: p.id,
        content: p.content,
        created_at: p.created_at,
        user_id: p.user_id,
        profiles: profMap.get(p.user_id) ?? null,
        like_count: lc.get(p.id) ?? 0,
        comment_count: cc.get(p.id) ?? 0,
        liked_by_me: my.has(p.id),
      })) as PostWithMeta[];
    },
    enabled: !!profile,
  });

  if (isLoading) return <div className="p-10 text-center text-muted-foreground">Loading…</div>;
  if (!profile) return <div className="p-10 text-center text-muted-foreground">Profile not found.</div>;

  const isMe = user?.id === profile.id;

  return (
    <div>
      <div className="h-40 bg-gradient-to-br from-primary/30 to-primary/5" />
      <div className="px-6 -mt-12 pb-4 border-b">
        <div className="flex items-end justify-between">
          <Avatar className="h-24 w-24 ring-4 ring-background">
            <AvatarImage src={profile.avatar_url ?? undefined} />
            <AvatarFallback className="text-2xl">{profile.display_name[0]?.toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="mb-2">
            {isMe ? (
              <Button variant="outline" onClick={() => setEditing(true)} className="rounded-full font-semibold">
                Edit profile
              </Button>
            ) : (
              <FollowButton targetId={profile.id} />
            )}
          </div>
        </div>
        <div className="mt-3">
          <h1 className="text-xl font-bold">{profile.display_name}</h1>
          <p className="text-muted-foreground">@{profile.username}</p>
          {profile.bio && <p className="mt-3 text-[15px] whitespace-pre-wrap">{profile.bio}</p>}
          <div className="flex items-center gap-1 text-sm text-muted-foreground mt-3">
            <CalendarDays className="h-4 w-4" /> Joined {format(new Date(profile.created_at), "MMMM yyyy")}
          </div>
          <div className="flex gap-5 mt-3 text-sm">
            <span><strong className="text-foreground">{stats?.following ?? 0}</strong> <span className="text-muted-foreground">Following</span></span>
            <span><strong className="text-foreground">{stats?.followers ?? 0}</strong> <span className="text-muted-foreground">Followers</span></span>
          </div>
        </div>
      </div>

      {(!posts || posts.length === 0) ? (
        <div className="p-10 text-center text-muted-foreground">No posts yet.</div>
      ) : (
        <ul>{posts.map((p) => <PostCard key={p.id} post={p} />)}</ul>
      )}
      <div className="h-16 md:h-0" />

      {isMe && <EditProfileDialog open={editing} onOpenChange={setEditing} profile={profile} />}
    </div>
  );
}
