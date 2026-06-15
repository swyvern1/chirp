import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function FollowButton({ targetId, size = "default" }: { targetId: string; size?: "default" | "sm" }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: following } = useQuery({
    queryKey: ["is-following", user?.id, targetId],
    queryFn: async () => {
      if (!user) return false;
      const { data } = await supabase
        .from("follows")
        .select("follower_id")
        .eq("follower_id", user.id)
        .eq("following_id", targetId)
        .maybeSingle();
      return !!data;
    },
    enabled: !!user && user.id !== targetId,
  });

  if (!user || user.id === targetId) return null;

  const toggle = async () => {
    const op = following
      ? supabase.from("follows").delete().eq("follower_id", user.id).eq("following_id", targetId)
      : supabase.from("follows").insert({ follower_id: user.id, following_id: targetId });
    const { error } = await op;
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["is-following"] });
    qc.invalidateQueries({ queryKey: ["who-to-follow"] });
    qc.invalidateQueries({ queryKey: ["profile-stats"] });
    qc.invalidateQueries({ queryKey: ["feed"] });
  };

  return (
    <Button
      variant={following ? "outline" : "default"}
      size={size}
      onClick={toggle}
      className="rounded-full font-semibold"
    >
      {following ? "Following" : "Follow"}
    </Button>
  );
}
