"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

/** Never shows stack traces or internal messages. */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="page section">
      <div className="reading stack">
        <h1 ref={heading} tabIndex={-1}>
          Something went wrong
        </h1>
        <p className="lead">The page could not be shown. Trying again often fixes it.</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="primary" onClick={() => reset()}>
            Try again
          </Button>
          <Link className="link" href="/">
            Go to home
          </Link>
        </div>
      </div>
    </div>
  );
}
