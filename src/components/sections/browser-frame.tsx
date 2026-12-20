import Image from "next/image";
import type { Project } from "@/domain/project/project.schema";

/** "https://common-user1.github.io/Grade-checker/" -> "common-user1.github.io/Grade-checker" */
export function displayUrl(url: string | undefined): string {
  if (!url) return "";
  try {
    const u = new URL(url);
    return `${u.host}${u.pathname}`.replace(/\/$/, "");
  } catch {
    return "";
  }
}

/** A project's cover inside a browser-style frame. Returns nothing when there is no cover. */
export function BrowserFrame({ project, priority = false, sizes }: { project: Project; priority?: boolean; sizes: string }) {
  if (!project.cover) return null;
  const url = displayUrl(project.links?.demo);
  return (
    <div className="frame">
      <div className="frame-bar" aria-hidden="true">
        <i />
        <i />
        <i />
        {url && <span className="frame-url">{url}</span>}
      </div>
      <Image
        src={project.cover.src}
        alt={project.cover.alt}
        width={project.cover.width}
        height={project.cover.height}
        priority={priority}
        sizes={sizes}
      />
    </div>
  );
}
