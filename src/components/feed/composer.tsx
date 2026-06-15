import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function Composer({ onPosted }: { onPosted?: () => void }) {
  const { user, profile } = useAuth();
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const qc = useQueryClient();

  const submit = async () => {
    const content = text.trim();
    if (!content || !user) return;
    if (content.length > 280) {
      toast.error("Posts are limited to 280 characters");
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("posts").insert({ user_id: user.id, content });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setText("");
    qc.invalidateQueries({ queryKey: ["feed"] });
    qc.invalidateQueries({ queryKey: ["profile-posts"] });
    onPosted?.();
  };

  const remaining = 280 - text.length;
  const over = remaining < 0;

  return (
    <div className="border-b p-4 flex gap-3">
      <Avatar className="h-10 w-10 shrink-0">
        <AvatarImage src={profile?.avatar_url ?? undefined} />
        <AvatarFallback>{profile?.display_name?.[0]?.toUpperCase() ?? "U"}</AvatarFallback>
      </Avatar>
      <div className="flex-1">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What's happening?"
          rows={2}
          className="w-full resize-none border-0 bg-transparent text-lg placeholder:text-muted-foreground focus:outline-none"
          maxLength={400}
        />
        <div className="flex items-center justify-between pt-2 border-t">
          <span className={`text-xs ${over ? "text-destructive" : "text-muted-foreground"}`}>
            {remaining} characters
          </span>
          <Button onClick={submit} disabled={!text.trim() || over || submitting} className="rounded-full px-6">
            {submitting ? "Posting…" : "Chirp"}
          </Button>
        </div>
      </div>
    </div>
  );
}
