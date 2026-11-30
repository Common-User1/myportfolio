import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="page section">
      <div className="reading stack">
        <h1>Page not found</h1>
        <p className="lead">That link may be old or mistyped.</p>
        <div className="flex flex-wrap items-center gap-3">
          <ButtonLink href="/" variant="primary">
            Go to home
          </ButtonLink>
          <Link className="link" href="/projects">
            See projects
          </Link>
          <Link className="link" href="/contact">
            Contact me
          </Link>
        </div>
      </div>
    </div>
  );
}
