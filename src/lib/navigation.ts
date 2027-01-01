import type { MsgKey } from "@/lib/i18n";
import type { Icon } from "@/components/icons";

export type HubId = "read" | "learn" | "review" | "journal";

/** A page label comes either from the shared nav dictionary (i18n) or the nav message table. */
export type NavLabel = { i18n: MsgKey } | { nav: "offline" | "report" | "pomodoro" | "mushaf" | "connect" };

export interface NavItem {
  href: string;
  label: NavLabel;
  icon: keyof typeof Icon;
}

export interface Hub {
  id: HubId;
  icon: keyof typeof Icon;
  items: NavItem[];
}

/** TIBYAN's four learning hubs. Every page stays reachable from its hub. */
export const HUBS: Hub[] = [
  {
    id: "read",
    icon: "Book",
    items: [
      { href: "/quran", label: { i18n: "nav.quran" }, icon: "Book" },
      { href: "/mushaf", label: { nav: "mushaf" }, icon: "Mushaf" },
      { href: "/understand", label: { i18n: "nav.understand" }, icon: "Lamp" },
      { href: "/offline", label: { nav: "offline" }, icon: "Download" },
    ],
  },
  {
    id: "learn",
    icon: "Brain",
    items: [
      { href: "/memorize", label: { i18n: "nav.memorize" }, icon: "Brain" },
      { href: "/connect", label: { nav: "connect" }, icon: "Link" },
      { href: "/focus", label: { nav: "pomodoro" }, icon: "Timer" },
      { href: "/vocabulary", label: { i18n: "nav.vocabulary" }, icon: "Letters" },
      { href: "/paths", label: { i18n: "nav.paths" }, icon: "Map" },
      { href: "/tutor", label: { i18n: "nav.tutor" }, icon: "Chat" },
    ],
  },
  {
    id: "review",
    icon: "Repeat",
    items: [
      { href: "/revision", label: { i18n: "nav.revision" }, icon: "Repeat" },
      { href: "/report", label: { nav: "report" }, icon: "Clock" },
      { href: "/progress", label: { i18n: "nav.progress" }, icon: "Chart" },
    ],
  },
  { id: "journal", icon: "Pen", items: [{ href: "/journal", label: { i18n: "nav.journal" }, icon: "Pen" }] },
];

export const isActivePath = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

export function hubForPath(path: string): Hub | null {
  return HUBS.find((h) => h.items.some((i) => isActivePath(path, i.href))) ?? null;
}
