import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { FollowButton } from "@/components/profile/follow-button";

export function WhoToFollow() {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["who-to-follow", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data: following } = await supabase.from("follows").select("following_id").eq("follower_id", user.id);
      const exclude = new Set([user.id, ...(following ?? []).map((f) => f.following_id)]);
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .limit(10);
      return (profiles ?? []).filter((p) => !exclude.has(p.id)).slice(0, 4);
    },
    enabled: !!user,
  });

  if (!data || data.length === 0) return null;

  return (
    <div className="rounded-xl border bg-card p-4">
      <h3 className="font-bold text-base mb-3">Who to follow</h3>
      <ul className="space-y-3">
        {data.map((p) => (
          <li key={p.id} className="flex items-center gap-3">
            <Link to="/profile/$username" params={{ username: p.username }}>
              <Avatar className="h-10 w-10">
                <AvatarImage src={p.avatar_url ?? undefined} />
                <AvatarFallback>{p.display_name[0]?.toUpperCase()}</AvatarFallback>
              </Avatar>
            </Link>
            <div className="flex-1 min-w-0">
              <Link to="/profile/$username" params={{ username: p.username }} className="block">
                <p className="text-sm font-semibold truncate hover:underline">{p.display_name}</p>
                <p className="text-xs text-muted-foreground truncate">@{p.username}</p>
              </Link>
            </div>
            <FollowButton targetId={p.id} size="sm" />
          </li>
        ))}
      </ul>
    </div>
  );
}
