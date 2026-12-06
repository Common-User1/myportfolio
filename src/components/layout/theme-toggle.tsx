"use client";

import { useState, useSyncExternalStore } from "react";
import { MoonIcon, SunIcon } from "./icons";

type Theme = "dark" | "light";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};
/** Dark is the default for everyone; only an explicit "light" choice is stored. */
function read(): Theme {
  try {
    return localStorage.getItem("theme") === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}
function write(theme: Theme) {
  try {
    if (theme === "dark") localStorage.removeItem("theme");
    else localStorage.setItem("theme", "light");
  } catch {
    /* storage unavailable: the choice still applies for this page view */
  }
  if (theme === "dark") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = "light";
  listeners.forEach((l) => l());
}

/** One theme state for the whole site: the stored value, read through an external store. */
export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => "dark" as Theme);
  const [announcement, setAnnouncement] = useState("");
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <>
      <button
        type="button"
        className="icon-btn"
        aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
        onClick={() => {
          write(next);
          setAnnouncement(next === "dark" ? "Dark theme" : "Light theme");
        }}
      >
        {theme === "dark" ? <SunIcon /> : <MoonIcon />}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </>
  );
}
