import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { Home, User as UserIcon, LogOut, Feather, Search } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { WhoToFollow } from "@/components/feed/who-to-follow";
import { useQueryClient } from "@tanstack/react-query";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const qc = useQueryClient();

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  const nav = [
    { to: "/", label: "Home", icon: Home, active: pathname === "/" },
    profile && {
      to: "/profile/$username" as const,
      params: { username: profile.username },
      label: "Profile",
      icon: UserIcon,
      active: pathname === `/profile/${profile.username}`,
    },
  ].filter(Boolean) as Array<{ to: any; params?: any; label: string; icon: any; active: boolean }>;

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl flex">
        {/* Sidebar */}
        <aside className="hidden md:flex flex-col w-64 lg:w-72 sticky top-0 h-screen py-6 px-4 border-r">
          <Link to="/" className="flex items-center gap-2 px-3 py-2 text-2xl font-bold mb-6">
            <Feather className="h-7 w-7 text-primary" />
            Chirp
          </Link>
          <nav className="flex-1 space-y-1">
            {nav.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                params={item.params}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-medium transition-colors ${
                  item.active ? "bg-accent text-accent-foreground" : "hover:bg-muted text-foreground"
                }`}
              >
                <item.icon className="h-5 w-5" />
                {item.label}
              </Link>
            ))}
          </nav>
          {profile && (
            <div className="flex items-center gap-3 p-3 rounded-lg border bg-card">
              <Avatar className="h-9 w-9">
                <AvatarImage src={profile.avatar_url ?? undefined} />
                <AvatarFallback>{profile.display_name?.[0]?.toUpperCase() ?? "U"}</AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{profile.display_name}</p>
                <p className="text-xs text-muted-foreground truncate">@{profile.username}</p>
              </div>
              <Button size="icon" variant="ghost" onClick={signOut} aria-label="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          )}
        </aside>

        {/* Main */}
        <main className="flex-1 min-w-0 border-r min-h-screen">
          <div className="md:hidden sticky top-0 z-10 bg-background/80 backdrop-blur border-b px-4 py-3 flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2 font-bold">
              <Feather className="h-5 w-5 text-primary" /> Chirp
            </Link>
            <Button size="sm" variant="ghost" onClick={signOut}><LogOut className="h-4 w-4" /></Button>
          </div>
          {children}
        </main>

        {/* Right rail */}
        <aside className="hidden lg:block w-80 p-6 sticky top-0 h-screen overflow-y-auto">
          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              placeholder="Search Chirp"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-muted border-0 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <WhoToFollow />
        </aside>

        {/* Mobile bottom nav */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 bg-background border-t flex justify-around py-2 z-20">
          {nav.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              params={item.params}
              className={`flex flex-col items-center p-2 ${item.active ? "text-primary" : "text-muted-foreground"}`}
            >
              <item.icon className="h-5 w-5" />
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
