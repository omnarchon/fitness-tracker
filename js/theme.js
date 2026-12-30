/* Light / dark / auto theme. Loaded in <head> so the right colors apply before first paint. */
(function (root) {
  const KEY = "ft.theme";
  const mq = root.matchMedia ? root.matchMedia("(prefers-color-scheme: dark)") : null;
  function get() { try { return root.localStorage.getItem(KEY) || "auto"; } catch (e) { return "auto"; } }
  function isDark() { const t = get(); return t === "dark" || (t === "auto" && !!(mq && mq.matches)); }
  function apply() {
    const t = get(), el = root.document.documentElement;
    if (t === "light" || t === "dark") el.setAttribute("data-theme", t); else el.removeAttribute("data-theme");
    const m = root.document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", isDark() ? "#0e1126" : "#f2f5ff");
  }
  function set(t) { try { root.localStorage.setItem(KEY, t); } catch (e) { /* storage unavailable */ } apply(); }
  apply();
  if (mq && mq.addEventListener) mq.addEventListener("change", () => { if (get() === "auto") apply(); });
  root.addEventListener("DOMContentLoaded", apply);
  root.FT = Object.assign(root.FT || {}, { Theme: { get, set, apply, isDark } });
})(self);
