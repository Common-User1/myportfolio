import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { validateRedirects } from "@/domain/profile/profile.schema";
import { createFsContentRepository, ContentError } from "@/server/infrastructure/content/fs-content-repository";
import { createContentQueries } from "@/server/application/use-cases/content-queries";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "content-"));
  await mkdir(path.join(root, "content", "projects"), { recursive: true });
  await mkdir(path.join(root, "content", "data"), { recursive: true });
});
afterEach(() => rm(root, { recursive: true, force: true }));

const fm = (extra = "") => `---
title: Example Project
summary: A summary that is comfortably long enough to pass.
role: Developer
period:
  start: 2026-01-10
stack: [HTML, CSS]
status: published
publishedAt: 2026-02-01
${extra}---
Body text.
`;
const write = (name: string, text: string) => writeFile(path.join(root, "content", "projects", name), text);

describe("fs content repository", () => {
  it("loads valid projects and derives the slug from the filename", async () => {
    await write("example-project.mdx", fm());
    const [p] = await createFsContentRepository(root).listProjects();
    expect(p?.slug).toBe("example-project");
    expect(p?.period.start).toBe("2026-01-10"); // unquoted YAML date normalized
  });

  it("returns no projects (not an error) when the folder is empty", async () => {
    expect(await createFsContentRepository(root).listProjects()).toEqual([]);
  });

  it("fails with the file and field named when content is invalid", async () => {
    await write("bad-project.mdx", fm().replace("role: Developer\n", ""));
    await expect(createFsContentRepository(root).listProjects()).rejects.toThrow(/bad-project\.mdx[\s\S]*role/);
  });

  it("rejects an empty body and unknown frontmatter fields", async () => {
    await write("empty-body.mdx", fm().replace("Body text.\n", ""));
    await expect(createFsContentRepository(root).listProjects()).rejects.toThrow(/body must not be empty/);
    await write("unknown-field.mdx", fm("surprise: true\n"));
    await rm(path.join(root, "content", "projects", "empty-body.mdx"));
    await expect(createFsContentRepository(root).listProjects()).rejects.toThrow(/unknown-field\.mdx/);
  });

  it("requires profile.yaml and tolerates missing optional files", async () => {
    await expect(createFsContentRepository(root).getProfile()).rejects.toBeInstanceOf(ContentError);
    await writeFile(
      path.join(root, "content", "data", "profile.yaml"),
      "name: Michael John Felices\nheadline: Student developer\nbio: This is a biography that is definitely longer than fifty characters.\nemail: me@example.com\n",
    );
    const site = await createFsContentRepository(root).getProfile();
    expect(site.skills).toEqual([]);
    expect(site.experience).toEqual([]);
  });
});

describe("content queries", () => {
  it("treats drafts and unknown slugs identically (null) and exposes archived with a flag", async () => {
    await write("live-one.mdx", fm());
    await write("draft-one.mdx", fm().replace("status: published", "status: draft").replace("publishedAt: 2026-02-01\n", ""));
    await write("old-one.mdx", fm().replace("status: published", "status: archived"));
    const q = createContentQueries(createFsContentRepository(root));
    expect(await q.getProject("draft-one")).toBeNull();
    expect(await q.getProject("does-not-exist")).toBeNull();
    expect((await q.getProject("old-one"))?.archived).toBe(true);
    expect((await q.getProject("live-one"))?.archived).toBe(false);
    expect((await q.getRoutableSlugs()).sort()).toEqual(["live-one", "old-one"]);
    expect((await q.getPublishedProjects()).map((p) => p.slug)).toEqual(["live-one"]);
  });
  it("a single project has no previous or next", async () => {
    await write("only-one.mdx", fm());
    const view = await createContentQueries(createFsContentRepository(root)).getProject("only-one");
    expect(view?.previous).toBeNull();
    expect(view?.next).toBeNull();
  });
});

describe("validateRedirects", () => {
  it("flags duplicates, self-redirects, and chains", () => {
    const r = (from: string, to: string) => ({ from, to, permanent: true });
    expect(validateRedirects([r("/a", "/b"), r("/a", "/c")]).join()).toMatch(/duplicate/);
    expect(validateRedirects([r("/a", "/a")]).join()).toMatch(/itself/);
    expect(validateRedirects([r("/a", "/b"), r("/b", "/c")]).join()).toMatch(/chains/);
    expect(validateRedirects([r("/a", "/b")])).toEqual([]);
  });
});
