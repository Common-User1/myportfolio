import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 } as const;

/**
 * Share-preview card (LinkedIn, Messenger, X). Colors mirror the dark design tokens as literal
 * values because the image renderer cannot read CSS variables. Content comes from the profile,
 * so it can never drift from the site.
 */
export function renderShareImage(input: { name: string; headline: string; host: string; initials: string }) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#09090b",
          backgroundImage: "radial-gradient(900px 480px at 85% 0%, rgba(129,140,248,0.28), rgba(9,9,11,0) 70%)",
          color: "#fafafa",
          padding: "72px 84px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 20,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "linear-gradient(135deg, #818cf8, #a78bfa)",
              color: "#0b0b14",
              fontSize: 30,
              fontWeight: 700,
            }}
          >
            {input.initials}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 88, fontWeight: 700, lineHeight: 1.04, letterSpacing: -3 }}>{input.name}</div>
          <div style={{ marginTop: 26, fontSize: 38, lineHeight: 1.25, color: "#a1a1aa" }}>{input.headline}</div>
        </div>
        <div style={{ display: "flex", fontSize: 32, color: "#a5b4fc", fontWeight: 600 }}>{input.host}</div>
      </div>
    ),
    { ...OG_SIZE },
  );
}
