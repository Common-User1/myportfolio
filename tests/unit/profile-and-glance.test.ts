import { describe, expect, it } from "vitest";
import { ProfileSchema } from "@/domain/profile/profile.schema";
import { buildGlanceFacts } from "@/lib/glance";
import { splitTagline } from "@/lib/tagline";

const base = {
  name: "Michael John Felices",
  headline: "Aspiring Web Developer",
  bio: "A biography that is comfortably longer than fifty characters in total length.",
  email: "me@example.com",
};

describe("ProfileSchema hero fields", () => {
  it("accepts the optional tagline, highlight, intro, and availability", () => {
    const r = ProfileSchema.safeParse({
      ...base,
      tagline: "Aspiring web developer building practical tools.",
      taglineHighlight: "practical tools",
      intro: "A short introduction that is long enough to pass the minimum length rule.",
      availability: "Looking for an internship starting April 2027",
    });
    expect(r.success).toBe(true);
  });
  it("rejects a highlight that is not in the tagline", () => {
    const r = ProfileSchema.safeParse({ ...base, tagline: "Aspiring web developer.", taglineHighlight: "something else" });
    expect(r.success).toBe(false);
  });
  it("rejects a highlight without a tagline", () => {
    expect(ProfileSchema.safeParse({ ...base, taglineHighlight: "practical" }).success).toBe(false);
  });
  it("rejects an over-long intro (the long bio belongs on About)", () => {
    expect(ProfileSchema.safeParse({ ...base, intro: "x".repeat(261) }).success).toBe(false);
  });
});

describe("splitTagline", () => {
  it("splits around the highlight", () => {
    expect(splitTagline("Building practical tools.", "practical tools")).toEqual({ before: "Building ", highlight: "practical tools", after: "." });
  });
  it("emphasizes nothing without a usable highlight", () => {
    expect(splitTagline("Hello there", undefined).highlight).toBe("");
    expect(splitTagline("Hello there", "missing").highlight).toBe("");
  });
});

describe("buildGlanceFacts", () => {
  const profile = ProfileSchema.parse({ ...base, availability: "Looking for an internship starting April 2027" });
  it("builds facts from education, availability, skills, and email in order", () => {
    const facts = buildGlanceFacts({
      profile,
      skills: [{ category: "Languages", items: ["HTML", "CSS", "JavaScript"] }],
      education: [{ institution: "Northwest Samar State University", program: "BS Computer Science", start: "2024-08-01" }],
    });
    expect(facts.map((f) => f.label)).toEqual(["Studying", "School", "Availability", "Works with", "Contact"]);
    expect(facts.find((f) => f.label === "Works with")?.value).toBe("HTML, CSS, JavaScript");
    expect(facts.find((f) => f.label === "Contact")?.href).toBe("mailto:me@example.com");
    expect(facts.find((f) => f.label === "Availability")?.accent).toBe(true);
  });
  it("omits rows whose data is missing and never invents values", () => {
    const facts = buildGlanceFacts({ profile: ProfileSchema.parse(base), skills: [], education: [] });
    expect(facts.map((f) => f.label)).toEqual(["Contact"]);
  });
  it("uses the most recent education entry and de-duplicates skills", () => {
    const facts = buildGlanceFacts({
      profile,
      skills: [
        { category: "A", items: ["HTML"] },
        { category: "B", items: ["HTML", "CSS"] },
      ],
      education: [
        { institution: "Old School", program: "Old Program", start: "2018-06-01" },
        { institution: "New School", program: "New Program", start: "2024-08-01" },
      ],
    });
    expect(facts.find((f) => f.label === "School")?.value).toBe("New School");
    expect(facts.find((f) => f.label === "Works with")?.value).toBe("HTML, CSS");
  });
});

import { initials } from "@/lib/initials";
describe("initials", () => {
  it("uses the first and last initial", () => {
    expect(initials("Michael John Felices")).toBe("MF");
    expect(initials("  Ada  ")).toBe("A");
    expect(initials("")).toBe("");
  });
});
