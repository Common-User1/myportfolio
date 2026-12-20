"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronIcon } from "../layout/icons";

type Props = {
  title: string;
  role: string;
  period: string;
  highlights?: string[] | undefined;
  links?: { demo?: string | undefined; repo?: string | undefined } | undefined;
  /** Rendered beside the button (the "Read the case study" cue). */
  children?: ReactNode;
};

/**
 * A disclosure, not a hover trick: a real button toggles extra project facts, so it works with a
 * keyboard, a screen reader, and touch. Closed content is `inert` (unfocusable and hidden from
 * assistive technology). The controls sit above the card's stretched link.
 */
export function QuickLook({ title, role, period, highlights, links, children }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div className="quick">
      <div className="card-actions">
        <button type="button" className="quick-btn" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)}>
          Quick look<span className="sr-only"> at {title}</span>
          <ChevronIcon />
        </button>
        {children}
      </div>
      <div id={panelId} className="quick-panel" data-open={open} inert={!open}>
        <div className="quick-inner">
          <div className="quick-content">
            <dl className="quick-facts">
              <div>
                <dt>Role</dt>
                <dd>{role}</dd>
              </div>
              <div>
                <dt>Period</dt>
                <dd>{period}</dd>
              </div>
            </dl>
            {highlights && highlights.length > 0 && (
              <ul className="quick-list">
                {highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            )}
            {links && (links.demo || links.repo) && (
              <div className="quick-links">
                {links.demo && (
                  <a className="btn btn-secondary btn-sm" href={links.demo} target="_blank" rel="noopener noreferrer">
                    Live demo<span className="sr-only"> (opens in a new tab)</span>
                  </a>
                )}
                {links.repo && (
                  <a className="btn btn-secondary btn-sm" href={links.repo} target="_blank" rel="noopener noreferrer">
                    View source<span className="sr-only"> (opens in a new tab)</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
