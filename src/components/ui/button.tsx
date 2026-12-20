import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "tertiary";
type Size = "sm" | "md" | "lg";

/** One class builder shared by links and buttons (DRY). At most one primary per screen. */
export function buttonClass(variant: Variant = "secondary", size: Size = "md", full = false): string {
  return ["btn", `btn-${variant}`, size === "lg" ? "btn-lg" : size === "sm" ? "btn-sm" : "", full ? "btn-full" : ""].filter(Boolean).join(" ");
}

type CommonProps = { variant?: Variant; size?: Size; full?: boolean; children: ReactNode };

/** Navigation: an <a> styled as a button. Uses next/link for internal paths. */
export function ButtonLink({
  variant,
  size,
  full,
  href,
  children,
  ...rest
}: CommonProps & { href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className">) {
  const className = buttonClass(variant, size, full);
  const external = /^https?:\/\//.test(href) || href.endsWith(".pdf");
  return external ? (
    <a href={href} className={className} {...rest}>
      {children}
    </a>
  ) : (
    // Internal navigation needs no extra anchor attributes (target/rel are for external links).
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

/**
 * Actions: a real <button>. While `pending`, aria-disabled is used instead of `disabled`
 * so keyboard focus is not lost, and clicks are ignored.
 */
export function Button({
  variant,
  size,
  full,
  pending = false,
  children,
  onClick,
  ...rest
}: CommonProps & { pending?: boolean } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className">) {
  return (
    <button
      {...rest}
      className={buttonClass(variant, size, full)}
      aria-disabled={pending || undefined}
      onClick={(e) => (pending ? e.preventDefault() : onClick?.(e))}
    >
      {children}
    </button>
  );
}
