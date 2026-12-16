"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Bot,
  Briefcase,
  CalendarDays,
  ChevronDown,
  Code2,
  Compass,
  FolderGit2,
  Heart,
  Home,
  Layers,
  LogIn,
  LogOut,
  Map,
  Menu,
  Network,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Target,
  Terminal,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { StreakCalendarPopover } from "@/components/layout/streak-calendar-popover";
import { SearchExpand, OriginAwareMenu } from "@/components/interactions";
import { KamishLogoRive } from "@/components/rive/scenes/KamishLogoRive";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";
import { createSupabaseBrowserClient } from "@/lib/auth/supabase-browser";
import { toast } from "sonner";

export interface AppShellUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  levelNumber?: number;
  levelTitle?: string;
  currentStreak?: number;
  longestStreak?: number;
  streakActivityDates?: string[];
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefixes?: string[];
  requiresAuth?: boolean;
}

interface NavGroup {
  id: string;
  label: string;
  collapsible?: boolean;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: "core",
    label: "Core",
    items: [
      { href: "/home", label: "Home", icon: Home, matchPrefixes: ["/dashboard"] },
      { href: "/explore", label: "Explore", icon: Compass },
      { href: "/roadmaps", label: "Roadmaps", icon: Map, matchPrefixes: ["/roadmaps"] },
      { href: "/assistant", label: "AI Assistant", icon: Bot, requiresAuth: true },
    ],
  },
  {
    id: "tracks",
    label: "Engineering",
    collapsible: true,
    items: [
      { href: "/dsa", label: "DSA Lab", icon: Code2 },
      { href: "/learn", label: "Learn", icon: BookOpen },
      { href: "/system-design", label: "System Design", icon: Network },
      { href: "/projects", label: "Projects", icon: FolderGit2 },
      { href: "/placement", label: "Placement Prep", icon: Briefcase },
    ],
  },
  {
    id: "workspace",
    label: "Workspace",
    collapsible: true,
    items: [
      { href: "/planly", label: "Sprint Plans", icon: Target, matchPrefixes: ["/planly"] },
      { href: "/planner", label: "Daily Planner", icon: CalendarDays, requiresAuth: true },
      { href: "/practice", label: "Practice Log", icon: Terminal, requiresAuth: true },
      { href: "/revision", label: "Revision Center", icon: Layers, requiresAuth: true },
      { href: "/saved", label: "Saved", icon: Heart, requiresAuth: true },
      {
        href: "/progress",
        label: "My Progress",
        icon: Award,
        matchPrefixes: ["/analytics"],
        requiresAuth: true,
      },
      { href: "/settings", label: "Settings & Themes", icon: Settings, requiresAuth: true },
    ],
  },
];

const ROUTE_TITLES: Array<{ prefix: string; title: string; section: string }> = [
  { prefix: "/home", title: "Developer Home", section: "KAMISH" },
  { prefix: "/dashboard", title: "Career Dashboard", section: "KAMISH" },
  { prefix: "/explore", title: "Explore Platform", section: "Discovery" },
  { prefix: "/roadmaps", title: "Engineering Roadmaps", section: "Roadmaps" },
  { prefix: "/dsa", title: "DSA & Problem Solving", section: "Engineering" },
  { prefix: "/learn", title: "Development Learning", section: "Engineering" },
  { prefix: "/system-design", title: "System Design Studio", section: "Architecture" },
  { prefix: "/projects", title: "Projects & Portfolio", section: "Engineering" },
  { prefix: "/placement", title: "Placement Preparation", section: "Career" },
  { prefix: "/assistant", title: "AI Learning Assistant", section: "Groq AI" },
  { prefix: "/planly", title: "Sprint Roadmap Builder", section: "Workspace" },
  { prefix: "/planner", title: "Daily Study Planner", section: "Workspace" },
  { prefix: "/practice", title: "Practice Tracker", section: "Workspace" },
  { prefix: "/revision", title: "Revision & Flashcards", section: "Workspace" },
  { prefix: "/saved", title: "Saved Resources", section: "Workspace" },
  { prefix: "/progress", title: "Progress & Achievements", section: "Career" },
  { prefix: "/analytics", title: "Analytics", section: "Career" },
  { prefix: "/settings", title: "Settings & Theme Studio", section: "Preferences" },
];

