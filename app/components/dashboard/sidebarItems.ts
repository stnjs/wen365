import type { NavigationMenuItem } from "@nuxt/ui";

export const SIDEBAR_PAGES = [
  {
    label: "Dashboard",
    icon: "i-lucide-house",
    to: "/dashboard",
  },
  {
    label: "Holding period",
    icon: "i-lucide-hourglass",
    to: "/holding-period",
  },
] satisfies NavigationMenuItem[];

export const SIDEBAR_LINKS = [
  {
    label: "Feedback",
    icon: "i-lucide-message-circle",
    to: "https://github.com/stnjs/wen365/issues",
    target: "_blank",
  },
  {
    label: "Help & Support",
    icon: "i-lucide-info",
    to: "https://github.com/stnjs/wen365#readme",
    target: "_blank",
  },
] satisfies NavigationMenuItem[];
