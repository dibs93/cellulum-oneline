(function () {
  const KEY = "oneline_theme";
  const btn = document.getElementById("btn-theme");
  function apply(t) {
    const mode = t === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", mode);
    if (btn) btn.textContent = mode === "dark" ? "☀️" : "🌙";
    try {
      localStorage.setItem(KEY, mode);
    } catch (_) {}
  }
  let saved = "dark";
  try {
    saved = localStorage.getItem(KEY) || "dark";
  } catch (_) {}
  apply(saved);
  if (btn) {
    btn.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") || "dark";
      apply(cur === "dark" ? "light" : "dark");
    });
  }
})();
