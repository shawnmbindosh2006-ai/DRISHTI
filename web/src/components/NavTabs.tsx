import clsx from "clsx";
import { LayoutDashboard, Navigation, Smartphone } from "lucide-react";

export type Route = "road" | "dispatch" | "parent";

const TABS: { id: Route; href: string; label: string; icon: typeof Navigation }[] = [
  { id: "road", href: "#/", label: "Road", icon: Navigation },
  { id: "dispatch", href: "#/dispatch", label: "Dispatcher", icon: LayoutDashboard },
  { id: "parent", href: "#/parent", label: "Parent", icon: Smartphone },
];

export function NavTabs({ route }: { route: Route }) {
  return (
    <nav aria-label="Views" className="flex rounded-lg border border-line bg-ink-800 p-0.5">
      {TABS.map((t) => (
        <a
          key={t.id}
          href={t.href}
          aria-current={route === t.id ? "page" : undefined}
          className={clsx(
            "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12px] font-medium whitespace-nowrap",
            route === t.id ? "bg-ink-600 text-fg" : "text-fg-3 hover:text-fg-2",
          )}
        >
          <t.icon size={13} />
          <span className="hidden sm:inline">{t.label}</span>
        </a>
      ))}
    </nav>
  );
}
