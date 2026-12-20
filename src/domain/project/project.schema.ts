import { z } from "zod";
import { isoDate } from "../shared/dates";

const httpsUrl = z.url().refine((u) => u.startsWith("https://"), "Links must use https");

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const MAX_FEATURED = 3;

/** Frontmatter of one `content/projects/<slug>.mdx` file (see SYSTEM_DESIGN.md §3 and §4). */
export const ProjectFrontmatterSchema = z
  .strictObject({
    title: z.string().min(3).max(80),
    summary: z.string().min(20).max(160),
    role: z.string().min(2).max(80),
    period: z.strictObject({ start: isoDate, end: isoDate.optional() }),
    stack: z
      .array(z.string().min(1).max(30))
      .min(1)
      .max(15)
      .refine((items) => new Set(items.map((s) => s.toLowerCase())).size === items.length, {
        message: "Stack items must be unique (case-insensitive)",
      }),
    status: z.enum(["draft", "published", "archived"]),
    featured: z.boolean().default(false),
    order: z.number().int().min(1).max(MAX_FEATURED).optional(),
    links: z.strictObject({ repo: httpsUrl.optional(), demo: httpsUrl.optional() }).optional(),
    cover: z
      .strictObject({
        src: z.string().regex(/^\/projects\/[a-z0-9-]+\/[A-Za-z0-9._-]+$/, "Use /projects/<slug>/<file>"),
        alt: z.string().min(5).max(140),
        width: z.number().int().positive(),
        height: z.number().int().positive(),
      })
      .optional(),
    /** Short facts shown in the card's "Quick look" panel. */
    highlights: z.array(z.string().min(5).max(120)).min(1).max(5).optional(),
    publishedAt: isoDate.optional(),
  })
  .superRefine((p, ctx) => {
    if (p.period.end && p.period.end < p.period.start) {
      ctx.addIssue({ code: "custom", path: ["period", "end"], message: "End date cannot precede start date" });
    }
    if (p.featured && p.order === undefined) {
      ctx.addIssue({ code: "custom", path: ["order"], message: "Featured projects need an order (1 to 3)" });
    }
    if (!p.featured && p.order !== undefined) {
      ctx.addIssue({ code: "custom", path: ["order"], message: "Only featured projects have an order" });
    }
    if (p.featured && p.status !== "published") {
      ctx.addIssue({ code: "custom", path: ["featured"], message: "Only published projects can be featured" });
    }
    if (p.status === "published" && !p.publishedAt) {
      ctx.addIssue({ code: "custom", path: ["publishedAt"], message: "Published projects need publishedAt" });
    }
  });

export type ProjectFrontmatter = z.infer<typeof ProjectFrontmatterSchema>;

/** A loaded project: validated frontmatter plus the slug (from the filename) and MDX body. */
export type Project = ProjectFrontmatter & { slug: string; body: string };
