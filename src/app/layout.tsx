import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Staffing Planner",
  description: "Staff Workday integration consultants by availability and skills",
};

const nav = [
  ["/", "Availability"],
  ["/match", "Find consultants"],
  ["/consultants", "Consultants"],
  ["/projects", "Projects"],
  ["/skills", "Skills"],
  ["/import", "Import"],
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-700/60 dark:bg-slate-900/80">
          <nav className="mx-auto flex max-w-7xl flex-wrap items-center gap-1 px-4 py-3">
            <span className="mr-4 text-lg font-bold text-indigo-600">Staffing Planner</span>
            {nav.map(([href, label]) => (
              <Link key={href} href={href} className="rounded-md px-3 py-1.5 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">
                {label}
              </Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
