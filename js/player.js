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
  var playerPaused = false;
  var tipoMidia = "AO VIVO";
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
    if (tipoMidia !== "AO VIVO") {
      el("player-epg").textContent = canal && canal.sinopse ? canal.sinopse : "Detalhes adicionais indisponíveis";
      el("player-proximo").textContent = "";
      return;
    }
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
    el("player-kind").textContent = "DELTAFLIX · " + tipoMidia;
    el("player-nome").textContent = canal.nome || "Canal";
    mostrarEPG(canal);
    el("iptv-player").hidden = false;
    el("player-back").focus();
    if (!global.webapis || !global.webapis.avplay) {
      /* AVPlay indisponível: não marcar o player como ativo, para não interceptar
       * o controle remoto (setas/Back) nem bloquear a navegação das telas. */
      mensagem("AVPlay não está disponível neste navegador. Execute no app Tizen TV.", true);
      return;
    }
    ativo = true;
    var av = global.webapis.avplay;
    limpar();
    subtitleTracks = [];
    subtitleInternalActive = false;
    subtitleExternalActive = !!subtitlePath;
    playerPaused = false;
    el("player-pause").textContent = "Pausar";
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
        onstreamcompleted: function () { if (minhaSequencia === sequencia) { mensagem(tipoMidia === "AO VIVO" ? "O canal encerrou a transmissão." : "A reprodução terminou.", false); } },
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
    ocultarMenu();
    limpar();
    ativo = false;
    el("iptv-player").hidden = true;
    if (window.DeltaflixIPTV) {
      window.DeltaflixIPTV.voltarALista();
      var retomarFoco = document.querySelector('[data-iptv-canal="' + channelPosition + '"]');
      if (retomarFoco) { retomarFoco.focus(); }
    }
  }
  function anterior() { tocar(indice - 1); abrirMenuTemporario(); }
  function proximo() { tocar(indice + 1); abrirMenuTemporario(); }
  /* Mudança de canal exibe o menu temporariamente (some após 5s). */
  function abrirMenuTemporario() {
    if (!ativo) { return; }
    var m = el("player-menu");
    if (m && !m.hidden) { agendarOcultarMenu(); return; }
    atualizarMenu();
    if (m) { m.hidden = false; agendarOcultarMenu(); }
  }
  function selecionarLegenda(valor) {
    var av = global.webapis && global.webapis.avplay;
    if (!av || !ativo) { return; }
    if (!valor) {
      if (subtitleInternalActive) {
        el("player-subtitle-status").textContent = "Reiniciando o canal sem solicitar uma faixa de legenda…";
        el("player-subtitle-track").value = "";
        subtitleInternalActive = false;
        tocar(indice);
        el("player-subtitle-status").textContent = "Canal reiniciado sem seleção de faixa. Se a TV mantiver a legenda, desligue Closed Captions nas configurações da TV.";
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
    var extensao = (link.pathname.match(/\.(smi|ttml|dfxp|xml)$/i) || [])[1];
    if (!extensao) { el("player-subtitle-status").textContent = "Extensão não suportada. Informe um arquivo SAMI (.smi), TTML (.ttml) ou DFXP (.dfxp/.xml)."; return; }
    if (!global.tizen || !global.tizen.DownloadRequest || !global.tizen.download || !global.tizen.download.start) {
      el("player-subtitle-status").textContent = "A API de download não está disponível neste dispositivo."; return;
    }
    cancelarDownloadLegenda();
    var minhaSequencia = ++sequencia;
    el("player-subtitle-status").textContent = "Baixando a legenda autorizada…";
    try {
      var req = new global.tizen.DownloadRequest(url, "wgt-private-tmp");
      subtitleDownloadId = global.tizen.download.start(req, {
        onprogress: function (id, recebido, total) {
          if (recebido > 2097152) {
            cancelarDownloadLegenda();
            if (minhaSequencia === sequencia) { el("player-subtitle-status").textContent = "A legenda excede o limite local de 2 MiB e foi cancelada."; }
          }
        },
        oncompleted: function (id, fullPath) {
          subtitleDownloadId = null;
          if (minhaSequencia !== sequencia || indice < 0) { return; }
          validarArquivoLegenda(fullPath, extensao, function (valido) {
            if (minhaSequencia !== sequencia) { return; }
            if (!valido) { el("player-subtitle-status").textContent = "O arquivo baixado está vazio, excede 2 MiB ou não tem conteúdo SAMI/TTML reconhecível."; return; }
            el("player-subtitle-status").textContent = "Arquivo validado; reiniciando o canal para carregar a legenda…";
            tocar(indice, fullPath);
          });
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
  function validarArquivoLegenda(caminho, extensao, callback) {
    if (!global.tizen.filesystem || !global.tizen.filesystem.resolve) { callback(false); return; }
    try {
      global.tizen.filesystem.resolve(caminho, function (arquivo) {
        if (!arquivo || !arquivo.isFile || !arquivo.fileSize || arquivo.fileSize > 2097152) { callback(false); return; }
        arquivo.openStream("r", function (stream) {
          var conteudo = "";
          try { conteudo = stream.read(arquivo.fileSize); }
          catch (e1) { try { stream.close(); } catch (e2) { /* Ignora fechamento após erro. */ } callback(false); return; }
          try { stream.close(); } catch (e3) { /* Já fechado pelo runtime. */ }
          var texto = conteudo.replace(/^\uFEFF/, "");
          var valido = extensao.toLowerCase() === "smi"
            ? /<sami\b/i.test(texto) && /<sync\b/i.test(texto)
            : /<tt\b/i.test(texto) && /ttml|ttaf1|dfxp/i.test(texto);
          callback(valido);
        }, function () { callback(false); }, "UTF-8");
      }, function () { callback(false); }, "r");
    } catch (e) { callback(false); }
  }
  function alternarPausa() {
    if (!ativo || !global.webapis || !global.webapis.avplay) { return; }
    var av = global.webapis.avplay;
    try {
      if (!playerPaused) {
        av.pause();
        playerPaused = true;
        el("player-pause").textContent = "Retomar";
        mensagem("Reprodução pausada", false);
      } else {
        av.play();
        playerPaused = false;
        el("player-pause").textContent = "Pausar";
        mensagem("Reprodução retomada", false);
      }
    } catch (e) {
      mensagem("Este formato ou transmissão não aceita pausa neste momento.", true);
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

  /* ---------- Menu do player (botão Menu / mudança de canal; some após 5s) ---------- */
  var menuTimer = null;
  var menuModoTela = "auto"; /* auto | 16:9 | 4:3 — só os realmente suportados pelo AVPlay */
  function menuAberto() { var m = el("player-menu"); return m && !m.hidden; }
  function ocultarMenu() {
    var m = el("player-menu");
    if (m) { m.hidden = true; }
    if (menuTimer) { global.clearTimeout(menuTimer); menuTimer = null; }
  }
  function agendarOcultarMenu() {
    if (menuTimer) { global.clearTimeout(menuTimer); }
    menuTimer = global.setTimeout(function () { ocultarMenu(); }, 5000);
  }
  function atualizarMenu() {
    var canal = lista[indice] || {};
    el("player-menu-titulo").textContent = canal.nome || "Conteúdo";
    el("player-menu-meta").textContent = [tipoMidia, canal.ano, canal.genero, canal.classificacao].filter(Boolean).join(" · ") || "Informações do conteúdo";
    var favBtn = document.querySelector("[data-player-command='menu-favorite']");
    if (favBtn) {
      var ehFavorito = canal.favorito === true;
      favBtn.setAttribute("aria-pressed", ehFavorito ? "true" : "false");
      favBtn.textContent = ehFavorito ? "★ Favoritado" : "☆ Favoritar";
    }
    var subBtn = document.querySelector("[data-player-command='menu-subtitle']");
    if (subBtn) {
      var legendasAtivas = subtitleInternalActive || subtitleExternalActive;
      subBtn.setAttribute("aria-pressed", legendasAtivas ? "true" : "false");
      subBtn.textContent = legendasAtivas ? "Legendas: ativadas" : "Legendas: desativadas";
    }
    var telaBtn = document.querySelector("[data-player-command='menu-screen']");
    if (telaBtn) {
      telaBtn.textContent = menuModoTela === "auto" ? "Tela: ajuste automático" : menuModoTela === "16:9" ? "Tela: 16:9" : "Tela: 4:3";
    }
  }
  function abrirMenu() {
    var m = el("player-menu");
    if (!m || !ativo) { return; }
    atualizarMenu();
    m.hidden = false;
    agendarOcultarMenu();
    var primeiro = m.querySelector(".focusable");
    if (primeiro) { primeiro.focus(); }
  }
  function favoritarAtual() {
    var canal = lista[indice];
    if (!canal || !global.DeltaflixPerfis) { return; }
    var dados = global.DeltaflixPerfis.dadosPerfilAtivo();
    if (!dados) { return; }
    dados.preferencias = dados.preferencias || {};
    dados.preferencias.iptvFavoritos = dados.preferencias.iptvFavoritos || [];
    var chave = String(canal.tipo || "iptv") + ":" + String(canal.favoriteStableId || canal.tvgId || canal.id);
    var favs = dados.preferencias.iptvFavoritos;
    var pos = favs.indexOf(chave);
    if (pos >= 0) { favs.splice(pos, 1); }
    else { favs.push(chave); }
    canal.favorito = pos < 0;
    global.DeltaflixPerfis.salvar();
    atualizarMenu();
    agendarOcultarMenu();
  }
  function alternarTela() {
    menuModoTela = menuModoTela === "auto" ? "16:9" : menuModoTela === "16:9" ? "4:3" : "auto";
    var av = global.webapis && global.webapis.avplay;
    if (av) {
      try {
        if (menuModoTela === "auto") { av.setDisplayRect(0, 0, 0, 0); }
        else if (menuModoTela === "16:9") { av.setDisplayRect(0, 0, 1920, 1080); }
        else { av.setDisplayRect(240, 0, 1440, 1080); }
      } catch (e) { /* Modelo pode não aceitar o modo; mantém o atual. */ }
    }
    atualizarMenu();
    agendarOcultarMenu();
  }
  function alternarLegendasMenu() {
    if (subtitleInternalActive || subtitleExternalActive) {
      selecionarLegenda("");
    } else {
      var tracks = subtitleTracks;
      if (tracks.length) { selecionarLegenda(String(tracks[0].index)); }
      else { mensagem("Nenhuma faixa de legenda disponível para este canal.", false); }
    }
    atualizarMenu();
    agendarOcultarMenu();
  }

  document.addEventListener("click", function (event) {
    var t = event.target;
    if (!t || !t.getAttribute) { return; }
    var comando = t.getAttribute("data-player-command");
    if (comando === "menu-subtitle") { alternarLegendasMenu(); return; }
    if (comando === "menu-screen") { alternarTela(); return; }
    if (comando === "menu-favorite") { favoritarAtual(); return; }
    if (comando === "menu-close") { ocultarMenu(); return; }
    if (comando) { agendarOcultarMenu(); /* qualquer interação reinicia os 5s */ }
    if (comando === "back") { parar(); }
    else if (comando === "previous") { anterior(); }
    else if (comando === "next") { proximo(); }
    else if (comando === "load-subtitle") { carregarLegendaExterna(); }
    else if (comando === "subtitle-delay-minus") { ajustarSincronia(-500); }
    else if (comando === "subtitle-delay-plus") { ajustarSincronia(500); }
    else if (comando === "activate-subtitle") { selecionarLegenda(el("player-subtitle-track").value); }
    else if (comando === "deactivate-subtitle") { selecionarLegenda(""); }
    else if (comando === "pause-toggle") { alternarPausa(); }
  });
  el("player-subtitle-track").addEventListener("change", function () { selecionarLegenda(this.value); });
  if (global.tizen && global.tizen.tvinputdevice) {
    ["MediaPlayPause", "MediaPlay", "MediaPause"].forEach(function (k) {
      try { global.tizen.tvinputdevice.registerKey(k); } catch (e) { console.log(e); }
    });
  }
  document.addEventListener("keydown", function (event) {
    var overlay = el("iptv-player");
    if (!ativo || !overlay || overlay.hidden) { return; }
    var code = event.keyCode || event.which;
    var foco = document.activeElement;
    var focoNoPlayer = !!foco && overlay.contains(foco) && foco.getClientRects().length > 0;
    function consumir() {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    if (code === 10009 || code === 27 || code === 8) {
      consumir();
      if (menuAberto()) { ocultarMenu(); }
      parar();
      return;
    }
    if (code === 10135 || code === 64) {
      consumir();
      if (menuAberto()) { ocultarMenu(); } else { abrirMenu(); }
      return;
    }
    if (code === 10252 || code === 415 || code === 19) {
      consumir();
      if (code === 10252 || (code === 415 && playerPaused) || (code === 19 && !playerPaused)) { alternarPausa(); }
      return;
    }
    if (menuAberto()) {
      if (!focoNoPlayer) {
        consumir();
        var primeiro = overlay.querySelector("button, select");
        if (primeiro) { primeiro.focus(); }
      }
      return;
    }
    if (code === 13) {
      if (!focoNoPlayer) { consumir(); alternarPausa(); }
      return;
    }
    if (code >= 37 && code <= 40) {
      consumir();
      if (lista.length > 1) {
        if (code <= 38) { anterior(); } else { proximo(); }
      }
    }
  }, true);
  global.addEventListener("pagehide", function () {
    sequencia += 1;
    cancelarDownloadLegenda();
    /* Persiste o progresso antes de encerrar (proteção contra encerramento inesperado). */
    try {
      var canal = lista[indice];
      if (canal && global.DeltaflixPerfis && global.DeltaflixPerfis.dadosPerfilAtivo) {
        var dados = global.DeltaflixPerfis.dadosPerfilAtivo();
        dados.preferencias = dados.preferencias || {};
        dados.preferencias.progresso = dados.preferencias.progresso || {};
        dados.preferencias.progresso[String(canal.id)] = dados.preferencias.progresso[String(canal.id)] || { posicao: 0, concluido: false, atualizadoEm: 0 };
        dados.preferencias.progresso[String(canal.id)].atualizadoEm = new Date().getTime();
        global.DeltaflixPerfis.salvar();
      }
    } catch (e0) { /* Storage indisponível: não bloqueia o encerramento. */ }
    ocultarMenu();
    limpar();
    ativo = false;
  });
  global.DeltaflixPlayer = {
    iniciar: function (canais, canal, epg, contexto) {
      lista = canais || [];
      indice = lista.indexOf(canal);
      if (indice < 0) { indice = 0; }
      epgIndex = epg || {};
      tipoMidia = contexto && contexto.tipo ? contexto.tipo : "AO VIVO";
      var prefs = preferenciasLegendas();
      subtitleDelay = typeof prefs.legendaAtrasoMs === "number" ? prefs.legendaAtrasoMs : 0;
      el("player-subtitle-url").value = "";
      el("player-subtitle-delay").textContent = "Sincronia: " + subtitleDelay + " ms";
      el("player-subtitle-status").textContent = "Legendas não ativadas.";
      tocar(indice);
    },
    parar: parar,
    anterior: anterior,
    proximo: proximo,
    aplicarEPG: aplicarEPG,
    estaAtivo: function () { return ativo; },
    salvarProgresso: function (posicaoSegundos) {
      /* Persistência do progresso de reprodução (Prioridade 3): salva por série/episódio
       * no perfil ativo. Só marca como concluído quando realmente concluído. */
      var canal = lista[indice];
      if (!canal || !global.DeltaflixPerfis || !global.DeltaflixPerfis.dadosPerfilAtivo) { return; }
      var dados = global.DeltaflixPerfis.dadosPerfilAtivo();
      dados.preferencias = dados.preferencias || {};
      dados.preferencias.progresso = dados.preferencias.progresso || {};
      dados.preferencias.progresso[String(canal.id)] = {
        posicao: Math.max(0, Math.round(posicaoSegundos || 0)),
        concluido: false,
        atualizadoEm: new Date().getTime(),
      };
      global.DeltaflixPerfis.salvar();
    },
    marcarConcluido: function () {
      var canal = lista[indice];
      if (!canal || !global.DeltaflixPerfis || !global.DeltaflixPerfis.dadosPerfilAtivo) { return; }
      var dados = global.DeltaflixPerfis.dadosPerfilAtivo();
      dados.preferencias = dados.preferencias || {};
      dados.preferencias.progresso = dados.preferencias.progresso || {};
      dados.preferencias.progresso[String(canal.id)] = {
        posicao: 0,
        concluido: true,
        atualizadoEm: new Date().getTime(),
      };
      global.DeltaflixPerfis.salvar();
    },
    progressoDe: function (idItem) {
      if (!global.DeltaflixPerfis || !global.DeltaflixPerfis.dadosPerfilAtivo) { return null; }
      var dados = global.DeltaflixPerfis.dadosPerfilAtivo();
      var prog = dados && dados.preferencias && dados.preferencias.progresso;
      return prog && prog[String(idItem)] ? prog[String(idItem)] : null;
    },
  };
})(window);

