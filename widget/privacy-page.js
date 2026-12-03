(function () {
  var p = new URLSearchParams(location.search).get("lang");
  var saved = null; try { saved = localStorage.getItem("cathay-ta-lang"); } catch (e) {}
  function set(l) {
    if (["vi", "zh", "en"].indexOf(l) < 0) l = "vi";
    document.querySelectorAll("[data-l]").forEach(function (e) { e.classList.toggle("on", e.getAttribute("data-l") === l); });
    document.querySelectorAll("[data-set]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-set") === l)); });
    document.documentElement.lang = l === "zh" ? "zh-Hant" : l;
  }
  document.querySelectorAll("[data-set]").forEach(function (b) { b.onclick = function () { set(b.getAttribute("data-set")); }; });
  set(p || saved || "vi");
})();
