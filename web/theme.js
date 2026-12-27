// Synchronous, same-origin script: apply the preference before CSS without inline JS.
(() => {
  const key = "bee-atlas-theme";
  const meta = document.querySelector('meta[name="color-scheme"]');
  function apply(value) {
    const fixed = value === "light" || value === "dark";
    meta.content = fixed ? value : "light dark";
    document.documentElement.dataset.theme = fixed ? value : "system";
    const select = document.getElementById("theme");
    if (select) select.value = document.documentElement.dataset.theme;
  }
  let saved;
  try {
    saved = localStorage.getItem(key);
  } catch {}
  apply(saved);
  window.addEventListener("storage", (event) => {
    if (event.key === key || event.key === null) apply(event.newValue);
  });
  document.addEventListener("DOMContentLoaded", () => {
    const select = document.getElementById("theme");
    select.value = document.documentElement.dataset.theme;
    select.addEventListener("change", () => {
      apply(select.value);
      try {
        if (select.value === "system") localStorage.removeItem(key);
        else localStorage.setItem(key, select.value);
      } catch {
        /* Theme still applies within this page. */
      }
    });
  });
})();
