import Image from "next/image";
import type { ComponentProps, ReactNode } from "react";

/** Figure requires alt text; a missing alt fails the build (BR-06). */
function Figure({
  src,
  alt,
  width,
  height,
  caption,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: string;
}) {
  if (!alt || alt.trim().length < 5) throw new Error(`<Figure src="${src}"> needs meaningful alt text`);
  return (
    <figure>
      <Image src={src} alt={alt} width={width} height={height} sizes="(min-width: 768px) 70ch, 100vw" />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/** Scrolls inside its own focusable region so the page never scrolls sideways (design_guidelines §3.4). */
function Table(props: ComponentProps<"table">) {
  return (
    <div className="table-wrap" role="region" aria-label="Scrollable table" tabIndex={0}>
      <table {...props} />
    </div>
  );
}

function Pre(props: ComponentProps<"pre">) {
  return <pre {...props} tabIndex={0} />;
}

function Anchor({ href = "", children, ...rest }: ComponentProps<"a"> & { children?: ReactNode }) {
  const external = /^https?:\/\//.test(href);
  return (
    <a
      href={href}
      {...rest}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
      {external && <span className="sr-only"> (opens in a new tab)</span>}
    </a>
  );
}

export const mdxComponents = {
  Figure,
  table: Table,
  pre: Pre,
  a: Anchor,
  img: () => {
    throw new Error("Use <Figure src alt width height /> instead of a plain image so alt text is enforced.");
  },
};
