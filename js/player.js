/* Full-screen live player wrapper for Samsung webapis.avplay. */
(function (global) {
  "use strict";
  var lista = [];
  var indice = -1;
  var ativo = false;
  var epgIndex = {};
  var channelPosition = 0;
  var sequencia = 0;
  var subtitleTracks = [];
  var subtitleDownloadId = null;
  var subtitleDelay = 0;
  var subtitleExternalActive = false;
  var subtitleInternalActive = false;
  function el(id) { return document.getElementById(id); }
  function mensagem(valor, falha) {
    el("player-status").textContent = valor;
    el("player-status").className = "player-status" + (falha ? " erro" : "");
  }
  function fmt(d) {
    if (!d) { return ""; }
    return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  }
  function mostrarEPG(canal) {
    var p = epgIndex[canal.id];
    el("player-epg").textContent = p && p.atual ? fmt(p.atual.inicio) + "–" + fmt(p.atual.fim) + "  " + p.atual.titulo : "Programação atual indisponível";
    el("player-proximo").textContent = p && p.proximo ? "A seguir: " + fmt(p.proximo.inicio) + "  " + p.proximo.titulo : "";
  }
  function limpar() {
    if (!global.webapis || !global.webapis.avplay) { return; }
    var av = global.webapis.avplay;
    try { av.stop(); } catch (e1) { /* Pode ainda não ter iniciado. */ }
    try { av.close(); } catch (e2) { /* Pode estar fechado. */ }
  }
  function preferenciasLegendas() {
    var perfis = global.DeltaflixPerfis;
    var dados = perfis && perfis.dadosPerfilAtivo ? perfis.dadosPerfilAtivo() : null;
    var p = dados && dados.preferencias ? dados.preferencias : {};
    return p;
  }
  function salvarPreferenciasLegendas() {
    var perfis = global.DeltaflixPerfis;
    if (perfis && perfis.dadosPerfilAtivo) {
      var dados = perfis.dadosPerfilAtivo();
      dados.preferencias.legendaUrl = el("player-subtitle-url").value.replace(/^\s+|\s+$/g, "");
      dados.preferencias.legendaAtrasoMs = subtitleDelay;
      perfis.salvar();
    }
  }
  function carregarTracks() {
    var av = global.webapis.avplay;
    var tracks = [];
    var select = el("player-subtitle-track");
    var opcoes;
    var i;
    try { opcoes = av.getTotalTrackInfo(); } catch (e) { opcoes = []; }
    for (i = 0; opcoes && i < opcoes.length; i += 1) {
      if (opcoes[i].type === "TEXT") {
        var info = opcoes[i].extra_info || {};
        if (typeof info === "string") {
          try { info = JSON.parse(info); } catch (e2) { info = {}; }
        }
        tracks.push({ index: opcoes[i].index, language: info.track_lang || "idioma não informado" });
      }
    }
    subtitleTracks = tracks;
    while (select.options.length > 1) { select.remove(1); }
    for (i = 0; i < tracks.length; i += 1) {
      var opt = document.createElement("option");
      opt.value = String(tracks[i].index);
      opt.textContent = tracks[i].language + " (faixa " + tracks[i].index + ")";
      select.appendChild(opt);
    }
    el("player-subtitle-status").textContent = tracks.length ? tracks.length + " faixa(s) interna(s) encontrada(s); nenhuma foi selecionada." : "Nenhuma faixa interna foi informada pelo AVPlay.";
  }
  function cancelarDownloadLegenda() {
    if (subtitleDownloadId !== null && global.tizen && global.tizen.download) {
      try { global.tizen.download.cancel(subtitleDownloadId); } catch (e) { /* O download pode já ter terminado. */ }
    }
    subtitleDownloadId = null;
  }
  function tocar(novoIndice, subtitlePath) {
    if (!lista.length) { return; }
    sequencia += 1;
    var minhaSequencia = sequencia;
    cancelarDownloadLegenda();
    indice = (novoIndice + lista.length) % lista.length;
    channelPosition = indice;
    var canal = lista[indice];
    el("player-nome").textContent = canal.nome || "Canal";
    mostrarEPG(canal);
    el("iptv-player").hidden = false;
    el("player-back").focus();
    ativo = true;
    if (!global.webapis || !global.webapis.avplay) {
      mensagem("AVPlay não está disponível neste navegador. Execute no app Tizen TV.", true);
      return;
    }
    var av = global.webapis.avplay;
    limpar();
    subtitleTracks = [];
    subtitleInternalActive = false;
    subtitleExternalActive = !!subtitlePath;
    el("player-subtitle-track").value = "";
    el("player-subtitle-delay").textContent = "Sincronia: " + subtitleDelay + " ms";
    mensagem("Carregando canal…", false);
    try {
      av.open(canal.url);
      try { av.setSilentSubtitle(true); } catch (subtitleError) { /* Alguns modelos não expõem o controle de legenda externa. */ }
      if (subtitlePath) { av.setExternalSubtitlePath(subtitlePath); }
      av.setListener({
        onbufferingstart: function () { if (minhaSequencia === sequencia) { mensagem("Conectando ao canal…", false); } },
        onbufferingprogress: function (percent) { if (minhaSequencia === sequencia) { mensagem("Carregando… " + percent + "%", false); } },
        onbufferingcomplete: function () { if (minhaSequencia === sequencia) { mensagem("Reprodução iniciada", false); carregarTracks(); } },
        onstreamcompleted: function () { if (minhaSequencia === sequencia) { mensagem("O canal encerrou a transmissão.", true); } },
        onerror: function () { if (minhaSequencia === sequencia) { mensagem("Falha ao reproduzir. O servidor pode estar indisponível ou o formato não ser compatível com esta TV.", true); } },
      });
      av.setDisplayRect(0, 0, 1920, 1080);
      av.prepareAsync(function () {
        if (minhaSequencia !== sequencia) { return; }
        try {
          av.play();
          if (subtitlePath) { try { av.setSilentSubtitle(false); } catch (showError) { /* A implementação pode não permitir o comando neste modelo. */ } }
          mensagem("Reprodução iniciada", false);
          carregarTracks();
          if (subtitlePath && subtitleDelay) { try { av.setSubtitlePosition(subtitleDelay); } catch (syncError) { /* Ajuste somente disponível durante reprodução. */ } }
        }
        catch (e3) { mensagem("A TV não conseguiu iniciar este formato de canal.", true); }
      }, function () {
        if (minhaSequencia !== sequencia) { return; }
        mensagem("Falha de rede, formato incompatível ou stream indisponível.", true);
      });
    } catch (e) {
      mensagem("AVPlay recusou o endereço ou o formato deste canal.", true);
    }
  }
  function parar() {
    sequencia += 1;
    cancelarDownloadLegenda();
    limpar();
    ativo = false;
    el("iptv-player").hidden = true;
    if (window.DeltaflixIPTV) {
      window.DeltaflixIPTV.voltarALista();
      var retomarFoco = document.querySelector('[data-iptv-canal="' + channelPosition + '"]');
      if (retomarFoco) { retomarFoco.focus(); }
    }
  }
  function anterior() { tocar(indice - 1); }
  function proximo() { tocar(indice + 1); }
  function selecionarLegenda(valor) {
    var av = global.webapis && global.webapis.avplay;
    if (!av || !ativo) { return; }
    if (!valor) {
      if (subtitleInternalActive) {
        el("player-subtitle-status").textContent = "O AVPlay não documenta um comando para desligar uma faixa interna já selecionada; a TV pode continuar exibindo-a até trocar o canal.";
        el("player-subtitle-track").value = "";
        return;
      }
      try { av.setSilentSubtitle(true); subtitleExternalActive = false; el("player-subtitle-status").textContent = "Legendas externas desligadas."; }
      catch (e) { el("player-subtitle-status").textContent = "A TV não aceitou desligar as legendas externas."; }
      return;
    }
    for (var i = 0; i < subtitleTracks.length; i += 1) {
      if (String(subtitleTracks[i].index) === valor) {
        try {
          av.setSelectTrack("TEXT", subtitleTracks[i].index);
          subtitleInternalActive = true;
          subtitleExternalActive = false;
          try { av.setSubtitlePosition(subtitleDelay); } catch (syncError) { /* Ajuste não suportado neste estado/modelo. */ }
          el("player-subtitle-status").textContent = "Faixa " + subtitleTracks[i].language + " selecionada.";
        } catch (e2) { el("player-subtitle-status").textContent = "A TV não aceitou essa faixa de legenda."; }
        return;
      }
    }
  }
  function carregarLegendaExterna() {
    var url = el("player-subtitle-url").value.replace(/^\s+|\s+$/g, "");
    var link = document.createElement("a");
    if (!/^https:\/\//i.test(url)) { el("player-subtitle-status").textContent = "Informe uma URL HTTPS de uma fonte de legenda autorizada."; return; }
    link.href = url;
    if (link.protocol !== "https:") { el("player-subtitle-status").textContent = "A URL da legenda precisa usar HTTPS."; return; }
    if (!global.tizen || !global.tizen.DownloadRequest || !global.tizen.download || !global.tizen.download.start) {
      el("player-subtitle-status").textContent = "A API de download não está disponível neste dispositivo."; return;
    }
    salvarPreferenciasLegendas();
    cancelarDownloadLegenda();
    var minhaSequencia = ++sequencia;
    el("player-subtitle-status").textContent = "Baixando a legenda autorizada…";
    try {
      var req = new global.tizen.DownloadRequest(url, "wgt-private-tmp");
      subtitleDownloadId = global.tizen.download.start(req, {
        oncompleted: function (id, fullPath) {
          subtitleDownloadId = null;
          if (minhaSequencia !== sequencia || indice < 0) { return; }
          if (!/\.(smi|ttml|dfxp|xml)(?:$|[?#])/i.test(url)) {
            el("player-subtitle-status").textContent = "Formato não confirmado. A Samsung documenta SAMI, SMPTE-TT e DFXP (DFXP somente Smooth Streaming).";
            return;
          }
          el("player-subtitle-status").textContent = "Legenda recebida; reiniciando o canal para carregá-la…";
          tocar(indice, fullPath);
          if (subtitleDelay) {
            try { global.webapis.avplay.setSubtitlePosition(subtitleDelay); } catch (syncError) { /* Será possível ajustar após o início, se suportado. */ }
          }
        },
        onfailed: function () {
          subtitleDownloadId = null;
          if (minhaSequencia === sequencia) { el("player-subtitle-status").textContent = "Não foi possível baixar a legenda. Verifique o formato e a disponibilidade da fonte."; }
        }
      });
    } catch (e) {
      subtitleDownloadId = null;
      el("player-subtitle-status").textContent = "A TV recusou o download da legenda.";
    }
  }
  function ajustarSincronia(delta) {
    subtitleDelay = Math.max(-10000, Math.min(10000, subtitleDelay + delta));
    salvarPreferenciasLegendas();
    el("player-subtitle-delay").textContent = "Sincronia: " + subtitleDelay + " ms";
    if (ativo && (subtitleInternalActive || subtitleExternalActive)) {
      try { global.webapis.avplay.setSubtitlePosition(subtitleDelay); }
      catch (e) { el("player-subtitle-status").textContent = "A TV não permite ajustar a sincronia neste estado."; }
    }
  }
  function aplicarEPG(indiceEPG) { epgIndex = indiceEPG || {}; if (ativo && lista[indice]) { mostrarEPG(lista[indice]); } }
  document.addEventListener("click", function (event) {
    var t = event.target;
    if (!t || !t.getAttribute) { return; }
    if (t.getAttribute("data-player-command") === "back") { parar(); }
    else if (t.getAttribute("data-player-command") === "previous") { anterior(); }
    else if (t.getAttribute("data-player-command") === "next") { proximo(); }
    else if (t.getAttribute("data-player-command") === "load-subtitle") { carregarLegendaExterna(); }
    else if (t.getAttribute("data-player-command") === "subtitle-delay-minus") { ajustarSincronia(-500); }
    else if (t.getAttribute("data-player-command") === "subtitle-delay-plus") { ajustarSincronia(500); }
    else if (t.getAttribute("data-player-command") === "activate-subtitle") { selecionarLegenda(el("player-subtitle-track").value); }
    else if (t.getAttribute("data-player-command") === "deactivate-subtitle") { selecionarLegenda(""); }
  });
  el("player-subtitle-track").addEventListener("change", function () { selecionarLegenda(this.value); });
  el("player-subtitle-url").addEventListener("change", salvarPreferenciasLegendas);
  document.addEventListener("keydown", function (event) {
    if (!ativo) { return; }
    var code = event.keyCode || event.which;
    var target = event.target;
    if (target && /^(BUTTON|SELECT|INPUT)$/.test(target.tagName)) { return; }
    if (code === 37 || code === 38) { anterior(); }
    else if (code === 39 || code === 40) { proximo(); }
    else { return; }
    event.preventDefault();
    if (event.stopImmediatePropagation) { event.stopImmediatePropagation(); }
  }, true);
  global.addEventListener("pagehide", function () {
    sequencia += 1;
    cancelarDownloadLegenda();
    limpar();
    ativo = false;
  });
  global.DeltaflixPlayer = {
    iniciar: function (canais, canal, epg) {
      lista = canais || [];
      indice = lista.indexOf(canal);
      if (indice < 0) { indice = 0; }
      epgIndex = epg || {};
      var prefs = preferenciasLegendas();
      subtitleDelay = typeof prefs.legendaAtrasoMs === "number" ? prefs.legendaAtrasoMs : 0;
      el("player-subtitle-url").value = prefs.legendaUrl || "";
      el("player-subtitle-delay").textContent = "Sincronia: " + subtitleDelay + " ms";
      el("player-subtitle-status").textContent = "Legendas não ativadas.";
      tocar(indice);
    },
    parar: parar,
    anterior: anterior,
    proximo: proximo,
    aplicarEPG: aplicarEPG,
    estaAtivo: function () { return ativo; },
  };
})(window);
