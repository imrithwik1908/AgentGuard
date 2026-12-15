"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { logoutAction } from "@/app/auth/actions";

type IconName = "overview" | "release" | "suite" | "history" | "runs" | "project" | "key" | "docs" | "tour";

const groups: Array<{ label: string; items: Array<{ label: string; href: string; icon: IconName; hint: string }> }> = [
  {
    label: "Decide",
    items: [
      { label: "Overview", href: "/", icon: "overview", hint: "Current release signal" },
      { label: "Releases", href: "/releases", icon: "release", hint: "Compare two versions" }
    ]
  },
  {
    label: "Test",
    items: [
      { label: "Test suites", href: "/datasets", icon: "suite", hint: "Scenarios your app must pass" },
      { label: "Check history", href: "/evaluations", icon: "history", hint: "Every check result" }
    ]
  },
  {
    label: "Investigate",
    items: [{ label: "Runs", href: "/traces", icon: "runs", hint: "Recorded executions" }]
  },
  {
    label: "Set up",
    items: [
      { label: "Projects & versions", href: "/projects", icon: "project", hint: "What you are testing" },
      { label: "API keys", href: "/settings", icon: "key", hint: "Connect the SDK" }
    ]
  },
  {
    label: "Learn",
    items: [
      { label: "Docs", href: "/docs", icon: "docs", hint: "SDK and concepts" },
      { label: "Guided tour", href: "/tutorial", icon: "tour", hint: "Walk through the workflow" }
    ]
  }
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#3541d6" />
      <path d="M16 6.5l8 3v6.2c0 4.9-3.3 8.4-8 9.8-4.7-1.4-8-4.9-8-9.8V9.5z" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <path d="M12.4 15.8l2.5 2.5 4.8-5" fill="none" stroke="#c5ccfb" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function NavIcon({ name }: { name: IconName }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths: Record<IconName, React.ReactNode> = {
    overview: <><path {...common} d="M4 13h4l2-5 4 10 2-5h4" /></>,
    release: <><path {...common} d="M6 4v16M18 4v16" /><path {...common} d="M9.5 12.5l2 2 3.5-4" /></>,
    suite: <><rect {...common} x="4.5" y="4.5" width="15" height="15" rx="3" /><path {...common} d="M8.5 9.5h7M8.5 13h7M8.5 16.5h4" /></>,
    history: <><circle {...common} cx="12" cy="12" r="7.5" /><path {...common} d="M12 8v4.2l2.8 1.8" /></>,
    runs: <><path {...common} d="M5 7h14M5 12h10M5 17h6" /><circle {...common} cx="18" cy="16" r="2.5" /></>,
    project: <><path {...common} d="M4.5 8.5l7.5-4 7.5 4-7.5 4z" /><path {...common} d="M4.5 12.5l7.5 4 7.5-4M4.5 16.5l7.5 4 7.5-4" /></>,
    key: <><circle {...common} cx="8.5" cy="12" r="3.5" /><path {...common} d="M12 12h8M17 12v3M20 12v2" /></>,
    docs: <><path {...common} d="M6 4.5h8l4 4v11H6z" /><path {...common} d="M13.5 4.5v4h4M9 13h6M9 16.5h6" /></>,
    tour: <><circle {...common} cx="12" cy="12" r="7.5" /><path {...common} d="M10 9l5 3-5 3z" /></>
  };
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function ProductNavigation({
  workspaceName,
  email
}: {
  workspaceName: string;
  email: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const nav = (
    <nav aria-label="Primary navigation" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
      {groups.map((group) => (
        <div key={group.label}>
          <div className="px-3 pb-1.5 text-[11px] font-semibold text-slate-500">{group.label}</div>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    title={item.hint}
                    aria-current={active ? "page" : undefined}
                    className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                      active
                        ? "bg-white/[0.09] text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]"
                        : "text-slate-400 hover:bg-white/[0.05] hover:text-white"
                    }`}
                  >
                    <span className={active ? "text-accent-300" : "text-slate-500 group-hover:text-slate-300"}>
                      <NavIcon name={item.icon} />
                    </span>
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const account = (
    <div className="border-t border-white/10 px-4 py-4">
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent-400 to-accent-700 text-sm font-bold text-white">
          {(workspaceName || "?").charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-white">{workspaceName}</div>
          <div className="truncate text-xs text-slate-400">{email}</div>
        </div>
      </div>
      <form action={logoutAction} className="mt-3">
        <button className="btn btn-sm w-full justify-start text-slate-400 hover:bg-white/[0.06] hover:text-white">Log out</button>
      </form>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-ink-950 lg:flex">
        <Link href="/" className="flex items-center gap-2.5 px-6 pb-2 pt-6">
          <BrandMark />
          <span className="text-[15px] font-extrabold tracking-tight text-white">AgentGuard</span>
        </Link>
        {nav}
        {account}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-paper/90 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <BrandMark className="h-7 w-7" />
          <span className="text-[15px] font-extrabold tracking-tight text-ink-950">AgentGuard</span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          className="btn-secondary btn-sm"
        >
          Menu
        </button>
      </header>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-ink-950/30 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
          />
          <div id="mobile-nav" className="reveal absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col bg-ink-950 shadow-2xl">
            <div className="flex items-center justify-between px-5 pt-5">
              <span className="text-[15px] font-extrabold tracking-tight text-white">AgentGuard</span>
              <button type="button" className="btn btn-sm text-slate-300 hover:bg-white/10" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            {nav}
            {account}
          </div>
        </div>
      ) : null}
    </>
  );
}

export function PublicNavigation() {
  const pathname = usePathname();
  const links = [
    { label: "Docs", href: "/docs" },
    { label: "Guided tour", href: "/tutorial" }
  ];
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
        <Link href="/auth" className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-[15px] font-extrabold tracking-tight text-ink-950">AgentGuard</span>
        </Link>
        <nav aria-label="Primary navigation" className="flex items-center gap-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(pathname, link.href) ? "page" : undefined}
              className={`hidden rounded-lg px-3 py-2 text-sm font-semibold sm:block ${
                isActive(pathname, link.href) ? "text-ink-950" : "text-slate-600 hover:text-ink-950"
              }`}
            >
              {link.label}
            </Link>
          ))}
          {pathname.startsWith("/auth") ? null : (
            <Link href="/auth?mode=login" className="btn-dark btn-sm ml-2">
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
