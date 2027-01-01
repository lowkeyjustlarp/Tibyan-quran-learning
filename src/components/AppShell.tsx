"use client";
import { OfflineStatus } from "@/components/offline/OfflineStatus";
import { QuickJump, QuickJumpButton } from "@/components/QuickJump";
import { PomodoroChip } from "@/components/pomodoro/PomodoroChip";
import { PomodoroRunner } from "@/components/pomodoro/PomodoroRunner";
import { ReminderRunner } from "@/components/reminders/ReminderRunner";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useSlidingIndicator } from "./controls";
import { useAuth } from "@/lib/auth";
import { useUserData } from "@/lib/data/UserDataProvider";
import { useT } from "@/lib/i18n";
import { Icon } from "./icons";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { cx } from "./ui";
import { revisionQueue } from "@/lib/srs";
import { useMessages } from "@/lib/useMessages";
import { shellMessages } from "@/messages/shell";
import { navMessages } from "@/messages/nav";
import { HUBS, hubForPath, isActivePath, type NavLabel } from "@/lib/navigation";

function useLabel() {
  const t = useT();
  const n = useMessages(navMessages);
  return (l: NavLabel) => ("i18n" in l ? t(l.i18n) : n(l.nav));
}

/** Mobile-only tab strip for the pages inside the current hub. */
function HubTabs({ path }: { path: string }) {
  const hub = hubForPath(path);
  const label = useLabel();
  const n = useMessages(navMessages);
  const { container, indicator } = useSlidingIndicator<HTMLDivElement, HTMLSpanElement>('[aria-current="page"]', path);
  useEffect(() => {
    container.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [path, container]);
  if (!hub || hub.items.length < 2) return null;
  return (
    <nav aria-label={n("sections", { hub: n(hub.id) })} className="-mx-4 mb-5 overflow-x-auto px-4 md:hidden">
      <div ref={container} className="relative inline-flex gap-1 rounded-xl border border-line bg-surface-2 p-1">
        <span ref={indicator} className="seg-pill pointer-events-none absolute left-0 top-0 rounded-lg bg-surface shadow-sm ring-1 ring-line-strong" aria-hidden />
        {hub.items.map((i) => {
          const I = Icon[i.icon];
          const on = isActivePath(path, i.href);
          return (
            <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} className={cx("relative z-[1] inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-semibold transition-colors", on ? "text-ink" : "text-ink-soft")}>
              <I className={cx("h-4 w-4", on && "text-accent")} />
              {label(i.label)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const t = useT();
  const m = useMessages(shellMessages);
  const n = useMessages(navMessages);
  const label = useLabel();
  const router = useRouter();
  const { status, user, signOut } = useAuth();
  const { prefs, data, storeKind } = useUserData();
  const due = revisionQueue(data.passages).length;
  const hub = hubForPath(path);
  const currentItem = hub?.items.find((i) => isActivePath(path, i.href));
  const pageTitle = currentItem ? label(currentItem.label) : isActivePath(path, "/dashboard") ? n("today") : isActivePath(path, "/settings") ? n("settings") : null;
  const { container: navList, indicator: navPill } = useSlidingIndicator<HTMLUListElement, HTMLLIElement>('[aria-current="page"]', path);
  useEffect(() => {
    if (!pageTitle) return;
    const want = `${pageTitle} · TIBYAN`;
    const apply = () => {
      if (document.title !== want) document.title = want;
    };
    apply();
    // Next.js writes the default title a moment after a client navigation.
    const mo = new MutationObserver(apply);
    mo.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, [pageTitle]);
  const name = prefs.displayName || user?.displayName || (status === "guest" ? m("guestLearner") : user?.email) || m("learner");

  const doSignOut = async () => {
    await signOut();
    router.push("/");
  };

  const sideLink = (href: string, text: string, icon: keyof typeof Icon, extra?: ReactNode) => {
    const I = Icon[icon];
    const on = isActivePath(path, href);
    return (
      <li key={href}>
        <Link
          href={href}
          aria-current={on ? "page" : undefined}
          className={cx("group relative z-[1] flex items-center gap-3 rounded-lg px-3 py-[7px] text-[14px] font-medium transition-colors duration-300", on ? "text-ink" : "text-ink-soft hover:bg-surface-2/40 hover:text-ink")}
        >
          <I className={cx("h-[18px] w-[18px]", on && "text-accent")} />
          <span className="flex-1">{text}</span>
          {extra}
        </Link>
      </li>
    );
  };
  const dueBadge =
    due > 0 ? (
      <span className="rounded-full bg-accent-soft px-1.5 text-[11px] font-bold text-accent" aria-label={m("dueCount", { n: due })}>
        {due}
      </span>
    ) : null;

  return (
    <div className="min-h-dvh md:ps-[248px]">
      {/* Desktop sidebar, grouped by hub */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-[248px] flex-col border-e border-line bg-surface/80 backdrop-blur md:flex" aria-label={m("mainNav")}>
        <div className="flex h-16 items-center px-6">
          <Logo href="/dashboard" />
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-3" aria-label={m("mainNav")}>
          <QuickJumpButton className="mb-3" />
          <ul ref={navList} className="relative">
            <li ref={navPill} className="seg-pill pointer-events-none absolute left-0 top-0 rounded-lg bg-surface-2 shadow-[inset_0_0_0_1px_var(--line),0_6px_20px_-12px_rgb(var(--glow-rgb)/0.6)]" aria-hidden>
              <span className="absolute start-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-e bg-accent shadow-[0_0_10px_rgb(var(--glow-rgb)/0.9)]" />
            </li>
            {sideLink("/dashboard", n("today"), "Home")}
            {HUBS.map((h) => (
              <li key={h.id} className="mt-4">
                <p className="mb-1 px-3 text-[10.5px] font-bold uppercase tracking-[0.18em] text-ink-soft/70">{n(h.id)}</p>
                <ul className="space-y-0.5">{h.items.map((i) => sideLink(i.href, label(i.label), i.icon, i.href === "/revision" ? dueBadge : undefined))}</ul>
              </li>
            ))}
            <li className="mt-4 border-t border-line pt-3">
              <ul>{sideLink("/settings", n("settings"), "Gear")}</ul>
            </li>
          </ul>
        </nav>
        <div className="border-t border-line p-4">
          <PomodoroChip className="mb-3" />
          <OfflineStatus className="mb-3" />
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{name}</p>
              <p className="text-[11px] text-ink-soft">{storeKind === "firestore" ? m("synced") : m("guestStorage")}</p>
            </div>
            <ThemeToggle align="left" />
          </div>
          <div className="mt-3 flex gap-3 text-xs">
            {status === "guest" && (
              <Link href="/signup" className="font-semibold text-accent hover:underline">
                {m("createAccount")}
              </Link>
            )}
            <button onClick={doSignOut} className="text-ink-soft hover:text-ink hover:underline">
              {status === "guest" ? m("leaveGuest") : t("common.signOut")}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-line bg-canvas/85 px-4 backdrop-blur md:hidden">
        <Logo href="/dashboard" />
        <div className="flex min-w-0 items-center gap-1">
          <PomodoroChip />
          <QuickJumpButton compact />
          <OfflineStatus showAvailable={false} />
          <ThemeToggle />
          <Link href="/settings" aria-label={n("settings")} aria-current={isActivePath(path, "/settings") ? "page" : undefined} className={cx("inline-flex h-10 w-10 items-center justify-center rounded-lg transition hover:bg-surface-2", isActivePath(path, "/settings") ? "text-accent" : "text-ink-soft")}>
            <Icon.Gear className="h-[18px] w-[18px]" />
          </Link>
        </div>
      </header>

      <QuickJump />
      <ReminderRunner />
      <PomodoroRunner />
      <main id="main" className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-5 md:px-10 md:pb-16 md:pt-10">
        <HubTabs path={path} />
        {children}
      </main>

      {/* Mobile bottom navigation: Today + four hubs */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label={m("mainNav")}>
        <ul className="grid grid-cols-5">
          {[{ id: "today", href: "/dashboard", icon: "Home" as const, text: n("today"), on: isActivePath(path, "/dashboard") }, ...HUBS.map((h) => ({ id: h.id, href: h.items[0].href, icon: h.icon, text: n(h.id), on: hub?.id === h.id }))].map((x) => {
            const I = Icon[x.icon];
            return (
              <li key={x.id}>
                <Link href={x.href} aria-current={x.on ? "page" : undefined} className={cx("relative flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors", x.on ? "text-accent" : "text-ink-soft")}>
                  {x.on && <span className="absolute top-0 h-[2px] w-8 rounded-b bg-accent shadow-[0_0_10px_rgb(var(--glow-rgb)/0.8)]" aria-hidden />}
                  <I className="h-5 w-5" />
                  {x.text}
                  {x.id === "review" && due > 0 && <span className="absolute end-[calc(50%-20px)] top-2 h-2 w-2 rounded-full bg-accent" aria-label={m("dueCount", { n: due })} />}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
