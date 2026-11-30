import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 } as const;

/**
 * Share-preview card (LinkedIn, Messenger, X). Colors mirror the design tokens as literal
 * values because the image renderer cannot read CSS variables. Content comes from the profile,
 * so it can never drift from the site.
 */
export function renderShareImage(input: { name: string; headline: string; host: string }) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#fafaf9",
          color: "#1c1917",
          padding: "72px 80px",
          borderLeft: "24px solid #1d4ed8",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>{input.name}</div>
          <div style={{ marginTop: 28, fontSize: 38, lineHeight: 1.25, color: "#57534e" }}>
            {input.headline}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 32, color: "#1d4ed8", fontWeight: 600 }}>{input.host}</div>
      </div>
    ),
    { ...OG_SIZE },
  );
}
