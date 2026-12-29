(function(){
/* DF_HARD_DISABLE_DIAG */
if (typeof window !== "undefined" && !/[?&]dfdebug=1\b/i.test(window.location.search || "")) {
window.addEventListener("DOMContentLoaded", function () {
var nodes = document.querySelectorAll('[id*="diag"], [class*="diag"], [id*="log"], [class*="log"]');
for (var i = 0; i < nodes.length; i++) {
  var t = (nodes[i].textContent || "");
  if (t.indexOf("keydown@") !== -1 || t.indexOf("foco=") !== -1) {
    nodes[i].remove();
  }
}
});
return;
}
/* Desativado por padrão no build TV (para reativar, remova este bloco ou use ?dfdebug=1) */
if (typeof window !== "undefined" && !/[?&]dfdebug=1\b/i.test(window.location.search || "")) {
  window.__DELTAFLIX_DIAG_DISABLED__ = true;
}
/* DELTAFLIX — Diagnóstico robusto do controle remoto (versão de teste).
 * Estilos inline (não depende do CSS externo), compatível com Chromium M56 / Tizen 4.0.
 * Mostra no próprio painel: se iniciou, se achou o body, se criou o elemento,
 * dimensões/coordenadas, erros JS e os eventos de teclado recebidos. */
(function (global) {
  "use strict";

  var painel = null;
  var linhas = [];
  var contador = 0;

  function log(origem, detalhe) {
    var hora = new Date();
    var horaStr =
      ("0" + hora.getHours()).slice(-2) +
      ":" +
      ("0" + hora.getMinutes()).slice(-2) +
      ":" +
      ("0" + hora.getSeconds()).slice(-2);
    linhas.push(horaStr + " [" + origem + "] " + detalhe);
    if (linhas.length > 12) {
      linhas.shift();
    }
    render();
  }

  function criarPainel() {
    if (!global.document || !global.document.body) {
      return false;
    }
    var el = global.document.getElementById("diag-painel");
    if (!el) {
      el = global.document.createElement("div");
      el.id = "diag-painel";
      global.document.body.appendChild(el);
    }
    /* Estilos inline — independentes do CSS externo e compatíveis com M56. */
    el.style.position = "fixed";
    el.style.top = "6px";
    el.style.left = "6px";
    el.style.right = "6px";
    el.style.zIndex = "2147483647";
    el.style.maxHeight = "300px";
    el.style.padding = "10px 14px";
    el.style.border = "3px solid #E50914";
    el.style.borderRadius = "6px";
    el.style.background = "rgba(9,10,13,0.96)";
    el.style.color = "#35c759";
    el.style.fontFamily = "Consolas, 'Courier New', monospace";
    el.style.fontSize = "16px";
    el.style.lineHeight = "1.45";
    el.style.whiteSpace = "pre-wrap";
    el.style.overflow = "hidden";
    el.style.pointerEvents = "none"; /* não bloqueia cliques/navegação */
    el.setAttribute("aria-hidden", "true");
    painel = el;
    return true;
  }

  var geomLogado = false;
  function render() {
    if (!painel) {
      return;
    }
    painel.textContent = linhas.join("\n");
    if (!geomLogado) {
      geomLogado = true;
      try {
        var r = painel.getBoundingClientRect();
        log(
          "GEOM",
          "top=" +
            Math.round(r.top) +
            " left=" +
            Math.round(r.left) +
            " w=" +
            Math.round(r.width) +
            " h=" +
            Math.round(r.height) +
            " visivel=" +
            (r.width > 0 && r.height > 0)
        );
      } catch (eGeo) {
        log("GEOM-ERR", String(eGeo && eGeo.message ? eGeo.message : eGeo));
      }
    }
  }

  function capturar(tecla, ev) {
    contador += 1;
    var foco = global.document.activeElement;
    var focoDesc = foco ? foco.id || foco.className || foco.tagName : "nenhum";
    log(
      tecla,
      "key=" +
        ev.key +
        " code=" +
        ev.keyCode +
        " which=" +
        ev.which +
        " fase=" +
        ev.eventPhase +
        " foco=" +
        focoDesc
    );
  }

  function iniciar() {
    try {
      log("BOOT", "diagnostico.js iniciado");
      log("UA", navigator.userAgent);

      /* Evidência oficial: o que a TV reporta como teclas suportadas. */
      try {
        if (
          typeof global.tizen !== "undefined" &&
          global.tizen.tvinputdevice &&
          typeof global.tizen.tvinputdevice.getSupportedKeys === "function"
        ) {
          var sup = global.tizen.tvinputdevice.getSupportedKeys() || [];
          var nomes = [];
          for (var si = 0; si < sup.length; si += 1) {
            nomes.push(sup[si] && sup[si].name);
          }
          log("SUPPORTED", sup.length + " teclas: " + nomes.join(", "));
        } else {
          log(
            "SUPPORTED",
            "tizen.tvinputdevice.getSupportedKeys indisponível (tizen definido: " +
              (typeof global.tizen !== "undefined") +
              ")"
          );
        }
      } catch (eSup) {
        log(
          "SUPPORTED-ERR",
          String(eSup && eSup.name ? eSup.name : eSup) +
            ": " +
            (eSup && eSup.message ? eSup.message : "")
        );
      }

      var bodyOk = criarPainel();
      log(
        "BODY",
        bodyOk
          ? "document.body encontrado, painel criado"
          : "document.body AUSENTE"
      );

      if (painel) {
        log("PAINEL", "elemento inserido no DOM, id=diag-painel");
      } else {
        log("PAINEL", "FALHA ao criar/inserir o painel");
      }

      /* Erros JavaScript globais. */
      global.addEventListener("error", function (ev) {
        log(
          "ERRO",
          (ev.message || "erro") +
            " @" +
            (ev.filename || "?") +
            ":" +
            (ev.lineno || "?")
        );
      });

      /* Teclado em window, document e body (captura). */
      global.addEventListener(
        "keydown",
        function (ev) {
          if (!window.__DELTAFLIX_DIAG_DISABLED__) { capturar("keydown@window", ev); }
        },
        true
      );
      global.document.addEventListener(
        "keydown",
        function (ev) {
          if (!window.__DELTAFLIX_DIAG_DISABLED__) { capturar("keydown@document", ev); }
        },
        true
      );
      global.document.body &&
        global.document.body.addEventListener(
          "keydown",
          function (ev) {
            if (!window.__DELTAFLIX_DIAG_DISABLED__) { capturar("keydown@body", ev); }
          },
          true
        );
      global.addEventListener(
        "keyup",
        function (ev) {
          capturar("keyup@window", ev);
        },
        true
      );
      global.document.addEventListener(
        "keyup",
        function (ev) {
          capturar("keyup@document", ev);
        },
        true
      );

      log("READY", "listeners de teclado ativos; pressione o controle");
      render();
    } catch (eInit) {
      /* Mesmo em falha, tenta mostrar o erro no painel. */
      try {
        criarPainel();
        log(
          "ERRO-INIT",
          String(eInit && eInit.message ? eInit.message : eInit)
        );
      } catch (e2) {
        /* nada mais a fazer */
      }
    }
  }

  if (global.document.readyState === "loading") {
    global.document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})(window);


})();
