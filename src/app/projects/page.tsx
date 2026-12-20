import type { Metadata } from "next";
import Link from "next/link";
import { ProjectGrid } from "@/components/sections/project-card";
import { EmptyState } from "@/components/ui/empty-state";
import { getContent } from "@/server/container";

export const metadata: Metadata = {
  title: "Projects",
  description: "Projects I have built, with the problem, my role, and what I used.",
};

export default async function ProjectsPage() {
  const projects = await getContent().getPublishedProjects();
  return (
    <div className="page section" style={{ paddingTop: "var(--space-10)" }}>
      <div className="reading stack">
        <h1>Projects</h1>
        <p className="lead">Things I have built, with the problem each one solves and what I used.</p>
      </div>
      <div className="mt-8">
        {projects.length > 0 ? (
          <ProjectGrid projects={projects} headingLevel={2} />
        ) : (
          <EmptyState title="Projects are on the way">
            <p>Nothing is published yet.</p>
            <Link className="link" href="/contact">
              Contact me
            </Link>
          </EmptyState>
        )}
      </div>
      {projects.length > 0 && (
        <p className="mt-10">
          Want to talk about any of these?{" "}
          <Link className="link" href="/contact">
            Contact me
          </Link>
          .
        </p>
      )}
    </div>
  );
}
