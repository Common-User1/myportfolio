import type { Metadata } from "next";
import { getContent } from "@/server/container";

export const metadata: Metadata = { title: "Privacy", description: "What this site does and does not collect." };

export default async function PrivacyPage() {
  const { profile } = await getContent().getProfile();
  return (
    <div className="page section">
      <div className="reading prose">
        <h1>Privacy</h1>
        <p>This is a personal portfolio. It collects as little as possible.</p>

        <h2>What I collect</h2>
        <ul>
          <li>
            <strong>Contact messages.</strong> If you use the contact form, your name, email address, and message are
            sent to me by email. I do not store them anywhere else on this site.
          </li>
          <li>
            <strong>Accounts and cookies.</strong> There are no accounts. The site does not set cookies.
          </li>
          <li>
            <strong>Theme choice.</strong> If you change between light and dark mode, that choice is saved in your own
            browser only. It is never sent to me.
          </li>
          <li>
            <strong>Analytics.</strong> The site does not currently use analytics. If that changes, this page will say
            so.
          </li>
        </ul>

        <h2>Services involved</h2>
        <p>
          Sending a message involves an email delivery service and a bot-check service (Cloudflare Turnstile) that
          confirms the form is being used by a person. The site is also served by a hosting provider, which may keep
          short-lived technical logs such as IP addresses.
        </p>

        <h2>Asking me to delete a message</h2>
        <p>
          Write to{" "}
          <a href={`mailto:${profile.email}`}>{profile.email}</a> and I will delete the emails I have from you.
        </p>

        <p className="muted">Last updated: 29 November 2026.</p>
      </div>
    </div>
  );
}
