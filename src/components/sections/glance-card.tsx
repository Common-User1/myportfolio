import type { GlanceFact } from "@/lib/glance";
import { LiveClock } from "./live-clock";

/** The facts a recruiter wants in ten seconds. Rendered as a description list. */
export function GlanceCard({ facts, labelledBy }: { facts: GlanceFact[]; labelledBy?: string }) {
  return (
    <div className="glance">
      <div className="glance-head" aria-hidden="true">
        <i />
        <i />
        <i />
        <span>at-a-glance</span>
      </div>
      <dl className="glance-list" aria-labelledby={labelledBy}>
        {facts.map((f) => (
          <div key={f.label} className="glance-item">
            <dt>{f.label}</dt>
            <dd className={f.accent ? "accent" : undefined}>
              {f.clock ? (
                <LiveClock timeZone={f.clock.timeZone} place={f.value} />
              ) : f.href ? (
                <a className="link" href={f.href}>
                  {f.value}
                </a>
              ) : (
                f.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
