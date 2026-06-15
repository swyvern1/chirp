import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Heart, MessageCircle, Share2, Trash2 } from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { Comments } from "./comments";

export type PostWithMeta = {
  id: string;
  content: string;
  created_at: string;
  user_id: string;
  profiles: { username: string; display_name: string; avatar_url: string | null } | null;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
};

function renderContent(text: string) {
  const parts = text.split(/(\s+)/);
  return parts.map((part, i) => {
    if (/^#[\w]+$/.test(part)) return <span key={i} className="text-primary">{part}</span>;
    if (/^@[\w]+$/.test(part)) return <span key={i} className="text-primary">{part}</span>;
    if (/^https?:\/\/\S+$/.test(part))
      return (
        <a key={i} href={part} target="_blank" rel="noreferrer" className="text-primary hover:underline">
          {part}
        </a>
      );
    return <span key={i}>{part}</span>;
  });
}

export function PostCard({ post }: { post: PostWithMeta }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [liking, setLiking] = useState(false);
  const [liked, setLiked] = useState(post.liked_by_me);
  const [likes, setLikes] = useState(post.like_count);

  const toggleLike = async () => {
    if (!user || liking) return;
    setLiking(true);
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikes((c) => c + (nextLiked ? 1 : -1));
    const op = nextLiked
      ? supabase.from("likes").insert({ user_id: user.id, post_id: post.id })
      : supabase.from("likes").delete().eq("user_id", user.id).eq("post_id", post.id);
    const { error } = await op;
    setLiking(false);
    if (error) {
      setLiked(!nextLiked);
      setLikes((c) => c + (nextLiked ? -1 : 1));
      toast.error(error.message);
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/profile/${post.profiles?.username ?? ""}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy");
    }
  };

  const remove = async () => {
    if (!confirm("Delete this post?")) return;
    const { error } = await supabase.from("posts").delete().eq("id", post.id);
    if (error) toast.error(error.message);
    else {
      qc.invalidateQueries({ queryKey: ["feed"] });
      qc.invalidateQueries({ queryKey: ["profile-posts"] });
    }
  };

  const username = post.profiles?.username ?? "unknown";
  const displayName = post.profiles?.display_name ?? username;

  return (
    <li className="border-b p-4 hover:bg-muted/30 transition-colors">
      <div className="flex gap-3">
        <Link to="/profile/$username" params={{ username }}>
          <Avatar className="h-10 w-10">
            <AvatarImage src={post.profiles?.avatar_url ?? undefined} />
            <AvatarFallback>{displayName[0]?.toUpperCase()}</AvatarFallback>
          </Avatar>
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2 text-sm">
            <Link to="/profile/$username" params={{ username }} className="font-semibold hover:underline truncate">
              {displayName}
            </Link>
            <span className="text-muted-foreground truncate">@{username}</span>
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">
              {formatDistanceToNowStrict(new Date(post.created_at))}
            </span>
            {user?.id === post.user_id && (
              <button onClick={remove} className="ml-auto text-muted-foreground hover:text-destructive" aria-label="Delete">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
          <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed">
            {renderContent(post.content)}
          </p>
          <div className="flex items-center gap-6 mt-3 text-muted-foreground">
            <button
              onClick={() => setOpen((v) => !v)}
              className="flex items-center gap-1.5 text-sm hover:text-primary transition-colors group"
            >
              <span className="p-1.5 rounded-full group-hover:bg-accent">
                <MessageCircle className="h-4 w-4" />
              </span>
              {post.comment_count}
            </button>
            <button
              onClick={toggleLike}
              className={`flex items-center gap-1.5 text-sm transition-colors group ${liked ? "text-destructive" : "hover:text-destructive"}`}
            >
              <span className="p-1.5 rounded-full group-hover:bg-destructive/10">
                <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
              </span>
              {likes}
            </button>
            <button onClick={share} className="flex items-center gap-1.5 text-sm hover:text-primary transition-colors group">
              <span className="p-1.5 rounded-full group-hover:bg-accent">
                <Share2 className="h-4 w-4" />
              </span>
            </button>
          </div>
          {open && <Comments postId={post.id} />}
        </div>
      </div>
    </li>
  );
}
