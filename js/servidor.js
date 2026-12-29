/* DELTAFLIX â€” Servidor web configurÃ¡vel (Hosted Web App).
 * ES5 puro, compatÃ­vel com Chromium M56 / Tizen 4.0.
 * O Ã­cone na TV carrega esta pÃ¡gina; o app web completo fica no servidor.
 *
 * Fontes da URL, em ordem de prioridade:
 *   1. localStorage "deltaflix.servidor.url" (definida em ConfiguraÃ§Ãµes)
 *   2. querystring "?servidor=http://IP:PORTA"
 *   3. window.DFLIX_SERVIDOR_PADRAO (injetado no build por scripts/build-lan.ps1)
 *   4. fallback local: http://127.0.0.1:8080
 *
 * Sem servidor configurado, o app local funciona normalmente (modo cheio).
 */
(function (global) {
  "use strict";

  var CHAVE = "deltaflix.servidor.url";
  var FALLBACK = "http://127.0.0.1:8080";

  function limpar(valor) {
    return String(valor || "").replace(/^\s+|\s+$/g, "");
  }

  function validaUrl(valor) {
    if (!/^https?:\/\/[^\s]+$/i.test(valor)) {
      return false;
    }
    /* Parse por regex (idÃªntico em TV e Node): http://host:porta/caminho */
    var m = valor.match(/^https?:\/\/([^\/:?#\s]+)(?:[:\/\s?#]|$)/i);
    var hostname = m ? m[1] : "";
    return !!hostname;
  }

  function urlPadrao() {
    try {
      var salvo = limpar(global.localStorage.getItem(CHAVE));
      if (salvo) {
        return salvo;
      }
    } catch (e) {
      /* localStorage indisponÃ­vel */
    }
    var qs = limpar(global.location.search || "");
    var m = qs.match(/[?&]servidor=([^&]+)/i);
    if (m) {
      var dec = limpar(decodeURIComponent(m[1].replace(/\+/g, " ")));
      if (validaUrl(dec)) {
        return dec;
      }
    }
    if (
      typeof global.DFLIX_SERVIDOR_PADRAO === "string" &&
      limpar(global.DFLIX_SERVIDOR_PADRAO)
    ) {
      return limpar(global.DFLIX_SERVIDOR_PADRAO);
    }
    return FALLBACK;
  }

  function urlAtual() {
    var url = urlPadrao();
    return url.replace(/\/+$/g, "");
  }

  function definirUrl(valor) {
    var limpa = limpar(valor);
    if (limpa && !validaUrl(limpa)) {
      return false;
    }
    try {
      if (limpa) {
        global.localStorage.setItem(CHAVE, limpa);
      } else {
        global.localStorage.removeItem(CHAVE);
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function limparUrl() {
    return definirUrl("");
  }

  /* Testa a conectividade do servidor e chama callback(ok, url). */
  function testar(callback) {
    var url = urlAtual();
    var xhr = new XMLHttpRequest();
    var concluido = false;
    function finalizar(ok) {
      if (concluido) {
        return;
      }
      concluido = true;
      if (typeof callback === "function") {
        callback(ok, url);
      }
    }
    xhr.open("GET", url + "/", true);
    xhr.timeout = 5000;
    xhr.onload = function () {
      /* Respondeu o servidor, mesmo que 4xx para /; o que importa Ã© a alcanÃ§abilidade. */
      finalizar(true);
    };
    xhr.onerror = function () {
      finalizar(false);
    };
    xhr.ontimeout = function () {
      finalizar(false);
    };
    try {
      xhr.send();
    } catch (e) {
      finalizar(false);
    }
  }

  global.DeltaflixServidor = {
    CHAVE: CHAVE,
    FALLBACK: FALLBACK,
    urlAtual: urlAtual,
    definirUrl: definirUrl,
    limparUrl: limparUrl,
    validaUrl: validaUrl,
    testar: testar,
  };
})(window);

