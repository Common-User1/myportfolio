import { describe, expect, it } from "vitest";
import { selectHomeProjects, selectPublished, validateCollection } from "@/domain/project/project.rules";
import { ProjectFrontmatterSchema, type Project } from "@/domain/project/project.schema";

function project(slug: string, over: Partial<Project> = {}): Project {
  return {
    slug, body: "body", title: `Title ${slug}`, summary: "A summary that is long enough to pass.", role: "Developer",
    period: { start: "2026-01-01" }, stack: ["TypeScript"], status: "published", featured: false, publishedAt: "2026-02-01", ...over,
  };
}

describe("selection rules", () => {
  it("never exposes drafts or archived projects in lists", () => {
    const list = [project("a-one"), project("b-two", { status: "draft", publishedAt: undefined }), project("c-three", { status: "archived" })];
    expect(selectPublished(list).map((p) => p.slug)).toEqual(["a-one"]);
  });
  it("home: featured in order first, then newest; never pads", () => {
    const list = [
      project("old-one", { publishedAt: "2026-01-01" }),
      project("new-one", { publishedAt: "2026-05-01" }),
      project("feat-b", { featured: true, order: 2 }),
      project("feat-a", { featured: true, order: 1 }),
    ];
    expect(selectHomeProjects(list).map((p) => p.slug)).toEqual(["feat-a", "feat-b", "new-one"]);
    expect(selectHomeProjects([project("only-one")])).toHaveLength(1);
    expect(selectHomeProjects([])).toEqual([]);
  });
});

describe("validateCollection", () => {
  it("flags duplicates, too many featured, and duplicate orders", () => {
    const dup = validateCollection([project("same-one"), project("same-one")]);
    expect(dup.join()).toMatch(/duplicate slug/);
    const feats = ["a-a", "b-b", "c-c", "d-d"].map((s, i) => project(s, { featured: true, order: ((i % 3) + 1) as 1 | 2 | 3 }));
    const problems = validateCollection(feats).join("\n");
    expect(problems).toMatch(/More than 3 featured/);
    expect(problems).toMatch(/Featured order/);
  });
  it("accepts a valid set", () => {
    expect(validateCollection([project("one-a"), project("two-b")])).toEqual([]);
  });
});

describe("ProjectFrontmatterSchema", () => {
  const base = {
    title: "Grade Checker", summary: "A summary that is long enough to pass.", role: "Developer",
    period: { start: "2026-01-01" }, stack: ["HTML"], status: "published", publishedAt: "2026-02-01",
  };
  const fails = (over: object) => ProjectFrontmatterSchema.safeParse({ ...base, ...over }).success === false;

  it("accepts a minimal valid project and normalizes YAML dates", () => {
    expect(ProjectFrontmatterSchema.safeParse(base).success).toBe(true);
    const r = ProjectFrontmatterSchema.safeParse({ ...base, period: { start: new Date("2026-03-04T00:00:00Z") } });
    expect(r.success && r.data.period.start).toBe("2026-03-04");
  });
  it("enforces the content rules", () => {
    expect(fails({ period: { start: "2026-05-01", end: "2026-04-01" } })).toBe(true);
    expect(fails({ featured: true })).toBe(true); // featured needs an order
    expect(fails({ order: 1 })).toBe(true); // order without featured
    expect(fails({ featured: true, order: 4 })).toBe(true);
    expect(fails({ featured: true, order: 1, status: "draft" })).toBe(true);
    expect(fails({ publishedAt: undefined })).toBe(true);
    expect(fails({ stack: ["HTML", "html"] })).toBe(true);
    expect(fails({ links: { repo: "http://insecure.example" } })).toBe(true);
    expect(fails({ cover: { src: "/projects/x/c.png", alt: "no", width: 10, height: 10 } })).toBe(true); // alt too short
    expect(fails({ unknownField: true })).toBe(true);
  });
});
