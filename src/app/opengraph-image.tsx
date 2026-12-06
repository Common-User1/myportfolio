import { initials } from "@/lib/initials";
import { OG_SIZE, renderShareImage } from "@/lib/og-image";
import { siteUrl } from "@/lib/seo";
import { getContent } from "@/server/container";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Michael John Felices, portfolio";

export default async function Image() {
  const { profile } = await getContent().getProfile();
  return renderShareImage({
    name: profile.name,
    headline: profile.headline,
    host: new URL(siteUrl()).host,
    initials: initials(profile.name),
  });
}
