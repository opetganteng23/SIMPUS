"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function PanelNav({ items }: { items: [string, string][] }) {
  const path = usePathname();
  return (
    <nav aria-label="Panel" className="flex gap-1 overflow-x-auto px-2 py-2 lg:flex-col lg:overflow-visible lg:px-3">
      {items.map(([href, text]) => {
        const on = href === "/panel" ? path === href : path.startsWith(href);
        return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`whitespace-nowrap rounded-md px-3 py-2 text-sm font-semibold ${on ? "bg-white text-brand-dark" : "text-white hover:bg-white/15"}`}>{text}</Link>;
      })}
    </nav>
  );
}
