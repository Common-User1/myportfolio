"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "./theme-toggle";

export type NavItem = { href: string; label: string; newTab?: boolean };

/**
 * Header with inline navigation from 768px and a disclosure menu below it.
 * The menu is "open" only for the route it was opened on, so it closes itself on
 * navigation without any effect-driven state updates.
 */
export function SiteHeader({ name, items }: { name: string; items: NavItem[] }) {
  const pathname = usePathname();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenAt(null);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) setOpenAt(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const current = (href: string) => (pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined);

  const link = (item: NavItem, className: string) =>
    item.newTab ? (
      <a key={item.href} href={item.href} target="_blank" rel="noopener noreferrer" className={className}>
        {item.label}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    ) : (
      <Link key={item.href} href={item.href} className={className} aria-current={current(item.href)}>
        {item.label}
      </Link>
    );

  return (
    <header className="site-header" ref={headerRef}>
      <div className="page header-bar">
        <Link href="/" className="brand" aria-current={pathname === "/" ? "page" : undefined}>
          {name}
        </Link>
        <nav className="nav" aria-label="Main">
          {items.map((i) => link(i, "nav-link"))}
          <ThemeToggle />
        </nav>
        <button
          ref={buttonRef}
          type="button"
          className="btn btn-secondary menu-button"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpenAt(open ? null : pathname)}
        >
          Menu
        </button>
      </div>
      {open && (
        <nav id="mobile-menu" className="mobile-panel" aria-label="Main">
          {items.map((i) => link(i, "panel-link"))}
          <div className="page" style={{ paddingBlock: "var(--space-3)" }}>
            <ThemeToggle />
          </div>
        </nav>
      )}
    </header>
  );
}
