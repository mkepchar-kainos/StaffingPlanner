import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { NavLinks } from "@/components/NavLinks";
import { ModuleSwitcher } from "@/components/ModuleSwitcher";
import { getModule } from "@/lib/module-server";

export const metadata: Metadata = {
  title: "Staffing Planner | Kainos",
  description: "Staff Workday consultants by availability and skills",
};

const nav = [
  ["/", "Availability"],
  ["/match", "Find & Assign"],
  ["/consultants", "Consultants"],
  ["/projects", "Projects"],
  ["/skills", "Skills"],
  ["/import", "Import"],
];

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const activeModule = await getModule();
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <header className="sticky top-0 z-10 bg-white">
          <nav className="mx-auto flex max-w-7xl flex-wrap items-center gap-1 px-4 py-2">
            <Link href="/" className="mr-4 flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/kainos_logo.png" alt="Kainos" className="h-9 w-auto" />
              <span className="border-l border-slate-300 pl-3 text-lg font-bold text-[#252d4f]">Staffing Planner</span>
            </Link>
            <NavLinks items={nav} />
            <ModuleSwitcher current={activeModule} />
          </nav>
          <div className="h-1.5" style={{ background: "var(--kainos-gradient)" }} />
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
        <div className="mt-8 h-2" style={{ background: "var(--kainos-gradient)" }} />
      </body>
    </html>
  );
}
