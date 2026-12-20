import { z } from "zod";
import { isoDate } from "../shared/dates";

const httpsUrl = z.url().refine((u) => u.startsWith("https://"), "Links must use https");

export const ProfileSchema = z
  .strictObject({
    name: z.string().min(2).max(80),
    /** Used for the page title and search results. */
    headline: z.string().min(5).max(100),
    /** Optional statement for the Home hero; falls back to the headline. */
    tagline: z.string().min(10).max(90).optional(),
    /** A phrase inside the tagline to emphasize with the accent gradient. */
    taglineHighlight: z.string().min(2).max(60).optional(),
    /** Short paragraph under the hero statement (the long `bio` belongs on About). */
    intro: z.string().min(40).max(260).optional(),
    /** Roles that the hero types out in turn, for example "Aspiring web developer". Two or more animate. */
    roles: z.array(z.string().min(3).max(60)).min(1).max(5).optional(),
    /** IANA time zone (for example "Asia/Manila"). When set, a live clock shows your local time. */
    timezone: z.string().min(3).max(60).optional(),
    /** Portrait shown in the hero and on About. Alt text is required; the file lives under public/. */
    photo: z
      .strictObject({
        src: z.string().regex(/^\/[A-Za-z0-9._\-/]+\.(jpg|jpeg|png|webp|avif)$/i, "Use a path under public/, for example /profile/photo.jpg"),
        alt: z.string().min(5).max(140),
        width: z.number().int().positive(),
        height: z.number().int().positive(),
      })
      .optional(),
    bio: z.string().min(50).max(600),
    location: z.string().max(80).optional(),
    /** What you are looking for, for example an internship and when. */
    availability: z.string().max(100).optional(),
    email: z.email().max(254),
    socials: z.array(z.strictObject({ label: z.string().min(2).max(40), url: httpsUrl })).max(10).default([]),
    /** Required (by the content validator) whenever public/resume.pdf exists. */
    resumeUpdatedAt: isoDate.optional(),
  })
  .superRefine((p, ctx) => {
    if (p.taglineHighlight && !(p.tagline ?? "").includes(p.taglineHighlight)) {
      ctx.addIssue({ code: "custom", path: ["taglineHighlight"], message: "Must be a phrase that appears in the tagline" });
    }
    if (p.timezone) {
      try {
        new Intl.DateTimeFormat("en", { timeZone: p.timezone });
      } catch {
        ctx.addIssue({ code: "custom", path: ["timezone"], message: "Use an IANA time zone such as Asia/Manila" });
      }
    }
  });
export type Profile = z.infer<typeof ProfileSchema>;

export const SkillsSchema = z
  .array(
    z.strictObject({
      category: z.string().min(2).max(40),
      items: z.array(z.string().min(1).max(30)).min(1).max(20),
    }),
  )
  .default([]);
export type Skills = z.infer<typeof SkillsSchema>;

const period = { start: isoDate, end: isoDate.optional() };
const periodOk = (v: { start: string; end?: string | undefined }) => !v.end || v.end >= v.start;

export const ExperienceSchema = z
  .array(
    z
      .strictObject({
        organization: z.string().min(2).max(100),
        title: z.string().min(2).max(100),
        ...period,
        highlights: z.array(z.string().min(5).max(200)).min(1).max(6),
      })
      .refine(periodOk, { message: "End date cannot precede start date", path: ["end"] }),
  )
  .default([]);
export type Experience = z.infer<typeof ExperienceSchema>;

export const EducationSchema = z
  .array(
    z
      .strictObject({
        institution: z.string().min(2).max(120),
        program: z.string().min(2).max(120),
        ...period,
        notes: z.string().max(300).optional(),
      })
      .refine(periodOk, { message: "End date cannot precede start date", path: ["end"] }),
  )
  .default([]);
export type Education = z.infer<typeof EducationSchema>;

export const RedirectsSchema = z
  .array(
    z.strictObject({
      from: z.string().regex(/^\/\S*$/, "Must start with /"),
      to: z.string().refine((v) => /^\/\S*$/.test(v) || v.startsWith("https://"), "Path or https URL"),
      permanent: z.boolean().default(true),
    }),
  )
  .default([]);
export type Redirect = z.infer<typeof RedirectsSchema>[number];

export type SiteProfile = {
  profile: Profile;
  skills: Skills;
  experience: Experience;
  education: Education;
};

/** BR-12: no self-redirects, duplicates, or chains/loops. */
export function validateRedirects(redirects: readonly Redirect[]): string[] {
  const problems: string[] = [];
  const froms = new Map(redirects.map((r) => [r.from, r.to]));
  const seen = new Set<string>();
  for (const r of redirects) {
    if (seen.has(r.from)) problems.push(`${r.from}: duplicate redirect source`);
    seen.add(r.from);
    if (r.from === r.to) problems.push(`${r.from}: redirects to itself`);
    if (froms.has(r.to)) problems.push(`${r.from}: chains through ${r.to} (point directly at the final path)`);
  }
  return problems;
}
