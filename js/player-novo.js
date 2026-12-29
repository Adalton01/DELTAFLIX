/* Deltaflix player novo: motor AVPlay, controle remoto, progresso. */
(function (global) {
  "use strict";
  var lista = [];
  var indice = -1;
  var ativo = false;
  var pausado = false;
  var sequencia = 0;
  var timerProgresso = null;
  var timerUi = null;
  var duracao = 0;
  var tipoMidia = "AO VIVO";
  var epgIndex = {};

  function el(id) { return document.getElementById(id); }
  function av() { return global.webapis && global.webapis.avplay; }
  var timerOculta = null;
  function fmtTempo(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    return (h ? h + ":" + ("0" + m).slice(-2) : m) + ":" + ("0" + r).slice(-2);
  }
  function atualizarBarra(ms) {
    var cheia = el("pn-barra-cheia");
    if (!cheia) { return; }
    if (ehAoVivo() || !duracao) {
      cheia.style.width = "0";
      el("pn-tempo-atual").textContent = ehAoVivo() ? "AO VIVO" : "0:00";
      el("pn-tempo-total").textContent = "";
      return;
    }
    cheia.style.width = Math.min(100, (ms / duracao) * 100) + "%";
    el("pn-tempo-atual").textContent = fmtTempo(ms);
    el("pn-tempo-total").textContent = fmtTempo(duracao);
  }
  function mostrarUi() {
    var ui = el("pn-ui");
    if (!ui) { return; }
    ui.className = "pn-ui";
    if (timerOculta) { global.clearTimeout(timerOculta); }
    timerOculta = global.setTimeout(function () {
      if (ativo && !pausado) { ui.className = "pn-ui pn-oculto"; }
    }, 4000);
  }
  function ehAoVivo() { return tipoMidia === "AO VIVO"; }

  /* ---------- Reprodução web (navegador de desenvolvimento) ----------
   * Sem AVPlay (Chrome/PC/Vercel), o player usa <video>. Mantém a interface
   * do player funcionando mesmo sem TV. HLS via hls.js não é embutido:
   * navegadores antigos tocam MP4 nativo; HLS exige suporte nativo ou
   * camada externa — nesse caso a falha é reportada com clareza. */
  function videoEl() { return el("pn-video-web"); }
  function modoWeb() { return !av(); }

  var __dfBlobUrl = null;
  function liberarBlob() {
    if (__dfBlobUrl) {
      try { global.URL.revokeObjectURL(__dfBlobUrl); } catch (e) { /* ignora */ }
      __dfBlobUrl = null;
    }
  }

  /* Fonte via proxy do backend (modo hospedado): faz POST a /api/stream com o
   * caminho do stream e recebe os bytes; converte em blob URL para o <video>.
   * A credencial NUNCA aparece no navegador (o backend a injeta). */
  function fonteViaProxy(item, aoPronto, aoErro) {
    var iptv = global.DeltaflixIPTV;
    var token = iptv && iptv.tokenSessao ? iptv.tokenSessao() : null;
    var caminho = item.caminhoStream || "";
    if (!token || !caminho) {
      aoErro("sem_fonte");
      return;
    }
    var xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/stream", true);
    xhr.responseType = "blob";
    xhr.timeout = 120000;
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.setRequestHeader("X-Dfx-Token", token);
    xhr.onload = function () {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response) {
        liberarBlob();
        __dfBlobUrl = global.URL.createObjectURL(xhr.response);
        aoPronto(__dfBlobUrl);
      } else {
        aoErro("http_" + xhr.status);
      }
    };
    xhr.onerror = function () { aoErro("rede"); };
    xhr.ontimeout = function () { aoErro("timeout"); };
    try {
      /* Envia apenas o token e o caminho — credencial fica no servidor. */
      xhr.send(JSON.stringify({ token: token, caminho: caminho }));
    } catch (e) {
      aoErro("envio");
    }
  }

  function tocarWeb(item) {
    var v = videoEl();
    if (!v) {
      status("Reprodutor indisponível neste ambiente.", true);
      return;
    }
    ativo = true;
    pausado = false;
    status("Carregando…", false);
    /* Fonte via proxy (backend) ou URL direta. */
    if (item.url === "/api/stream" && item.caminhoStream) {
      fonteViaProxy(
        item,
        function (blobUrl) { iniciarVideoWeb(v, blobUrl, item); },
        function (motivo) {
          if (motivo === "sem_fonte") {
            status("Nenhuma fonte de reprodução válida para este conteúdo.", true);
          } else {
            status("Não foi possível carregar a fonte (" + motivo + ").", true);
          }
        },
      );
      return;
    }
    iniciarVideoWeb(v, item.url, item);
  }

  function iniciarVideoWeb(v, src, item) {
    v.src = src;
    v.currentTime = 0;
    var salvo = ehAoVivo() ? null : progressoDe(chaveItem(item));
    function aoMeta() {
      duracao = isFinite(v.duration) ? v.duration * 1000 : 0;
      if (salvo && !salvo.concluido && salvo.posicao > 5 && duracao) {
        try { v.currentTime = salvo.posicao; } catch (e) { /* ignora */ }
      }
      var pp = v.play();
      if (pp && typeof pp["catch"] === "function") { pp["catch"](function () { status("Toque OK para iniciar a reprodução.", false); }); }
      mostrarUi();
      if (timerProgresso) { global.clearInterval(timerProgresso); }
      timerProgresso = global.setInterval(function () {
        if (ativo && !pausado) { gravarProgresso(v.currentTime * 1000, false); }
      }, 10000);
    }
    function aoErro() {
      var msg = "Não foi possível reproduzir este conteúdo (formato ou conexão).";
      if (/m3u8|\.ts\b/i.test(item.url || "") && !v.canPlayType("application/vnd.apple.mpegurl")) {
        msg = "Formato HLS não suportado neste navegador. Use o app da TV ou uma fonte MP4.";
      }
      status(msg, true);
    }
    v.onloadedmetadata = aoMeta;
    v.onerror = aoErro;
    v.onended = function () { gravarProgresso(0, true); status("Concluído", false); };
    v.ontimeupdate = function () {
      if (isFinite(v.duration) && v.duration > 0) {
        atualizarBarra(v.currentTime * 1000);
      }
    };
    v.onplay = function () { pausado = false; mostrarUi(); };
    v.onpause = function () { pausado = true; mostrarUi(); };
  }

  function perfil() {
    var p = global.DeltaflixPerfis;
    var d = p && p.dadosPerfilAtivo ? p.dadosPerfilAtivo() : null;
    if (!d) { return null; }
    d.preferencias = d.preferencias || {};
    d.preferencias.progresso = d.preferencias.progresso || {};
    return d;
  }

  function normalizarItem(item) {
    if (!item) { return null; }
    var copia = {};
    for (var chave in item) {
      if (Object.prototype.hasOwnProperty.call(item, chave)) {
        copia[chave] = item[chave];
      }
    }
    copia.url = item.url || item.urlStream || "";
    copia.nome = item.nome || item.titulo || item.name || "";
    copia.id = item.id || item.iptvId || item.streamId || null;
    copia.caminhoStream = item.caminhoStream || "";
    return copia;
  }

  function chaveItem(item) {
    return item && (item.id || item.iptvId || item.streamId);
  }

  function gravarProgresso(posicaoMs, concluido) {
    var item = lista[indice];
    var id = chaveItem(item);
    var d = perfil();
    if (!item || !id || !d || ehAoVivo()) { return; }
    d.preferencias.progresso[String(id)] = {
      posicao: concluido ? 0 : Math.max(0, Math.round(posicaoMs / 1000)),
      concluido: !!concluido,
      atualizadoEm: new Date().getTime()
    };
    global.DeltaflixPerfis.salvar();
  }

  function posicaoAtual() {
    if (modoWeb()) {
      var v = videoEl();
      try { return v ? v.currentTime * 1000 : 0; } catch (e) { return 0; }
    }
    try { return av().getCurrentTime(); } catch (e) { return 0; }
  }

  function limpar() {
    if (timerProgresso) { global.clearInterval(timerProgresso); timerProgresso = null; }
    if (modoWeb()) {
      var v = videoEl();
      if (v) {
        try { v.pause(); } catch (e0) { /* ignora */ }
        try { v.removeAttribute("src"); v.load(); } catch (e1) { /* ignora */ }
      }
      liberarBlob();
      return;
    }
    if (!av()) { return; }
    try { av().stop(); } catch (e1) { /* ainda não iniciou */ }
    try { av().close(); } catch (e2) { /* já fechado */ }
  }

  function status(texto, erro) {
    var s = el("player-status");
    if (!s) { return; }
    s.textContent = texto || "";
    s.className = "player-status" + (erro ? " erro" : "");
  }

  function tocar(novoIndice) {
    if (!lista.length) { return; }
    sequencia += 1;
    var minha = sequencia;
    indice = (novoIndice + lista.length) % lista.length;
    var item = lista[indice];

    if (!item || !item.url) {
      status("Endereço de reprodução não encontrado para este conteúdo.", true);
      return;
    }

    var nome = el("player-nome");
    var tela = el("iptv-player");
    if (nome) { nome.textContent = item.nome || ""; }
    if (tela) { tela.hidden = false; }

    /* Sem AVPlay (navegador de desenvolvimento): usa o <video> e abre a
     * interface normalmente; a ausência de AVPlay não é falha da UI. */
    if (!av()) {
      tocarWeb(item);
      return;
    }

    ativo = true;
    pausado = false;
    limpar();
    status("Carregando…", false);

    function registrarErro(etapa, erro) {
      var detalhe = erro && (erro.message || erro.name)
        ? (erro.name || "Erro") + ": " + (erro.message || "")
        : String(erro || "Erro sem detalhes");
      console.error("[DELTAFLIX][AVPlay][" + etapa + "]", detalhe, erro || "");
      status("Falha em " + etapa + ": " + detalhe, true);
    }

    try {
      /* Nunca registra a URL completa no console: URLs Xtream contêm
       * usuário/senha no caminho. Loga apenas o host sem credenciais. */
      var hostMidia = item.url;
      try {
        var semQuery = item.url.split("?")[0];
        var part = semQuery.split("/");
        hostMidia = part[0] + "//" + part[2] + "/…";
      } catch (eHost) { hostMidia = "(oculta)"; }
      console.log("[DELTAFLIX][AVPlay] Abrindo mídia:", hostMidia);
      av().open(item.url);
      av().setDisplayRect(0, 0, 1920, 1080);
      av().setListener({
        onbufferingstart: function () {
          if (minha === sequencia) { status("Carregando…", false); }
        },
        onbufferingcomplete: function () {
          if (minha === sequencia) { status("", false); }
        },
        oncurrentplaytime: function (ms) {
          if (minha === sequencia) { atualizarBarra(ms); }
        },
        onstreamcompleted: function () {
          if (minha !== sequencia) { return; }
          gravarProgresso(0, true);
          status("Concluído", false);
        },
        onerror: function (erro) {
          if (minha === sequencia) { registrarErro("onerror", erro); }
        }
      });

      av().prepareAsync(function () {
        if (minha !== sequencia) { return; }
        try {
          duracao = av().getDuration();
          var salvo = ehAoVivo() ? null : progressoDe(chaveItem(item));
          if (salvo && !salvo.concluido && salvo.posicao > 5) {
            av().seekTo(salvo.posicao * 1000);
          }
          av().play();
          mostrarUi();
          timerProgresso = global.setInterval(function () {
            if (ativo && !pausado) { gravarProgresso(posicaoAtual(), false); }
          }, 10000);
        } catch (erroPlay) {
          registrarErro("play/seek", erroPlay);
        }
      }, function (erroPrepare) {
        if (minha === sequencia) { registrarErro("prepareAsync", erroPrepare); }
      });
    } catch (erroOpen) {
      registrarErro("open/setDisplayRect/listener", erroOpen);
    }
  }

  function parar() {
    if (ativo && !ehAoVivo()) { gravarProgresso(posicaoAtual(), false); }
    sequencia += 1;
    limpar();
    ativo = false;
    el("iptv-player").hidden = true;
    if (global.DeltaflixIPTV) {
      global.DeltaflixIPTV.voltarALista();
    }
  }

  function alternarPausa() {
    if (!ativo) { return; }
    if (modoWeb()) {
      var v = videoEl();
      if (!v) { return; }
      try {
        if (pausado) { v.play(); pausado = false; } else { v.pause(); pausado = true; gravarProgresso(posicaoAtual(), false); }
      } catch (e) { status("Este conteúdo não aceita pausa agora.", true); }
      return;
    }
    if (!av()) { return; }
    try {
      if (pausado) { av().play(); mostrarUi(); pausado = false; }
      else { av().pause(); pausado = true; gravarProgresso(posicaoAtual(), false); }
    } catch (e) { status("Este conteúdo não aceita pausa agora.", true); }
  }

  function pular(segundos) {
    if (!ativo || ehAoVivo()) { return; }
    if (modoWeb()) {
      var v = videoEl();
      if (!v || !isFinite(v.duration)) { return; }
      var alvoW = Math.max(0, Math.min(v.duration - 1, v.currentTime + segundos));
      try { v.currentTime = alvoW; } catch (e) { /* ignora */ }
      return;
    }
    if (!av()) { return; }
    var alvo = Math.max(0, Math.min(duracao - 1000, posicaoAtual() + segundos * 1000));
    try { av().seekTo(alvo); } catch (e) { /* ignora */ }
  }

  function progressoDe(id) {
    if (id === null || id === undefined || id === "") { return null; }
    var d = perfil();
    var p = d && d.preferencias.progresso[String(id)];
    return p || null;
  }

  /* Teclas de mídia do controle (precisam de registro na Samsung). */
  if (global.tizen && global.tizen.tvinputdevice) {
    ["MediaPlayPause", "MediaPlay", "MediaPause", "MediaRewind", "MediaFastForward"].forEach(function (k) {
      try { global.tizen.tvinputdevice.registerKey(k); } catch (e) { console.log(e); }
    });
  }

  document.addEventListener("keydown", function (event) {
    var overlay = el("iptv-player");
    if (!ativo || !overlay || overlay.hidden) { return; }
    var c = event.keyCode || event.which;
    mostrarUi();
    function consumir() { event.preventDefault(); event.stopImmediatePropagation(); }
    if (c === 10009 || c === 27 || c === 8) { consumir(); parar(); return; }
    if (c === 10252 || c === 415 || c === 19 || c === 13) {
      consumir();
      if (c === 10252 || c === 13 || (c === 415 && pausado) || (c === 19 && !pausado)) { alternarPausa(); }
      return;
    }
    if (c === 412 || c === 37) { consumir(); if (ehAoVivo()) { if (lista.length > 1) { tocar(indice - 1); } } else { pular(-10); } return; }
    if (c === 417 || c === 39) { consumir(); if (ehAoVivo()) { if (lista.length > 1) { tocar(indice + 1); } } else { pular(10); } return; }
    if (c === 38 || c === 40) {
      consumir();
      if (ehAoVivo() && lista.length > 1) { tocar(c === 38 ? indice - 1 : indice + 1); }
    }
  }, true);

  global.addEventListener("pagehide", function () {
    if (ativo && !ehAoVivo()) { gravarProgresso(posicaoAtual(), false); }
    limpar();
    ativo = false;
  });

  global.DeltaflixPlayerNovo = {
    iniciar: function (canais, item, epg, contexto) {
      canais = canais || [];
      var posicao = canais.indexOf(item);
      lista = canais.map(normalizarItem);
      indice = posicao >= 0 ? posicao : 0;
      epgIndex = epg || {};
      tipoMidia = contexto && contexto.tipo ? contexto.tipo : "AO VIVO";
      tocar(indice);
    },
    parar: parar,
    anterior: function () {
      if (lista.length > 1) { tocar(indice - 1); }
    },
    proximo: function () {
      if (lista.length > 1) { tocar(indice + 1); }
    },
    salvarProgresso: function (posicaoSegundos) {
      if (!ativo || ehAoVivo()) { return; }
      var segundos = Number(posicaoSegundos);
      if (!isFinite(segundos) || segundos <= 0) { segundos = posicaoAtual() / 1000; }
      gravarProgresso(segundos * 1000, false);
    },
    marcarConcluido: function () {
      if (ativo && !ehAoVivo()) { gravarProgresso(0, true); }
    },
    estaAtivo: function () { return ativo; },
    progressoDe: progressoDe,
    aplicarEPG: function (dados) {
      epgIndex = dados || {};
    }
  };
  global.DeltaflixPlayer = global.DeltaflixPlayerNovo;
})(window);