export function AppShell({
  user,
  children,
}: {
  user: AppShellUser | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { settings, updateSettings } = useKamishTheme();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [openGroups, setOpenGroups] = React.useState<Record<string, boolean>>({
    core: true,
    tracks: true,
    workspace: true,
  });

  const collapsed = settings.sidebarCollapsed;

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  async function handleSignOut() {
    try {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
      toast.success("Signed out");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Could not sign out. Please try again.");
    }
  }

  function isActive(item: NavItem): boolean {
    if (pathname === item.href) return true;
    if (item.href !== "/home" && pathname.startsWith(`${item.href}/`)) return true;
    if (item.matchPrefixes?.some((p) => pathname.startsWith(p))) return true;
    return false;
  }

  const routeContext =
    ROUTE_TITLES.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)) ??
    ROUTE_TITLES[0];

  function renderNavGroups(isCompact: boolean) {
    return (
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-2.5 py-3">
        {NAV_GROUPS.map((group) => {
          const isOpen = isCompact || openGroups[group.id] !== false;
          return (
            <div key={group.id} className="space-y-1">
              {!isCompact ? (
                <button
                  type="button"
                  onClick={() =>
                    group.collapsible &&
                    setOpenGroups((prev) => ({ ...prev, [group.id]: !isOpen }))
                  }
                  className={cn(
                    "flex w-full items-center justify-between px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/85",
                    group.collapsible && "cursor-pointer hover:text-foreground"
                  )}
                >
                  <span>{group.label}</span>
                  {group.collapsible ? (
                    <ChevronDown
                      className={cn(
                        "h-3 w-3 transition-transform",
                        !isOpen && "-rotate-90"
                      )}
                    />
                  ) : null}
                </button>
              ) : null}

              {isOpen ? (
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item);
                    const shouldPrefetch = user ? undefined : item.requiresAuth ? false : undefined;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch={shouldPrefetch}
                        title={isCompact ? item.label : undefined}
                        className={cn(
                          "flex items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-[13.5px] font-medium transition-colors",
                          active
                            ? "bg-primary/14 text-foreground ring-1 ring-primary/30 shadow-xs"
                            : "text-muted-foreground hover:bg-surface-elevated hover:text-foreground",
                          isCompact && "justify-center px-2 py-2"
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-4 w-4 shrink-0",
                            active ? "text-primary" : "text-muted-foreground"
                          )}
                        />
                        {!isCompact ? <span className="truncate">{item.label}</span> : null}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Command Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-r border-border bg-surface transition-[width] duration-200 lg:flex",
          collapsed ? "w-16" : "w-62"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border/80 px-3.5">
          {!collapsed ? (
            <Link href="/home" className="flex items-center gap-3">
              <KamishLogoRive size={34} />
              <div className="flex flex-col leading-none">
                <span className="text-[15px] font-semibold tracking-tight">KAMISH</span>
                <span className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
                  Engineer OS
                </span>
              </div>
            </Link>
          ) : (
            <Link
              href="/home"
              className="mx-auto flex items-center justify-center"
              aria-label="KAMISH Home"
            >
              <KamishLogoRive size={32} />
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => updateSettings({ sidebarCollapsed: !collapsed })}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden h-7 w-7 text-muted-foreground lg:inline-flex"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-3.5 w-3.5" />
            ) : (
              <PanelLeftClose className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>

        {renderNavGroups(collapsed)}

        <div className="border-t border-border p-3">
          {user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                {user.avatarUrl ? (
                  <Image
                    src={user.avatarUrl}
                    alt={user.fullName}
                    width={28}
                    height={28}
                    className="h-7 w-7 shrink-0 rounded-full border border-border object-cover"
                  />
                ) : (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">
                    {(user.fullName[0] ?? "K").toUpperCase()}
                  </div>
                )}
                {!collapsed ? (
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">
                      {user.fullName}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      L{user.levelNumber ?? 1} {user.levelTitle ?? "Beginner"}
                    </p>
                  </div>
                ) : null}
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : !collapsed ? (
            <Button asChild size="sm" className="w-full">
              <Link href="/login">
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </Link>
            </Button>
          ) : (
            <Button asChild variant="ghost" size="icon" className="mx-auto flex h-8 w-8">
              <Link href="/login" aria-label="Sign in">
                <LogIn className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[84vw] flex-col border-r border-border bg-surface">
            <div className="flex h-14 items-center justify-between border-b border-border px-4">
              <Link href="/home" className="flex items-center gap-2 font-semibold">
                <KamishLogoRive size={28} />
                <span>KAMISH</span>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            {renderNavGroups(false)}
            <div className="border-t border-border p-3">
              {user ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">{user.fullName}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={handleSignOut} aria-label="Sign out">
                    <LogOut className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <Button asChild size="sm" className="w-full">
                  <Link href="/login">Sign in</Link>
                </Button>
              )}
            </div>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border/80 bg-surface/90 px-4 backdrop-blur-md lg:px-7">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="flex min-w-0 items-center gap-2">
              <span className="hidden font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground sm:inline">
                {routeContext.section}
              </span>
              <span className="hidden text-muted-foreground/50 sm:inline">/</span>
              <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                {routeContext.title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <SearchExpand />

            {user ? (
              <StreakCalendarPopover
                currentStreak={user.currentStreak ?? 0}
                longestStreak={user.longestStreak ?? 0}
                levelNumber={user.levelNumber ?? 1}
                activeDates={user.streakActivityDates ?? []}
              />
            ) : null}

            <ThemeToggle />

            {user ? (
              <OriginAwareMenu
                align="end"
                label={user.fullName}
                trigger={
                  <Button
                    variant="outline"
                    size="sm"
                    className="hidden h-9 gap-2 rounded-[var(--radius-md)] border-border/80 bg-surface-elevated/80 px-2.5 text-[13px] font-medium shadow-[var(--clay-shadow)] hover:border-primary/40 sm:inline-flex"
                  >
                    {user.avatarUrl ? (
                      <Image
                        src={user.avatarUrl}
                        alt={user.fullName}
                        width={22}
                        height={22}
                        className="h-5.5 w-5.5 rounded-full object-cover"
                      />
                    ) : (
                      <span className="flex h-5.5 w-5.5 items-center justify-center rounded-full bg-primary/20 text-[11px] font-semibold text-primary">
                        {(user.fullName[0] ?? "K").toUpperCase()}
                      </span>
                    )}
                    <span className="max-w-28 truncate pr-0.5">{user.fullName}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                }
                items={[
                  {
                    id: "progress",
                    label: "My Progress & Achievements",
                    icon: <Award className="h-3.5 w-3.5" />,
                    onSelect: () => router.push("/progress"),
                  },
                  {
                    id: "themes",
                    label: "Theme Studio & Preferences",
                    icon: <Palette className="h-3.5 w-3.5" />,
                    onSelect: () => router.push("/settings"),
                  },
                  {
                    id: "signout",
                    label: "Sign out",
                    danger: true,
                    icon: <LogOut className="h-3.5 w-3.5" />,
                    onSelect: () => void handleSignOut(),
                  },
                ]}
              />
            ) : (
              <Button asChild size="sm" variant="outline" className="hidden h-8 text-xs sm:inline-flex">
                <Link href="/login">Sign in</Link>
              </Button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:pb-16">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-border bg-surface/95 px-2 py-1.5 backdrop-blur-sm lg:hidden"
      >
        {[
          { href: "/home", label: "Home", icon: Home },
          { href: "/roadmaps", label: "Roadmaps", icon: Map },
          { href: "/dsa", label: "DSA", icon: Code2 },
          { href: "/assistant", label: "AI", icon: Bot },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              prefetch={user ? undefined : tab.href === "/assistant" ? false : undefined}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-md px-3 py-1 text-[10px] font-medium",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex flex-col items-center gap-0.5 rounded-md px-3 py-1 text-[10px] font-medium text-muted-foreground"
        >
          <Menu className="h-4 w-4" />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
