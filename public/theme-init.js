// Dark is the default. Apply a saved "light" choice before first paint so there is no flash.
try {
  if (localStorage.getItem("theme") === "light") document.documentElement.dataset.theme = "light";
} catch {}
