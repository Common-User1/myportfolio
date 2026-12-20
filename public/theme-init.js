// Runs before first paint: dark is the default, so apply a saved "light" choice now (no flash),
// and mark the page as JavaScript-enabled so scroll-reveal styles apply only when they can finish.
document.documentElement.classList.add("js");
try {
  if (localStorage.getItem("theme") === "light") document.documentElement.dataset.theme = "light";
} catch {}
