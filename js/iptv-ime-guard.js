/* DF_IPTV_IME_GUARD_V5 */
(function () {
  function isField(el) {
    if (!el || el.tagName !== "INPUT") return false;
    var t = (el.type || "text").toLowerCase();
    if (t === "checkbox" || t === "radio" || t === "button" || t === "submit") return false;
    return Boolean(el.closest && el.closest("#tela-iptv"));
  }

  function lock(el) {
    if (!isField(el)) return;
    el.dataset.dfEditing = "0";
    el.readOnly = true;
    el.setAttribute("readonly", "readonly");
    el.setAttribute("inputmode", "none");
  }

  function unlock(el) {
    if (!isField(el)) return;
    el.dataset.dfEditing = "1";
    el.removeAttribute("inputmode");
    el.readOnly = false;
    el.removeAttribute("readonly");
    try { el.focus({ preventScroll: true }); } catch (_) {
      try { el.focus(); } catch (__) {}
    }
  }

  function lockAll() {
    var list = document.querySelectorAll("#tela-iptv input");
    for (var i = 0; i < list.length; i += 1) {
      lock(list[i]);
    }
  }

  document.addEventListener("DOMContentLoaded", lockAll);

  document.addEventListener("focusin", function (ev) {
    var el = ev.target;
    if (!isField(el)) return;
    if (el.dataset.dfEditing !== "1") {
      lock(el);
    }
  }, true);

  document.addEventListener("mousedown", function (ev) {
    var el = ev.target;
    if (isField(el) && el.dataset.dfEditing !== "1") {
      ev.preventDefault();
    }
  }, true);

  document.addEventListener("click", function (ev) {
    var el = ev.target;
    if (!isField(el)) return;
    if (el.dataset.dfEditing !== "1") {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      lock(el);
    }
  }, true);

  document.addEventListener("keydown", function (ev) {
    var el = ev.target;
    if (!isField(el)) return;
    var key = ev.key || "";
    var code = ev.keyCode || ev.which || 0;
    var isOk = (key === "Enter" || code === 13);
    var isBack = (key === "Escape" || key === "Backspace" || key === "XF86Back" || code === 10009 || code === 27);

    if (isOk && el.dataset.dfEditing !== "1") {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      unlock(el);
      return;
    }
    if (isBack && el.dataset.dfEditing === "1") {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      lock(el);
      try { el.blur(); } catch (_) {}
    }
  }, true);
})();
