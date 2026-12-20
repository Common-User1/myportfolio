import type { Education, Profile, Skills } from "@/domain/profile/profile.schema";

export type GlanceFact = { label: string; value: string; href?: string; accent?: boolean; clock?: { timeZone: string } };

/**
 * The "at a glance" facts a recruiter scans first. Built only from existing content, and every
 * row is omitted when its data is missing, so nothing is ever invented or left blank.
 */
export function buildGlanceFacts(input: { profile: Profile; skills: Skills; education: Education }): GlanceFact[] {
  const { profile, skills, education } = input;
  const facts: GlanceFact[] = [];

  const current = [...education].sort((a, b) => b.start.localeCompare(a.start))[0];
  if (current) {
    facts.push({ label: "Studying", value: current.program });
    facts.push({ label: "School", value: current.institution });
  }
  if (profile.availability) facts.push({ label: "Availability", value: profile.availability, accent: true });

  const tools = [...new Set(skills.flatMap((group) => group.items))];
  if (tools.length > 0) facts.push({ label: "Works with", value: tools.join(", ") });

  if (profile.timezone) {
    facts.push({ label: "Local time", value: profile.location ?? profile.timezone, clock: { timeZone: profile.timezone } });
  } else if (profile.location) {
    facts.push({ label: "Based in", value: profile.location });
  }
  facts.push({ label: "Contact", value: profile.email, href: `mailto:${profile.email}` });
  return facts;
}
