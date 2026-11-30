import { describe, expect, it } from "vitest";
import { ContactFieldsSchema, ContactInputSchema, sanitizeHeaderValue, toFieldErrors } from "@/domain/contact/contact.schema";

const valid = { name: "Alex Recruiter", email: "alex@example.com", message: "Hello, I would like to talk about an internship." };

describe("sanitizeHeaderValue", () => {
  it("strips CR, LF, and control characters (header injection)", () => {
    expect(sanitizeHeaderValue("Alex\r\nBcc: evil@example.com")).toBe("Alex Bcc: evil@example.com");
    expect(sanitizeHeaderValue("a\u0000b\u007fc")).toBe("a b c");
  });
});

describe("ContactFieldsSchema", () => {
  it("accepts valid input and trims", () => {
    const r = ContactFieldsSchema.safeParse({ ...valid, name: "  Alex  " });
    expect(r.success && r.data.name).toBe("Alex");
  });
  it.each([
    ["name too short", { ...valid, name: "A" }, "name"],
    ["name too long", { ...valid, name: "x".repeat(81) }, "name"],
    ["bad email", { ...valid, email: "not-an-email" }, "email"],
    ["email with newline", { ...valid, email: "a@example.com\nBcc: x@example.com" }, "email"],
    ["message too short", { ...valid, message: "short" }, "message"],
    ["message too long", { ...valid, message: "x".repeat(2001) }, "message"],
  ])("rejects %s", (_label, input, field) => {
    const r = ContactFieldsSchema.safeParse(input);
    expect(r.success).toBe(false);
    if (!r.success) expect(toFieldErrors(r.error)[field as "name"]).toBeTruthy();
  });
  it("accepts boundary lengths", () => {
    expect(ContactFieldsSchema.safeParse({ ...valid, name: "Al", message: "x".repeat(10) }).success).toBe(true);
    expect(ContactFieldsSchema.safeParse({ ...valid, name: "x".repeat(80), message: "x".repeat(2000) }).success).toBe(true);
  });
});

describe("ContactInputSchema", () => {
  it("requires a token and rejects unknown keys", () => {
    expect(ContactInputSchema.safeParse(valid).success).toBe(false);
    expect(ContactInputSchema.safeParse({ ...valid, turnstileToken: "t", extra: 1 }).success).toBe(false);
    expect(ContactInputSchema.safeParse({ ...valid, turnstileToken: "t", website: "" }).success).toBe(true);
  });
});

describe("missing fields give human messages", () => {
  it("never leaks library wording", () => {
    const r = ContactInputSchema.safeParse({});
    expect(r.success).toBe(false);
    if (!r.success) {
      const errors = toFieldErrors(r.error);
      expect(errors.turnstileToken).toBe("Complete the check");
      expect(errors.name).toMatch(/Enter your name/);
      expect(errors.email).toMatch(/name@example\.com/);
      expect(Object.values(errors).join(" ")).not.toMatch(/expected string|Invalid input/);
    }
  });
});
