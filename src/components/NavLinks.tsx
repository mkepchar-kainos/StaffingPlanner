"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLinks({ items }: { items: string[][] }) {
  const pathname = usePathname();
  return (
    <>
      {items.map(([href, label]) => {
        const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${active ? "bg-[#1b2db5] text-white" : "text-[#252d4f] hover:bg-[#edf3ff] hover:text-[#1b2db5]"}`}
          >
            {label}
          </Link>
        );
      })}
    </>
  );
}
