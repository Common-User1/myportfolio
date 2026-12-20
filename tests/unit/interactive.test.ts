import { describe, expect, it } from "vitest";
import { ProfileSchema } from "@/domain/profile/profile.schema";
import { ProjectFrontmatterSchema } from "@/domain/project/project.schema";
import { describeDifference, formatDate, formatTime, utcLabel, zoneOffsetMinutes } from "@/lib/clock";
import { buildGlanceFacts } from "@/lib/glance";
import { initialTypingState, nextTyping, TIMING, visibleText, waitBefore } from "@/lib/typing";

describe("typing state machine", () => {
  const roles = ["ab", "cde"];

  it("starts with the first role fully typed (what the server renders)", () => {
    const s = initialTypingState(roles);
    expect(visibleText(s, roles)).toBe("ab");
    expect(s.phase).toBe("holding");
    expect(waitBefore(s)).toBe(TIMING.hold);
  });

  it("holds, erases, then types the next role, and wraps around", () => {
    let s = initialTypingState(roles);
    const seen: string[] = [visibleText(s, roles)];
    for (let i = 0; i < 14; i++) {
      s = nextTyping(s, roles);
      seen.push(visibleText(s, roles));
    }
    expect(seen).toEqual(["ab", "ab", "a", "", "c", "cd", "cde", "cde", "cd", "c", "", "a", "ab", "ab", "a"]);
  });

  it("pauses briefly on an empty line before typing, and uses the erase and type speeds", () => {
    expect(waitBefore({ roleIndex: 0, chars: 0, phase: "typing" })).toBe(TIMING.pause);
    expect(waitBefore({ roleIndex: 0, chars: 2, phase: "typing" })).toBe(TIMING.type);
    expect(waitBefore({ roleIndex: 0, chars: 2, phase: "deleting" })).toBe(TIMING.erase);
  });
});

describe("clock helpers", () => {
  const moment = new Date("2026-12-06T14:05:09Z");
  it("formats the time and date in a given zone", () => {
    expect(formatTime(moment, "Asia/Manila")).toBe("10:05:09 PM");
    expect(formatDate(moment, "Asia/Manila")).toBe("Sun, Dec 6");
    expect(formatTime(moment, "America/Los_Angeles")).toBe("6:05:09 AM");
  });
  it("reads zone offsets, including half hours and daylight saving", () => {
    expect(zoneOffsetMinutes(moment, "Asia/Manila")).toBe(480);
    expect(zoneOffsetMinutes(moment, "Asia/Kolkata")).toBe(330);
    expect(zoneOffsetMinutes(moment, "America/Los_Angeles")).toBe(-480);
    expect(zoneOffsetMinutes(new Date("2026-07-06T14:05:09Z"), "America/Los_Angeles")).toBe(-420);
    expect(zoneOffsetMinutes(moment, "UTC")).toBe(0);
  });
  it("labels offsets", () => {
    expect(utcLabel(480)).toBe("UTC+8");
    expect(utcLabel(-300)).toBe("UTC-5");
    expect(utcLabel(330)).toBe("UTC+5:30");
  });
  it("describes how the owner's time compares with the visitor's", () => {
    expect(describeDifference(480, -480)).toBe("16 hours ahead of you");
    expect(describeDifference(480, 540)).toBe("1 hour behind you");
    expect(describeDifference(480, 480)).toBe("Same time as you");
    expect(describeDifference(480, 330)).toBe("2.5 hours ahead of you");
  });
});

const base = {
  name: "Michael John Felices",
  headline: "Aspiring Web Developer",
  bio: "A biography that is comfortably longer than fifty characters in total length.",
  email: "me@example.com",
};

describe("profile fields for the interactive features", () => {
  it("accepts roles, a valid time zone, and a photo with alt text", () => {
    const r = ProfileSchema.safeParse({
      ...base,
      roles: ["Aspiring web developer", "BS Computer Science student"],
      timezone: "Asia/Manila",
      photo: { src: "/profile/photo.jpg", alt: "Portrait of Michael John Felices", width: 1200, height: 1500 },
    });
    expect(r.success).toBe(true);
  });
  it("rejects an unknown time zone", () => {
    expect(ProfileSchema.safeParse({ ...base, timezone: "Mars/Olympus" }).success).toBe(false);
  });
  it("rejects a photo without meaningful alt text or outside public/", () => {
    const photo = { src: "/profile/photo.jpg", alt: "x", width: 10, height: 10 };
    expect(ProfileSchema.safeParse({ ...base, photo }).success).toBe(false);
    expect(ProfileSchema.safeParse({ ...base, photo: { ...photo, alt: "A real description", src: "../secret.jpg" } }).success).toBe(false);
    expect(ProfileSchema.safeParse({ ...base, photo: { ...photo, alt: "A real description", src: "https://x.test/a.jpg" } }).success).toBe(false);
  });
});

describe("project highlights", () => {
  const project = {
    title: "Grade Checker", summary: "A summary that is long enough to pass the rule.", role: "Developer",
    period: { start: "2026-01-01" }, stack: ["HTML"], status: "published", publishedAt: "2026-02-01",
  };
  it("accepts one to five short highlights", () => {
    expect(ProjectFrontmatterSchema.safeParse({ ...project, highlights: ["Separate rules for each level"] }).success).toBe(true);
    expect(ProjectFrontmatterSchema.safeParse({ ...project, highlights: [] }).success).toBe(false);
    expect(ProjectFrontmatterSchema.safeParse({ ...project, highlights: Array(6).fill("A valid highlight") }).success).toBe(false);
    expect(ProjectFrontmatterSchema.safeParse({ ...project, highlights: ["x".repeat(121)] }).success).toBe(false);
  });
});

describe("glance facts with a time zone", () => {
  it("adds a clock row only when a time zone is set, using the location as the place", () => {
    const withZone = ProfileSchema.parse({ ...base, timezone: "Asia/Manila", location: "Philippines" });
    const facts = buildGlanceFacts({ profile: withZone, skills: [], education: [] });
    const clock = facts.find((f) => f.label === "Local time");
    expect(clock?.value).toBe("Philippines");
    expect(clock?.clock?.timeZone).toBe("Asia/Manila");
    expect(buildGlanceFacts({ profile: ProfileSchema.parse(base), skills: [], education: [] }).some((f) => f.clock)).toBe(false);
  });
  it("shows a plain location row when there is a location but no time zone", () => {
    const facts = buildGlanceFacts({ profile: ProfileSchema.parse({ ...base, location: "Philippines" }), skills: [], education: [] });
    expect(facts.find((f) => f.label === "Based in")?.value).toBe("Philippines");
  });
});
