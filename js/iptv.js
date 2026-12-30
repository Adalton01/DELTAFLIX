/* DELTAFLIX IPTV setup and import preparation. ES5 / Tizen 4.0. */
(function (global) {
  "use strict";

  var PREFIXO_ALIAS = "deltaflix.iptv.connection.";
  var CHAVE_CATALOGO = "deltaflix.iptv.catalog.v1";
  var CHAVE_DESCONEXAO = "deltaflix.iptv.disconnected.v1";
  var modo = "xtream";
  var aliasAtual = null;
  var resultadoAtual = null;
  var categoriaAtual = null;
  var paginaCanais = 0;
  var somenteFavoritos = false;
  var catalogoTipo = "filmes";
  var generoCatalogo = "todos";
  var categoriaCatalogo = "todas";
  var catalogoPagina = 0;
  var detalheAtual = null;
  var sequenciaConexao = 0;
  var conexaoAtiva = false;
  var requisicoesAbertas = [];

  function elemento(id) {
    return document.getElementById(id);
  }

  function texto(id, valor) {
    var el = elemento(id);
    if (el) {
      el.textContent = valor;
    }
  }

  function status(mensagem, erro) {
    var el = elemento("iptv-status");
    if (el) {
      el.textContent = mensagem;
      el.className = "iptv-status" + (erro ? " erro" : " sucesso");
    }
  }

  /* Aviso independente do cache (nao altera a cor da conexao). */
  function avisoCache(mensagem, aviso) {
    var el = elemento("iptv-aviso-cache");
    if (!el) {
      return;
    }
    if (!mensagem) {
      el.hidden = true;
      el.textContent = "";
      return;
    }
    el.hidden = false;
    el.textContent = mensagem;
    el.className = "iptv-aviso-cache" + (aviso ? " aviso" : " ok");
  }

  function temKeyManager() {
    return !!(
      global.tizen &&
      global.tizen.keymanager &&
      global.tizen.keymanager.getDataAliasList &&
      global.tizen.keymanager.getData &&
      global.tizen.keymanager.saveData
    );
  }

  function obterAliases() {
    var todos = global.tizen.keymanager.getDataAliasList();
    var encontrados = [];
    var i;
    for (i = 0; i < todos.length; i += 1) {
      if (todos[i].name && todos[i].name.indexOf(PREFIXO_ALIAS) === 0) {
        encontrados.push(todos[i]);
      }
    }
    return encontrados;
  }

  function buscarConfigSalva() {
    if (!temKeyManager()) {
      return null;
    }
    var aliases = obterAliases();
    var melhor = null;
    var i;
    for (i = 0; i < aliases.length; i += 1) {
      try {
        var bruto = global.tizen.keymanager.getData({ name: aliases[i].name });
        var config = JSON.parse(bruto);
        if (config && config.savedAt && (!melhor || config.savedAt > melhor.config.savedAt)) {
          melhor = { alias: aliases[i].name, config: config };
        }
      } catch (e) {
        /* Nunca registra nem exibe dados retornados pelo repositório. */
      }
    }
    return melhor;
  }

  /* URL de reprodução de um item VOD/canal da lista ativa (Xtream).
   * - Modo TV (KeyManager): URL direta com credencial em memória.
   * - Modo hospedado (backend): retorna "/api/stream" e grava o caminho
   *   (item.caminhoStream) para o player pedir o bytes via proxy (sem
   *   credencial no navegador). */
  function urlDeReproducao(item) {
    if (!item) { return ""; }
    if (temBackend() && item.caminhoStream) {
      return "/api/stream";
    }
    var config = null;
    try {
      var salvo = buscarConfigSalva();
      if (salvo) { config = salvo.config; }
    } catch (e) { config = null; }
    if (config && config.tipo === "xtream" && config.servidor && config.usuario && config.senha) {
      var tipoApi = item.tipo === "serie" ? "series" : "movie";
      var ext = item.extensao || "mp4";
      return (
        config.servidor.replace(/\/+$/, "") +
        "/" + tipoApi + "/" +
        encodeURIComponent(config.usuario) + "/" +
        encodeURIComponent(config.senha) + "/" +
        encodeURIComponent(item.id) + "." + ext
      );
    }
    /* Fallback: URL já embutida no item (M3U) ou urlStream do card. */
    return String(item.url || item.urlStream || "");
  }

  /* Configuração Xtream ativa em memória (para o player montar o proxy).
   * Retorna apenas o token de sessão — credenciais ficam no servidor. */
  function configAtivaBackend() {
    if (!temBackend()) { return null; }
    if (resultadoAtual && resultadoAtual._configBackend) {
      return resultadoAtual._configBackend;
    }
    return null;
  }
  /* Token de sessão ativo (exposto para o player). */
  function tokenSessao() { return __dfSessaoToken || null; }

  function escolherModo(novoModo) {
    modo = novoModo === "m3u" ? "m3u" : "xtream";
    elemento("iptv-form-xtream").hidden = modo !== "xtream";
    elemento("iptv-form-m3u").hidden = modo !== "m3u";
    var botoes = document.querySelectorAll("[data-iptv-modo]");
    var i;
    for (i = 0; i < botoes.length; i += 1) {
      botoes[i].className =
        "iptv-modo focusable" +
        (botoes[i].getAttribute("data-iptv-modo") === modo ? " ativo" : "");
      botoes[i].setAttribute(
        "aria-pressed",
        botoes[i].getAttribute("data-iptv-modo") === modo ? "true" : "false"
      );
    }
    elemento("iptv-user-xtream").disabled = modo !== "xtream";
    elemento("iptv-pass-xtream").disabled = modo !== "xtream";
    elemento("iptv-user-m3u").disabled = modo !== "m3u";
    elemento("iptv-pass-m3u").disabled = modo !== "m3u";
  }

  function abrir() {
    /* A tela de configuração mostra apenas o estado da conexão; os conteúdos
     * são navegados na interface principal (Início), não aqui. */
    var importacaoEl = elemento("iptv-importacao-secao");
    texto("iptv-contagem", resumoConexao());
    if (importacaoEl) {
      importacaoEl.hidden = !resultadoAtual;
    }
    elemento("iptv-pass-xtream").type = "password";
    elemento("iptv-pass-m3u").type = "password";
    var botoesSenha = document.querySelectorAll("[data-password-target]");
    for (var b = 0; b < botoesSenha.length; b += 1) {
      botoesSenha[b].textContent = "Mostrar senha";
      botoesSenha[b].setAttribute("aria-pressed", "false");
    }
    escolherModo(modo);
    if (!temKeyManager()) {
      aliasAtual = null;
      conexaoAtiva = false;
      sequenciaConexao += 1;
      status(
        "Armazenamento seguro do Tizen indisponível. Credenciais não serão salvas neste navegador.",
        true
      );
    } else {
      try {
        var salvo = buscarConfigSalva();
        if (salvo) {
          aliasAtual = salvo.alias;
          preencher(salvo.config);
          status("Configuração protegida recuperada deste dispositivo.", false);
        } else {
          aliasAtual = null;
          status("Escolha Xtream Codes ou M3U para configurar uma conexão.", false);
        }
      } catch (e) {
        status("Não foi possível acessar o repositório seguro do Tizen.", true);
      }
    }
    escolherModo(modo);
    var primeiro = elemento(modo === "xtream" ? "iptv-nome" : "iptv-nome-m3u");
    if (primeiro) {
      primeiro.focus();
    }
  }

  function preencher(config) {
    if (!config) {
      return;
    }
    modo = config.tipo === "m3u" ? "m3u" : "xtream";
    if (modo === "xtream") {
      elemento("iptv-nome").value = config.nome || "";
      elemento("iptv-servidor").value = config.servidor || "";
      elemento("iptv-user-xtream").value = config.usuario || "";
      elemento("iptv-pass-xtream").value = config.senha || "";
      elemento("iptv-epg-xtream").value = config.epg || "";
    } else {
      elemento("iptv-nome-m3u").value = config.nome || "";
      elemento("iptv-url-m3u").value = config.url || "";
      elemento("iptv-epg").value = config.epg || "";
      elemento("iptv-user-m3u").value = config.usuario || "";
      elemento("iptv-pass-m3u").value = config.senha || "";
    }
  }

  function lerFormulario() {
    if (modo === "xtream") {
      return {
        tipo: "xtream",
        nome: elemento("iptv-nome").value.replace(/^\s+|\s+$/g, ""),
        servidor: elemento("iptv-servidor").value.replace(/^\s+|\s+$/g, ""),
        usuario: elemento("iptv-user-xtream").value.replace(/^\s+|\s+$/g, ""),
        senha: elemento("iptv-pass-xtream").value,
        epg: elemento("iptv-epg-xtream").value.replace(/^\s+|\s+$/g, ""),
      };
    }
    return {
      tipo: "m3u",
      nome: elemento("iptv-nome-m3u").value.replace(/^\s+|\s+$/g, ""),
      url: elemento("iptv-url-m3u").value.replace(/^\s+|\s+$/g, ""),
      epg: elemento("iptv-epg").value.replace(/^\s+|\s+$/g, ""),
      usuario: elemento("iptv-user-m3u").value.replace(/^\s+|\s+$/g, ""),
      senha: elemento("iptv-pass-m3u").value,
    };
  }

  function validar(config) {
    if (!config.nome) {
      return "Informe um nome para a conexão.";
    }
    if (config.tipo === "xtream") {
      if (!config.servidor || !config.usuario || !config.senha) {
        return "Preencha servidor, usuário e senha.";
      }
      if (!validarUrl(config.servidor, true)) {
        return "O servidor deve ser um endereço HTTP ou HTTPS válido, com a porta se necessário.";
      }
      if (config.epg && !validarUrl(config.epg, false)) {
        return "A URL do EPG deve começar com HTTP ou HTTPS.";
      }
      return "";
    }
    if (!config.url) {
      return "Informe a URL da lista M3U.";
    }
    if (!validarUrl(config.url, false)) {
      return "A URL M3U deve começar com HTTP ou HTTPS.";
    }
    if (config.epg && !validarUrl(config.epg, false)) {
      return "A URL do EPG deve começar com HTTP ou HTTPS.";
    }
    return "";
  }

  function validarUrl(valor, servidorBase) {
    if (!/^https?:\/\//i.test(valor)) {
      return false;
    }
    var link = document.createElement("a");
    link.href = valor;
    if (!link.hostname || (link.protocol !== "http:" && link.protocol !== "https:")) {
      return false;
    }
    if (servidorBase && (link.search || link.hash || /player_api\.php/i.test(link.pathname))) {
      return false;
    }
    return true;
  }

  function salvar() {
    var config = lerFormulario();
    var erro = validar(config);
    if (erro) {
      status(erro, true);
      return;
    }
    if (!temKeyManager()) {
      status("Este dispositivo não expõe o armazenamento seguro do Tizen; nada foi salvo.", true);
      return;
    }
    config.savedAt = new Date().getTime();
    var nomeAlias = PREFIXO_ALIAS + config.savedAt + "-" + Math.floor(Math.random() * 1000000);
    try {
      global.tizen.keymanager.saveData(
        nomeAlias,
        JSON.stringify(config),
        null,
        function () {
          aliasAtual = nomeAlias;
          try { global.localStorage.removeItem(CHAVE_DESCONEXAO); } catch (e0) { /* Credencial protegida permanece salva. */ }
          var aliases = obterAliases();
          var falhaLimpeza = false;
          for (var i = 0; i < aliases.length; i += 1) {
            if (aliases[i].name !== nomeAlias) {
              try { global.tizen.keymanager.removeData({ name: aliases[i].name }); }
              catch (e1) { falhaLimpeza = true; }
            }
          }
          status(falhaLimpeza ? "Configuração nova salva; não foi possível remover todas as configurações antigas do KeyManager." : "Configuração salva no repositório seguro. Uma única conexão fica ativa.", falhaLimpeza);
        },
        function () {
          status("O Tizen não conseguiu salvar a configuração no repositório seguro.", true);
        }
      );
    } catch (e) {
      status("O armazenamento seguro do Tizen recusou a configuração.", true);
    }
  }

  function removerCredenciaisProtegidas(limparCampos) {
    if (!temKeyManager()) {
      status("O armazenamento seguro do Tizen não está disponível.", true);
      return false;
    }
    conexaoAtiva = false;
    sequenciaConexao += 1;
    cancelarSolicitacoes();
    if (global.DeltaflixPlayer && global.DeltaflixPlayer.estaAtivo()) { global.DeltaflixPlayer.parar(); }
    try {
      var aliases = obterAliases();
      var i;
      var falhou = false;
      for (i = 0; i < aliases.length; i += 1) {
        try { global.tizen.keymanager.removeData({ name: aliases[i].name }); }
        catch (e1) { falhou = true; }
      }
      if (falhou) {
        status("Algumas configurações não puderam ser removidas do repositório seguro.", true);
        return false;
      }
      aliasAtual = null;
      try { global.localStorage.setItem(CHAVE_DESCONEXAO, "1"); } catch (e2) { /* Não afeta o cache do catálogo. */ }
      if (limparCampos) {
        ["iptv-nome", "iptv-servidor", "iptv-user-xtream", "iptv-pass-xtream", "iptv-epg-xtream", "iptv-nome-m3u", "iptv-url-m3u", "iptv-epg", "iptv-user-m3u", "iptv-pass-m3u"].forEach(function (id) { elemento(id).value = ""; });
      }
      status("Credenciais removidas do KeyManager. A lista local foi preservada.", false);
      return true;
    } catch (e) {
      status("Não foi possível remover as credenciais do repositório seguro.", true);
      return false;
    }
  }

  function excluir() { removerCredenciaisProtegidas(true); }

  function desconectar() {
    conexaoAtiva = false;
    sequenciaConexao += 1;
    cancelarSolicitacoes();
    if (global.DeltaflixPlayer && global.DeltaflixPlayer.estaAtivo()) { global.DeltaflixPlayer.parar(); }
    try { global.localStorage.setItem(CHAVE_DESCONEXAO, "1"); }
    catch (e) { status("Não foi possível guardar a preferência de desconexão; a lista continua preservada.", true); return; }
    status("Desconectado. Canais, categorias, favoritos, histórico e credenciais protegidas foram preservados.", false);
  }

  function confirmarRemocao() {
    elemento("iptv-remover-confirmacao").hidden = false;
    elemento("iptv-remover-confirmacao").scrollIntoView(false);
    elemento("iptv-remover-confirmacao").querySelector("[data-action='confirmar-remover-lista-iptv']").focus();
  }

  function cancelarRemocao() { elemento("iptv-remover-confirmacao").hidden = true; }

  function removerListaConfirmada() {
    if (!removerCredenciaisProtegidas(false)) { return; }
    try { global.localStorage.removeItem(CHAVE_CATALOGO); } catch (e) {
      status("Credenciais removidas, mas o catálogo local não pôde ser apagado.", true);
      return;
    }
    /* Remove também o cache em fatias e o metadado. */
    try {
      global.localStorage.removeItem(CHAVE_CATALOGO_META);
      limparFatiasAntigas();
    } catch (e2) { /* melhor esforço */ }
    /* Remove a sessão persisted (token + config backend). */
    salvarSessaoBackend(null, null);
    var perfis = global.DeltaflixPerfis && global.DeltaflixPerfis.perfis();
    if (perfis) {
      for (var i = 0; i < perfis.length; i += 1) {
        var d = perfis[i].dados;
        if (!d || !d.preferencias) { continue; }
        d.preferencias.iptvFavoritos = [];
        d.preferencias.iptvHistorico = [];
      }
      global.DeltaflixPerfis.salvar();
    }
    resultadoAtual = null;
    categoriaAtual = null;
    renderResultado(null);
    cancelarRemocao();
    status("Lista, favoritos IPTV, histórico IPTV e configuração foram removidos.", false);
  }

  /* ---------- Modo hospedado (backend Vercel) vs modo TV (KeyManager) ----------
   * Na TV existe tizen.keymanager e a chamada pode ir direto ao provedor.
   * No navegador hospedado (Vercel/HTTPS) NAO ha KeyManager e o provedor
   * Xtream e HTTP/sem CORS -> Mixed Content/CORS. Nesses casos o frontend
   * roteia por /api/iptv/connect e /api/stream (server-side). */
  function temBackend() {
    return !(global.tizen && global.tizen.keymanager);
  }

  function origemApi() {
    /* Mesma origem do app (Vercel). Em file:// ou LAN usa caminho relativo. */
    return "/api";
  }

  /* POST JSON ao backend (Vercel Function). */
  function postBackend(caminho, corpo, callback) {
    var xhr = new XMLHttpRequest();
    var concluido = false;
    requisicoesAbertas.push(xhr);
    function finalizar(erro, dados) {
      if (concluido) { return; }
      concluido = true;
      var pos = requisicoesAbertas.indexOf(xhr);
      if (pos >= 0) { requisicoesAbertas.splice(pos, 1); }
      callback(erro, dados);
    }
    xhr.open("POST", origemApi() + caminho, true);
    xhr.timeout = 45000;
    xhr.setRequestHeader("Content-Type", "application/json");
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        if (xhr.status >= 200 && xhr.status < 300) {
          finalizar(null, xhr.responseText);
        } else {
          finalizar(new Error("HTTP " + xhr.status), xhr.responseText);
        }
      }
    };
    xhr.onerror = function () { finalizar(new Error("network")); };
    xhr.ontimeout = function () { finalizar(new Error("timeout")); };
    try {
      xhr.send(JSON.stringify(corpo || {}));
    } catch (e) {
      finalizar(new Error("network"));
    }
  }

  function solicitar(url, cabecalhos, callback) {
    var xhr = new XMLHttpRequest();
    var concluido = false;
    requisicoesAbertas.push(xhr);
    function finalizar(erro, corpo) {
      if (concluido) {
        return;
      }
      concluido = true;
      var pos = requisicoesAbertas.indexOf(xhr);
      if (pos >= 0) { requisicoesAbertas.splice(pos, 1); }
      callback(erro, corpo);
    }
    xhr.open("GET", url, true);
    xhr.timeout = 45000;
    if (cabecalhos) {
      for (var nome in cabecalhos) {
        if (Object.prototype.hasOwnProperty.call(cabecalhos, nome)) {
          xhr.setRequestHeader(nome, cabecalhos[nome]);
        }
      }
    }
    xhr.onreadystatechange = function () {
      if (xhr.readyState === 4) {
        if (xhr.status >= 200 && xhr.status < 300) {
          finalizar(null, xhr.responseText);
        } else {
          finalizar(new Error(xhr.status ? "HTTP " + xhr.status : "network"));
        }
      }
    };
    xhr.onerror = function () {
      finalizar(new Error("network"));
    };
    xhr.ontimeout = function () {
      finalizar(new Error("timeout"));
    };
    try {
      xhr.send(null);
    } catch (e) {
      finalizar(new Error("network"));
    }
  }

  function cancelarSolicitacoes() {
    var abertas = requisicoesAbertas.slice(0);
    for (var i = 0; i < abertas.length; i += 1) {
      try { abertas[i].abort(); } catch (e) { /* Ignora solicitações já concluídas. */ }
    }
    requisicoesAbertas = [];
  }

  function urlXtream(servidor, usuario, senha, acao) {
    var query = "username=" + encodeURIComponent(usuario) + "&password=" + encodeURIComponent(senha);
    if (acao) {
      query += "&action=" + encodeURIComponent(acao);
    }
    return servidor.replace(/\/+$/g, "") + "/player_api.php?" + query;
  }

  function hashLocal(valor) {
    var hash = 0;
    var i;
    valor = String(valor || "");
    for (i = 0; i < valor.length; i += 1) { hash = (hash * 31 + valor.charCodeAt(i)) >>> 0; }
    return hash.toString(36);
  }

  function normalizarArrayXtream(body) {
    var valor = [];
    if (!body) { return []; }
    try {
      var parsed = typeof body === "string" ? JSON.parse(body) : body;
      if (Array.isArray(parsed)) {
        valor = parsed;
      } else if (parsed && typeof parsed === "object") {
        if (parsed.result && Array.isArray(parsed.result)) {
          valor = parsed.result;
        } else if (parsed.categories && Array.isArray(parsed.categories)) {
          valor = parsed.categories;
        } else if (parsed.streams && Array.isArray(parsed.streams)) {
          valor = parsed.streams;
        } else {
          var keys = Object.keys(parsed);
          var isDict = keys.length > 0 && keys.some(function (k) { return typeof parsed[k] === "object" && parsed[k] !== null; });
          if (isDict) {
            valor = keys.map(function (k) { return parsed[k]; });
          } else {
            valor = [];
          }
        }
      }
    } catch (e) {
      valor = [];
    }
    return Array.isArray(valor) ? valor : [];
  }

  function importarXtream(config, callback) {
    var base = config.servidor.replace(/\/+$/g, "");
    if (temBackend()) {
      importarXtreamBackend(config, callback);
      return;
    }
    var credencial = "?username=" + encodeURIComponent(config.usuario) + "&password=" + encodeURIComponent(config.senha);
    solicitar(base + "/player_api.php" + credencial, null, function (erro, corpo) {
      if (erro) {
        callback("Não foi possível alcançar o servidor. Verifique o endereço, a rede, CORS e HTTPS.");
        return;
      }
      var conta;
      try {
        conta = JSON.parse(corpo);
      } catch (e) {
        callback("O servidor respondeu em um formato inesperado.");
        return;
      }
      if (!conta || !conta.user_info || String(conta.user_info.auth) !== "1") {
        callback("O servidor não validou essa conta Xtream Codes.");
        return;
      }
      var respostas = {};
      var endpoints = [
        ["categorias", "get_live_categories", true], ["canais", "get_live_streams", true],
        ["categoriasFilmes", "get_vod_categories", false], ["filmes", "get_vod_streams", false],
        ["categoriasSeries", "get_series_categories", false], ["series", "get_series", false]
      ];
      var pendentes = endpoints.length;
      endpoints.forEach(function (endpoint) {
        solicitar(urlXtream(base, config.usuario, config.senha, endpoint[1]), null, function (err, body) {
          var valor = normalizarArrayXtream(body);
          respostas[endpoint[0]] = valor;
          respostas[endpoint[0] + "Falha"] = !!err || (endpoint[2] && valor.length === 0 && !!err);
          pendentes -= 1;
          if (pendentes) { return; }
          if (respostas.canaisFalha || respostas.categoriasFalha) {
            callback("A conta respondeu, mas não foi possível importar a TV ao vivo. Filmes/séries só são fornecidos por Xtream e podem não estar disponíveis nesta conta.");
            return;
          }
          var resultado = organizarXtream(respostas.categorias, respostas.canais, base, config, respostas);
          resultado.falhasCatalogo = {
            filmes: respostas.filmesFalha || respostas.categoriasFilmesFalha,
            series: respostas.seriesFalha || respostas.categoriasSeriesFalha
          };
          callback(null, resultado);
        });
      });
    });
  }

  /* Importação Xtream via backend (navegador hospedado). Credenciais vão
   * apenas uma vez para /api/iptv/connect (acao=auth) via HTTPS; o backend
   * retorna um token de sessão. As chamadas subsequentes (catálogo) usam o
   * token — as credenciais ficam exclusivamente no servidor. */
  var __dfSessaoToken = null;
  var CHAVE_TOKEN = "deltaflix.iptv.token.v1";
  var CHAVE_CONFIG_BACKEND = "deltaflix.iptv.config.backend.v1";
  function salvarSessaoBackend(token, configBackend) {
    __dfSessaoToken = token;
    try {
      if (token) { global.localStorage.setItem(CHAVE_TOKEN, token); }
      else { global.localStorage.removeItem(CHAVE_TOKEN); }
      if (configBackend) {
        global.localStorage.setItem(CHAVE_CONFIG_BACKEND, JSON.stringify(configBackend));
      }
    } catch (e) { /* localStorage cheio: não bloqueia */ }
  }
  function restaurarSessaoBackend() {
    try {
      var tok = global.localStorage.getItem(CHAVE_TOKEN);
      var cfg = global.localStorage.getItem(CHAVE_CONFIG_BACKEND);
      if (tok && cfg) {
        __dfSessaoToken = tok;
        return JSON.parse(cfg);
      }
    } catch (e) { /* ignore */ }
    return null;
  }
  function importarXtreamBackend(config, callback) {
    var base = config.servidor.replace(/\/+$/g, "");
    /* 1) Autentica — única vez que credenciais saem do navegador. */
    postBackend("/iptv/connect", { servidor: base, usuario: config.usuario, senha: config.senha, acao: "auth" }, function (erroAuth, corpoAuth) {
      if (erroAuth) {
        callback("Não foi possível conectar ao backend. Verifique a configuração do servidor (DELTAFLIX_IPTV_HOSTS) e a rede.");
        return;
      }
      var auth;
      try { auth = JSON.parse(corpoAuth); } catch (e) { auth = null; }
      if (!auth || auth.erro === "host_nao_permitido") {
        callback("O servidor do provedor não está liberado no backend. Configure DELTAFLIX_IPTV_HOSTS no projeto da Vercel.");
        return;
      }
      if (!auth.auth) {
        callback("O servidor não validou essa conta Xtream Codes.");
        return;
      }
      __dfSessaoToken = auth.token || null;
      /* Persiste a sessão no localStorage para sobreviver a F5/reabertura. */
      salvarSessaoBackend(auth.token || null, { servidor: base, usuario: config.usuario });
      /* 2) Busca os endpoints de catálogo usando o token (sem credencial). */
      var pedidos = [
        ["categorias", "live_categories"], ["canais", "live_streams"],
        ["categoriasFilmes", "vod_categories"], ["filmes", "vod_streams"],
        ["categoriasSeries", "series_categories"], ["series", "series_list"],
      ];
      var respostas = {};
      var pendentes = pedidos.length;
      pedidos.forEach(function (p) {
        postBackend("/iptv/connect", { token: __dfSessaoToken, acao: p[1] }, function (err, body) {
          var valor = normalizarArrayXtream(body);
          /* Se o backend retornou um objeto de erro (JSON com "erro"),
           * tratar como falha mesmo com status 200. */
          if (!err && body) {
            try {
              var parsed = JSON.parse(body);
              if (parsed && typeof parsed === "object" && !Array.isArray(parsed) && parsed.erro) {
                err = new Error(parsed.erro);
              }
            } catch (eP) { /* nao é JSON ou é array — ok */ }
          }
          respostas[p[0]] = valor;
          respostas[p[0] + "Falha"] = !!err;
          pendentes -= 1;
          if (pendentes) { return; }
          if (respostas.canaisFalha || respostas.categoriasFalha) {
            callback("A conta respondeu, mas não foi possível importar a TV ao vivo.");
            return;
          }
          var resultado = organizarXtreamBackend(respostas.categorias, respostas.canais, base, config, respostas);
          resultado._configBackend = { token: __dfSessaoToken };
          resultado.falhasCatalogo = {
            filmes: respostas.filmesFalha || respostas.categoriasFilmesFalha,
            series: respostas.seriesFalha || respostas.categoriasSeriesFalha
          };
          callback(null, resultado);
        });
      });
    });
  }

  /* Igual a organizarXtream, mas usa caminhos de stream via backend.
   * O caminhoStream NÃO contém credencial — apenas tipo e ID. O backend
   * resolve o caminho completo a partir do token de sessão. */
  function organizarXtreamBackend(categorias, canais, base, config, vod) {
    var resultado = organizarXtream(categorias, canais, base, config, vod);
    var i;
    for (i = 0; i < resultado.canais.length; i += 1) {
      var c = resultado.canais[i];
      c.url = "/api/stream";
      c.caminhoStream = "live/" + encodeURIComponent(c.id) + (c.extensao ? "." + c.extensao : "");
    }
    var j;
    for (j = 0; j < resultado.filmes.length; j += 1) {
      resultado.filmes[j].url = resultado.filmes[j].extensao ? "/api/stream" : "";
      resultado.filmes[j].caminhoStream = resultado.filmes[j].extensao ? ("movie/" + encodeURIComponent(resultado.filmes[j].id) + "." + resultado.filmes[j].extensao) : "";
    }
    resultado.epgUrl = "";
    return resultado;
  }

  function organizarXtream(categorias, canais, base, config, vod) {
    var grupos = {};
    var lista = [];
    var i;
    for (i = 0; i < categorias.length; i += 1) {
      var cat = categorias[i];
      var cid = String(cat.category_id || "sem-categoria");
      grupos[cid] = {
        id: cid,
        nome: cat.category_name || "Sem categoria",
        canais: [],
      };
    }
    for (i = 0; i < canais.length; i += 1) {
      var canal = canais[i];
      var catId = String(canal.category_id || "sem-categoria");
      if (!grupos[catId]) {
        grupos[catId] = { id: catId, nome: "Sem categoria", canais: [] };
      }
      var ext = String(canal.container_extension || "ts").replace(/[^a-z0-9]/gi, "");
      var item = {
        id: String(canal.stream_id || ""),
        favoriteStableId: String(canal.stream_id || ""),
        epgId: String(canal.epg_channel_id || canal.epg_channel || ""),
        nome: canal.name || "Canal sem nome",
        logo: canal.stream_icon || "",
        categoryId: catId,
        category: grupos[catId].nome,
        url: base + "/live/" + encodeURIComponent(config.usuario) + "/" + encodeURIComponent(config.senha) + "/" + encodeURIComponent(canal.stream_id) + (ext ? "." + ext : ""),
        favorito: false,
        detalhes: null,
      };
      grupos[catId].canais.push(item);
      lista.push(item);
    }
    var saida = [];
    for (var chave in grupos) {
      if (Object.prototype.hasOwnProperty.call(grupos, chave)) {
        saida.push(grupos[chave]);
      }
    }
    vod = vod || {};
    var filmes = organizarVod(vod.categoriasFilmes || [], vod.filmes || [], base, config, "filme");
    var series = organizarVod(vod.categoriasSeries || [], vod.series || [], base, config, "serie");
    return {
      tipo: "xtream", categorias: saida, canais: lista, nome: config.nome,
      filmes: filmes, series: series,
      sourceKey: hashLocal(base + "\n" + config.nome + "\n" + config.usuario),
      epgUrl: config.epg || base + "/xmltv.php?username=" + encodeURIComponent(config.usuario) + "&password=" + encodeURIComponent(config.senha),
      epgHeaders: null,
    };
  }

  function organizarVod(categorias, itens, base, config, tipo) {
    var nomes = {};
    var i;
    for (i = 0; i < categorias.length; i += 1) {
      nomes[String(categorias[i].category_id)] = categorias[i].category_name || "Sem categoria";
    }
    var saida = [];
    for (i = 0; i < itens.length; i += 1) {
      var bruto = itens[i] || {};
      var id = String(tipo === "filme" ? bruto.stream_id || "" : bruto.series_id || "");
      if (!id) { continue; }
      var categoriaId = String(bruto.category_id || "sem-categoria");
      var meta = bruto.info || {};
      var extensao = String(bruto.container_extension || "").replace(/[^a-z0-9]/gi, "");
      var poster = String(tipo === "filme" ? meta.cover_big || bruto.stream_icon || "" : bruto.cover || "");
      if (!/^https?:\/\//i.test(poster)) { poster = ""; }
      var addedText = String(bruto.added || "");
      var ts = /^\d{9,13}$/.test(addedText) ? parseInt(addedText, 10) : 0;
      saida.push({
        id: id, tipo: tipo, nome: String(bruto.name || "Título sem nome"),
        categoriaId: categoriaId, categoria: nomes[categoriaId] || "Sem categoria",
        poster: poster,
        sinopse: String(meta.plot || bruto.plot || ""), genero: String(meta.genre || bruto.genre || ""),
        ano: String(meta.releaseDate || meta.releasedate || bruto.releaseDate || "").match(/\b(?:19|20)\d{2}\b/) ? String(meta.releaseDate || meta.releasedate || bruto.releaseDate).match(/\b(?:19|20)\d{2}\b/)[0] : "",
        classificacao: String(meta.mpaa_rating || meta.age_rating || bruto.mpaa_rating || ""), nota: String(meta.rating || bruto.rating || ""), duracao: String(meta.duration || ""),
        adicionado: isFinite(ts) && ts > 0 ? (ts > 1000000000000 ? ts : ts * 1000) : 0,
        extensao: extensao,
        idFavorito: id, url: tipo === "filme" ? base + "/movie/" + encodeURIComponent(config.usuario) + "/" + encodeURIComponent(config.senha) + "/" + encodeURIComponent(id) + (extensao ? "." + extensao : "") : ""
      });
    }
    return saida;
  }

  function atributoExtinf(linha, chave) {
    var exp = new RegExp("(?:^|\\s)" + chave + '="([^"]*)"', "i");
    var achado = linha.match(exp);
    return achado ? achado[1] : "";
  }

  function importarM3U(conteudo, nomeLista) {
    var linhas = String(conteudo || "").replace(/^\uFEFF/, "").split(/\r?\n/);
    var grupos = {};
    var canais = [];
    var pendente = null;
    var i;
    for (i = 0; i < linhas.length; i += 1) {
      var linha = linhas[i].replace(/^\s+|\s+$/g, "");
      if (linha.indexOf("#EXTINF:") === 0) {
        var virgula = linha.lastIndexOf(",");
        pendente = {
          id: "m3u-" + i,
          tvgId: atributoExtinf(linha, "tvg-id"),
          nome: virgula >= 0 ? linha.substring(virgula + 1).replace(/^\s+|\s+$/g, "") : "Canal sem nome",
          logo: atributoExtinf(linha, "tvg-logo"),
          category: atributoExtinf(linha, "group-title") || "Sem categoria",
          categoryId: atributoExtinf(linha, "group-title") || "sem-categoria",
          favorito: false,
          detalhes: null,
        };
      } else if (linha && linha.charAt(0) !== "#" && pendente) {
        if (/^https?:\/\//i.test(linha)) {
          pendente.url = linha;
          pendente.favoriteStableId = "url-" + hashLocal(linha);
          canais.push(pendente);
          if (!grupos[pendente.categoryId]) {
            grupos[pendente.categoryId] = {
              id: pendente.categoryId,
              nome: pendente.category,
              canais: [],
            };
          }
          grupos[pendente.categoryId].canais.push(pendente);
        }
        pendente = null;
      }
      if (canais.length >= 10000) {
        break;
      }
    }
    var categorias = [];
    for (var id in grupos) {
      if (Object.prototype.hasOwnProperty.call(grupos, id)) {
        categorias.push(grupos[id]);
      }
    }
    return { tipo: "m3u", categorias: categorias, canais: canais, nome: nomeLista || "Lista M3U", sourceKey: "m3u-" + hashLocal(nomeLista || ""), epgUrl: "", epgHeaders: null };
  }

  function resumoConexao() {
    if (!resultadoAtual) {
      return "Nenhuma lista importada nesta sessão.";
    }
    var total = resultadoAtual.canais.length;
    var vod = resultadoAtual.tipo === "xtream" ? (" · " + (resultadoAtual.filmes || []).length + " filmes · " + (resultadoAtual.series || []).length + " séries") : "";
    return "Conectado com sucesso. " + total + " canais em " + resultadoAtual.categorias.length + " categorias" + vod + ". Conteúdos disponíveis na tela Início.";
  }

  function conectar() {
    var config = lerFormulario();
    var erro = validar(config);
    if (erro) {
      status(erro, true);
      return;
    }
    try { global.localStorage.removeItem(CHAVE_DESCONEXAO); } catch (e0) { /* Conecta nesta sessão mesmo assim. */ }
    var idConexao = ++sequenciaConexao;
    conexaoAtiva = true;
    cancelarSolicitacoes();
    status("Conectando ao servidor informado…", false);
    if (config.tipo === "xtream") {
      importarXtream(config, function (falha, resultado) {
        if (!conexaoAtiva || idConexao !== sequenciaConexao) { return; }
        if (falha) {
          status(falha, true);
          return;
        }
        concluirImportacao(resultado);
      });
      return;
    }
    var cabecalhos = null;
    if (config.usuario || config.senha) {
      try {
        cabecalhos = {
          Authorization:
            "Basic " +
            global.btoa(unescape(encodeURIComponent(config.usuario + ":" + config.senha))),
        };
      } catch (e) {
        status("Não foi possível preparar a autenticação M3U neste navegador.", true);
        return;
      }
    }
    solicitar(config.url, cabecalhos, function (falhaM3U, conteudo) {
      if (!conexaoAtiva || idConexao !== sequenciaConexao) { return; }
      if (falhaM3U) {
        status("Não foi possível baixar a lista. Verifique URL, autenticação, rede e CORS.", true);
        return;
      }
      var resultado = importarM3U(conteudo, config.nome);
      if (!resultado.canais.length) {
        status("A resposta não contém entradas #EXTINF com canais e URLs HTTP/HTTPS.", true);
        return;
      }
      resultado.epgUrl = config.epg || "";
      var source = document.createElement("a");
      source.href = config.url;
      resultado.sourceKey = "m3u-" + hashLocal(source.hostname + ":" + source.port + "\n" + config.nome + "\n" + config.usuario);
      if (config.usuario || config.senha) {
        try {
          resultado.epgHeaders = {
            Authorization: "Basic " + global.btoa(unescape(encodeURIComponent(config.usuario + ":" + config.senha))),
          };
        } catch (e1) {
          resultado.epgHeaders = null;
        }
      }
      concluirImportacao(resultado);
    });
  }

  function concluirImportacao(resultado) {
    if (resultado.falhasCatalogo && (resultado.falhasCatalogo.filmes || resultado.falhasCatalogo.series)) {
      try {
        var anteriorBruto = global.localStorage.getItem(CHAVE_CATALOGO);
        var anterior = anteriorBruto ? JSON.parse(anteriorBruto) : null;
        if (anterior && anterior.sourceKey === resultado.sourceKey) {
          if (resultado.falhasCatalogo.filmes) { resultado.filmes = anterior.filmes || []; }
          if (resultado.falhasCatalogo.series) { resultado.series = anterior.series || []; }
        }
      } catch (e0) { /* Cache anterior inválido não interrompe uma nova importação válida. */ }
    }
    if (!resultado.epg || !Object.keys(resultado.epg).length) {
      resultado.epg = agendaCachePara(resultado);
    }
    resultadoAtual = resultado;
    categoriaAtual = resultado.categorias.length ? resultado.categorias[0].id : null;
    var salvo = salvarCatalogoLocal(resultado);
    var importacaoEl = elemento("iptv-importacao-secao");
    if (importacaoEl) { importacaoEl.hidden = false; }
    texto("iptv-contagem", resumoConexao());
    var contagemVod = resultado.tipo === "xtream" ? " " + (resultado.filmes || []).length + " filmes e " + (resultado.series || []).length + " séries importados." : " M3U disponibiliza os itens entregues pela playlist; não foi informado um catálogo VOD separado.";
    var falhaVod = resultado.falhasCatalogo && (resultado.falhasCatalogo.filmes || resultado.falhasCatalogo.series);
    /* Conexão bem-sucedida SEMPRE em verde; o estado do cache vira um
     * aviso independente (nunca pinta a conexão de sucesso como erro). */
    status(
      "Conectado com sucesso. " +
        resultado.canais.length +
        " canais em " +
        resultado.categorias.length +
        " categorias." +
        contagemVod +
        (falhaVod ? " Alguns endpoints de filmes/séries não responderam." : ""),
      false,
    );
    avisoCache(
      salvo
        ? "Catálogo local atualizado."
        : "A atualização do cache local não foi concluída (armazenamento cheio); a lista anterior foi mantida. A reprodução continua disponível nesta sessão.",
      !salvo,
    );
    atualizarHomeIptv();
    carregarEPG(resultado);
  }

  /* Notifica o shell (main.js) para re-renderizar a interface principal com o catálogo da lista. */
  function atualizarHomeIptv() {
    if (global.DeltaflixShell && global.DeltaflixShell.recarregarCatalogoIptv) {
      global.DeltaflixShell.recarregarCatalogoIptv();
    }
  }

  function agendaCachePara(resultado) {
    var agenda = {};
    if (!resultado.sourceKey) { return agenda; }
    try {
      var bruto = global.localStorage.getItem(CHAVE_CATALOGO);
      var cache = bruto ? JSON.parse(bruto) : null;
      if (!cache || cache.sourceKey !== resultado.sourceKey || !cache.epg) { return agenda; }
      var ids = {};
      var i;
      for (i = 0; i < resultado.canais.length; i += 1) { ids[String(resultado.canais[i].id)] = true; }
      var agora = new Date().getTime();
      for (var id in cache.epg) {
        if (Object.prototype.hasOwnProperty.call(cache.epg, id) && ids[String(id)]) {
          var saved = cache.epg[id];
          var atual = saved.atual ? { titulo: saved.atual.titulo, inicio: new Date(saved.atual.inicio), fim: new Date(saved.atual.fim) } : null;
          var proximo = saved.proximo ? { titulo: saved.proximo.titulo, inicio: new Date(saved.proximo.inicio), fim: new Date(saved.proximo.fim) } : null;
          if (atual && (!isFinite(atual.inicio.getTime()) || !isFinite(atual.fim.getTime()) || atual.fim.getTime() <= agora)) { atual = null; }
          if (proximo && (!isFinite(proximo.inicio.getTime()) || !isFinite(proximo.fim.getTime()) || proximo.fim.getTime() <= agora)) { proximo = null; }
          if (!atual && proximo && proximo.inicio.getTime() <= agora) { atual = proximo; proximo = null; }
          if (atual || proximo) { agenda[id] = { atual: atual, proximo: proximo }; }
        }
      }
    } catch (e) { return {}; }
    return agenda;
  }

  function salvarCatalogoLocal(resultado) {
    var dados = { versao: 1, tipo: resultado.tipo, nome: resultado.nome, sourceKey: resultado.sourceKey || "", salvoEm: new Date().getTime(), categorias: [], canais: [], filmes: [], series: [], epg: {} };
    var i;
    var idsAtuais = {};
    for (i = 0; i < resultado.canais.length; i += 1) {
      var c = resultado.canais[i];
      idsAtuais[String(c.id)] = true;
      dados.canais.push({ id: String(c.id), favoriteStableId: c.favoriteStableId || "", tvgId: c.tvgId || "", epgId: c.epgId || "", nome: String(c.nome || "Canal sem nome"), categoryId: String(c.categoryId || "sem-categoria") });
    }
    for (i = 0; i < resultado.categorias.length; i += 1) {
      var cat = resultado.categorias[i];
      var ids = [];
      for (var j = 0; j < cat.canais.length; j += 1) { ids.push(String(cat.canais[j].id)); }
      dados.categorias.push({ id: String(cat.id), nome: String(cat.nome || "Sem categoria"), channelIds: ids });
    }
    function salvarItens(lista, destino) {
      for (var n = 0; lista && n < lista.length; n += 1) {
        var item = lista[n];
        var salvo = { id: String(item.id), tipo: item.tipo, nome: String(item.nome || "Título sem nome"), categoriaId: String(item.categoriaId || "sem-categoria"), categoria: String(item.categoria || "Sem categoria"), poster: String(item.poster || ""), sinopse: String(item.sinopse || ""), genero: String(item.genero || ""), ano: String(item.ano || ""), classificacao: String(item.classificacao || ""), nota: String(item.nota || ""), duracao: String(item.duracao || ""), adicionado: Number(item.adicionado) || 0, extensao: item.extensao || "" };
        if (item.episodios) { salvo.episodios = item.episodios.map(function (ep) { return { id: ep.id, temporada: ep.temporada, episodio: ep.episodio, nome: ep.nome, sinopse: ep.sinopse || "", classificacao: ep.classificacao || "", extensao: ep.extensao || "" }; }); }
        destino.push(salvo);
      }
    }
    salvarItens(resultado.filmes, dados.filmes);
    salvarItens(resultado.series, dados.series);
    var agendaResultado = resultado.epg || {};
    var temAgenda = false;
    for (var agendaAtualId in agendaResultado) {
      if (Object.prototype.hasOwnProperty.call(agendaResultado, agendaAtualId)) { temAgenda = true; break; }
    }
    if (!temAgenda && resultado.sourceKey) {
      try {
        var anteriorBruto = global.localStorage.getItem(CHAVE_CATALOGO);
        var anteriorDados = anteriorBruto ? JSON.parse(anteriorBruto) : null;
        if (anteriorDados && anteriorDados.sourceKey === resultado.sourceKey && anteriorDados.epg) { agendaResultado = anteriorDados.epg; }
      } catch (e0) { /* Cache EPG antigo inválido: a lista atual ainda pode ser gravada. */ }
    }
    if (agendaResultado) {
      for (var epgId in agendaResultado) {
        if (Object.prototype.hasOwnProperty.call(agendaResultado, epgId) && idsAtuais[String(epgId)]) {
          var agenda = agendaResultado[epgId];
          dados.epg[epgId] = {
            atual: agenda.atual ? { titulo: agenda.atual.titulo, inicio: agenda.atual.inicio.toISOString(), fim: agenda.atual.fim.toISOString() } : null,
            proximo: agenda.proximo ? { titulo: agenda.proximo.titulo, inicio: agenda.proximo.inicio.toISOString(), fim: agenda.proximo.fim.toISOString() } : null,
          };
        }
      }
    }
    /* Grava em fatias por categoria para nao estourar a cota do localStorage
     * com dezenas de milhares de itens em um unico setItem. Cada chave
     * carrega no maximo um bloco; itens VOD sao persistidos enxutos
     * (sem sinopse/episodios) — os dados completos permanecem em memoria
     * durante a sessao e sao recarregados sob demanda. */
    var gravado = gravarCatalogoEmFatias(dados);
    return gravado;
  }

  var CHAVE_CATALOGO_META = "deltaflix.iptv.catalog.meta.v1";
  var PREFIXO_FATIA = "deltaflix.iptv.catalog.fat.";
  var LIMITE_CANAIS_POR_FATIA = 800;
  var LIMITE_VOD_POR_FATIA = 1500;

  function chaveFatia(indice) {
    return PREFIXO_FATIA + indice;
  }

  function limparFatiasAntigas() {
    var i = 0;
    while (true) {
      try {
        if (global.localStorage.getItem(chaveFatia(i)) === null) { break; }
        global.localStorage.removeItem(chaveFatia(i));
      } catch (e) { break; }
      i += 1;
      if (i > 40) { break; }
    }
  }

  /* Enxuga um item VOD para persistencia (mantem o suficiente para
   * exibir nome/categoria/poster sem reconsultar o provedor). */
  function vodEnxuto(item) {
    return {
      id: String(item.id),
      tipo: item.tipo,
      nome: String(item.nome || "Título sem nome"),
      categoriaId: String(item.categoriaId || "sem-categoria"),
      categoria: String(item.categoria || "Sem categoria"),
      poster: String(item.poster || ""),
      genero: String(item.genero || ""),
      ano: String(item.ano || ""),
      classificacao: String(item.classificacao || ""),
      nota: String(item.nota || ""),
    };
  }

  function gravarCatalogoEmFatias(dados) {
    try {
      limparFatiasAntigas();
      var fatia = 0;
      var idx = 0;
      var buffer = [];
      function flush() {
        if (!buffer.length) { return; }
        global.localStorage.setItem(chaveFatia(fatia), JSON.stringify(buffer));
        buffer = [];
        fatia += 1;
      }
      /* Canais + categorias primeiro (mais criticos para a TV ao vivo). */
      for (var i = 0; i < dados.canais.length; i += 1) {
        buffer.push(["c", dados.canais[i]]);
        if (buffer.length >= LIMITE_CANAIS_POR_FATIA) { flush(); }
      }
      for (var k = 0; k < dados.categorias.length; k += 1) {
        buffer.push(["g", dados.categorias[k]]);
        if (buffer.length >= LIMITE_CANAIS_POR_FATIA) { flush(); }
      }
      /* VOD enxuto. */
      for (var f = 0; f < dados.filmes.length; f += 1) {
        buffer.push(["fm", vodEnxuto(dados.filmes[f])]);
        if (buffer.length >= LIMITE_VOD_POR_FATIA) { flush(); }
      }
      for (var s = 0; s < dados.series.length; s += 1) {
        buffer.push(["sr", vodEnxuto(dados.series[s])]);
        if (buffer.length >= LIMITE_VOD_POR_FATIA) { flush(); }
      }
      flush();
      /* Metadado leve sempre em uma chave propria. */
      global.localStorage.setItem(
        CHAVE_CATALOGO_META,
        JSON.stringify({
          versao: 2,
          tipo: dados.tipo,
          nome: dados.nome,
          sourceKey: dados.sourceKey || "",
          salvoEm: dados.salvoEm,
          fatias: fatia,
          nCanais: dados.canais.length,
          nCategorias: dados.categorias.length,
          nFilmes: dados.filmes.length,
          nSeries: dados.series.length,
        }),
      );
      return true;
    } catch (e) {
      return false;
    }
  }

  function restaurarCatalogo() {
    try {
      var metaBruto0 = global.localStorage.getItem(CHAVE_CATALOGO_META);
      if (metaBruto0) {
        var meta = JSON.parse(metaBruto0);
        var canaisN = [];
        var porIdN = {};
        var catsBrutas = [];
        var filmesN = [];
        var seriesN = [];
        var idxF = 0;
        while (idxF < (meta.fatias || 0)) {
          var fatiaBruta = global.localStorage.getItem(chaveFatia(idxF));
          idxF += 1;
          if (fatiaBruta === null) { break; }
          var pares = JSON.parse(fatiaBruta);
          for (var pp = 0; pp < pares.length; pp += 1) {
            var tp = pares[pp][0];
            var ob = pares[pp][1];
            if (tp === "c") {
              var cn = { id: String(ob.id), favoriteStableId: ob.favoriteStableId || "", tvgId: ob.tvgId || "", epgId: ob.epgId || "", nome: ob.nome || "Canal sem nome", categoryId: String(ob.categoryId || "sem-categoria"), category: "Sem categoria", url: "", logo: "", favorito: false, detalhes: null };
              canaisN.push(cn);
              porIdN[cn.id] = cn;
            } else if (tp === "g") {
              catsBrutas.push(ob);
            } else if (tp === "fm") {
              filmesN.push(ob);
            } else if (tp === "sr") {
              seriesN.push(ob);
            }
          }
        }
        var catsN = [];
        for (var gcn = 0; gcn < catsBrutas.length; gcn += 1) {
          var sc = catsBrutas[gcn];
          var grp = { id: String(sc.id), nome: sc.nome || "Sem categoria", canais: [] };
          var idl = sc.channelIds || [];
          for (var jl = 0; jl < idl.length; jl += 1) {
            if (porIdN[String(idl[jl])]) {
              porIdN[String(idl[jl])].category = grp.nome;
              grp.canais.push(porIdN[String(idl[jl])]);
            }
          }
          catsN.push(grp);
        }
        resultadoAtual = { tipo: meta.tipo || "m3u", nome: meta.nome || "Lista salva", sourceKey: meta.sourceKey || "", canais: canaisN, categorias: catsN, filmes: filmesN, series: seriesN, epg: {} };
        categoriaAtual = catsN.length ? catsN[0].id : null;
        texto("iptv-contagem", resumoConexao());
        texto("iptv-status", "Lista local restaurada (" + canaisN.length + " canais, " + filmesN.length + " filmes, " + seriesN.length + " séries). Reprodução disponível após reconectar.");
        if (global.DeltaflixShell && global.DeltaflixShell.recarregarCatalogoIptv) {
          global.DeltaflixShell.recarregarCatalogoIptv();
        }
        return true;
      }
      var bruto = global.localStorage.getItem(CHAVE_CATALOGO);
      if (!bruto) { return false; }
      var dados = JSON.parse(bruto);
      if (!dados || dados.versao !== 1 || !dados.canais || !dados.categorias || dados.canais.length > 100000) { return false; }
      var canais = [];
      var porId = {};
      var i;
      for (i = 0; i < dados.canais.length; i += 1) {
        var salvo = dados.canais[i];
        var canal = { id: String(salvo.id), favoriteStableId: salvo.favoriteStableId || "", tvgId: salvo.tvgId || "", epgId: salvo.epgId || "", nome: salvo.nome || "Canal sem nome", categoryId: String(salvo.categoryId || "sem-categoria"), category: "Sem categoria", url: "", logo: "", favorito: false, detalhes: null };
        canais.push(canal);
        porId[canal.id] = canal;
      }
      var categorias = [];
      for (i = 0; i < dados.categorias.length; i += 1) {
        var salvoCat = dados.categorias[i];
        var grupo = { id: String(salvoCat.id), nome: salvoCat.nome || "Sem categoria", canais: [] };
        for (var j = 0; j < salvoCat.channelIds.length; j += 1) {
          if (porId[String(salvoCat.channelIds[j])]) {
            porId[String(salvoCat.channelIds[j])].category = grupo.nome;
            grupo.canais.push(porId[String(salvoCat.channelIds[j])]);
          }
        }
        categorias.push(grupo);
      }
      var agendaSalva = {};
      var agora = new Date().getTime();
      if (dados.epg) {
        for (var eid in dados.epg) {
          if (Object.prototype.hasOwnProperty.call(dados.epg, eid)) {
            var salvoPrograma = dados.epg[eid];
            agendaSalva[eid] = {
              atual: salvoPrograma.atual ? { titulo: salvoPrograma.atual.titulo, inicio: new Date(salvoPrograma.atual.inicio), fim: new Date(salvoPrograma.atual.fim) } : null,
              proximo: salvoPrograma.proximo ? { titulo: salvoPrograma.proximo.titulo, inicio: new Date(salvoPrograma.proximo.inicio), fim: new Date(salvoPrograma.proximo.fim) } : null,
            };
            if (agendaSalva[eid].atual && (!isFinite(agendaSalva[eid].atual.inicio.getTime()) || !isFinite(agendaSalva[eid].atual.fim.getTime()) || agendaSalva[eid].atual.fim.getTime() <= agora)) { agendaSalva[eid].atual = null; }
            if (agendaSalva[eid].proximo && (!isFinite(agendaSalva[eid].proximo.inicio.getTime()) || !isFinite(agendaSalva[eid].proximo.fim.getTime()) || agendaSalva[eid].proximo.fim.getTime() <= agora)) { agendaSalva[eid].proximo = null; }
            if (!agendaSalva[eid].atual && agendaSalva[eid].proximo && agendaSalva[eid].proximo.inicio.getTime() <= agora) {
              agendaSalva[eid].atual = agendaSalva[eid].proximo;
              agendaSalva[eid].proximo = null;
            }
            if (!agendaSalva[eid].atual && !agendaSalva[eid].proximo) { delete agendaSalva[eid]; }
          }
        }
      }
      resultadoAtual = { tipo: dados.tipo || "m3u", nome: dados.nome || "Lista salva", sourceKey: dados.sourceKey || "", canais: canais, categorias: categorias, filmes: dados.filmes || [], series: dados.series || [], epg: agendaSalva };
      categoriaAtual = categorias.length ? categorias[0].id : null;
      texto("iptv-contagem", resumoConexao());
      texto("iptv-status", "Lista local restaurada. Reprodução disponível após reconectar.");
      if (global.DeltaflixShell && global.DeltaflixShell.recarregarCatalogoIptv) {
        global.DeltaflixShell.recarregarCatalogoIptv();
      }
      return true;
    } catch (e) { return false; }
  }

  function carregarEPG(resultado) {
    if (!resultado.epgUrl) {
      texto("iptv-epg-status", Object.keys(resultado.epg || {}).length ? "Programação local disponível; não há URL EPG configurada para atualizar." : "URL EPG não configurada.");
      return;
    }
    solicitar(resultado.epgUrl, resultado.epgHeaders, function (erro, xml) {
      if (!conexaoAtiva || resultadoAtual !== resultado) { return; }
      if (erro) {
        texto("iptv-epg-status", Object.keys(resultado.epg || {}).length ? "XMLTV não disponível; exibindo a última programação local salva." : "XMLTV não disponível; os canais seguem utilizáveis.");
        if (global.DeltaflixPlayer) { global.DeltaflixPlayer.aplicarEPG(resultado.epg || {}); }
        return;
      }
      try {
        resultado.epg = global.DeltaflixEPG.analisar(xml, resultado.canais);
        salvarCatalogoLocal(resultado);
        texto("iptv-epg-status", "Programação XMLTV atualizada.");
        if (global.DeltaflixPlayer) { global.DeltaflixPlayer.aplicarEPG(resultado.epg); }
      } catch (e) {
        texto("iptv-epg-status", Object.keys(resultado.epg || {}).length ? "XMLTV inválido; exibindo a última programação local salva." : "O XML recebido não contém programação XMLTV válida.");
      }
    });
  }

  function favoritoKey(canal) {
    var id = canal.favoriteStableId || canal.tvgId || canal.epgId || canal.id;
    return String(canal.tipo || (resultadoAtual ? resultadoAtual.tipo : "iptv")) + ":" + String(id);
  }

  function dadosFavoritos() {
    if (!global.DeltaflixPerfis || !global.DeltaflixPerfis.perfilAtivo()) { return []; }
    var dados = global.DeltaflixPerfis.dadosPerfilAtivo();
    if (!dados.preferencias) { dados.preferencias = {}; }
    if (!dados.preferencias.iptvFavoritos) { dados.preferencias.iptvFavoritos = []; }
    if (!dados.preferencias.iptvHistorico) { dados.preferencias.iptvHistorico = []; }
    return dados.preferencias.iptvFavoritos;
  }

  function alternarFavorito(canal) {
    var favs = dadosFavoritos();
    var chave = favoritoKey(canal);
    var i = favs.indexOf(chave);
    if (i < 0) { favs.push(chave); }
    else { favs.splice(i, 1); }
    global.DeltaflixPerfis.salvar();
    renderResultado(resultadoAtual);
  }

  function renderResultado(resultado) {
    var categoriasEl = elemento("iptv-categorias");
    var canaisEl = elemento("iptv-canais");
    categoriasEl.innerHTML = "";
    canaisEl.innerHTML = "";
    if (!resultado) {
      texto("iptv-contagem", "Nenhuma lista importada nesta sessão.");
      var catalogoEl = elemento("iptv-catalogo-vod");
      if (catalogoEl) { catalogoEl.innerHTML = ""; }
      detalheAtual = null;
      return;
    }
    var parental = global.DeltaflixParental;
    var categoriasVisiveis = [];
    var totalCanaisVisiveis = 0;
    for (var ci = 0; ci < resultado.categorias.length; ci += 1) {
      var catFonte = resultado.categorias[ci];
      var canaisPermitidos = parental ? parental.filter(catFonte.canais || []) : (catFonte.canais || []).slice(0);
      if (canaisPermitidos.length) {
        categoriasVisiveis.push({ id: catFonte.id, nome: catFonte.nome, canais: canaisPermitidos });
        totalCanaisVisiveis += canaisPermitidos.length;
      }
    }
    texto("iptv-contagem", totalCanaisVisiveis + " canais · " + categoriasVisiveis.length + " categorias · " + resultado.nome);
    renderCatalogo(resultado);
    var favoritas = dadosFavoritos();
    for (var i = 0; i < categoriasVisiveis.length; i += 1) {
      var cat = categoriasVisiveis[i];
      var botao = document.createElement("button");
      botao.className = "iptv-categoria focusable" + (cat.id === categoriaAtual ? " ativo" : "");
      botao.setAttribute("data-iptv-categoria", cat.id);
      botao.setAttribute("aria-label", cat.nome + ", " + cat.canais.length + " canais");
      botao.textContent = cat.nome + " · " + cat.canais.length;
      categoriasEl.appendChild(botao);
    }
    var escolhida = null;
    for (i = 0; i < categoriasVisiveis.length; i += 1) {
      if (categoriasVisiveis[i].id === categoriaAtual) {
        escolhida = categoriasVisiveis[i];
        break;
      }
    }
    if (!escolhida) {
      return;
    }
    var visiveis = [];
    for (i = 0; i < escolhida.canais.length; i += 1) {
      if (!somenteFavoritos || favoritas.indexOf(favoritoKey(escolhida.canais[i])) >= 0) { visiveis.push(escolhida.canais[i]); }
    }
    var inicio = paginaCanais * 100;
    var limite = Math.min(visiveis.length, inicio + 100);
    for (i = inicio; i < limite; i += 1) {
      var linha = document.createElement("div");
      linha.className = "iptv-canal-item";
      var abrirCanal = document.createElement("button");
      abrirCanal.className = "iptv-canal-abrir focusable";
      abrirCanal.setAttribute("data-iptv-canal", String(resultado.canais.indexOf(visiveis[i])));
      abrirCanal.textContent = (i + 1) + ". " + visiveis[i].nome;
      var favorito = document.createElement("button");
      favorito.className = "iptv-favorito focusable";
      favorito.setAttribute("data-iptv-favorito", String(resultado.canais.indexOf(visiveis[i])));
      var favoritoSelecionado = favoritas.indexOf(favoritoKey(visiveis[i])) >= 0;
      favorito.setAttribute("aria-pressed", favoritoSelecionado ? "true" : "false");
      favorito.setAttribute("aria-label", favoritoSelecionado ? "Remover dos favoritos" : "Adicionar aos favoritos");
      favorito.textContent = favoritoSelecionado ? "★" : "☆";
      linha.appendChild(abrirCanal);
      linha.appendChild(favorito);
      canaisEl.appendChild(linha);
    }
    if (visiveis.length > 100) {
      var paginacao = document.createElement("div");
      paginacao.className = "iptv-paginacao";
      var anterior = document.createElement("button");
      anterior.className = "action-button action-secondary focusable";
      anterior.setAttribute("data-iptv-page", "previous");
      anterior.disabled = paginaCanais === 0;
      anterior.textContent = "‹ Canais anteriores";
      var infoPagina = document.createElement("span");
      infoPagina.textContent = "Página " + (paginaCanais + 1) + " de " + Math.ceil(visiveis.length / 100);
      var seguinte = document.createElement("button");
      seguinte.className = "action-button action-secondary focusable";
      seguinte.setAttribute("data-iptv-page", "next");
      seguinte.disabled = limite >= visiveis.length;
      seguinte.textContent = "Mais canais ›";
      paginacao.appendChild(anterior);
      paginacao.appendChild(infoPagina);
      paginacao.appendChild(seguinte);
      canaisEl.appendChild(paginacao);
    }
  }

  function classificarGeneros(item) {
    var termos = String(item.genero || "").toLowerCase();
    var grupos = [["Ação", /action|a[cç][aã]o/], ["Aventura", /adventure|aventura/], ["Animação", /animation|anima[cç][aã]o|cartoon/], ["Comédia", /comedy|com[eé]dia/], ["Documentário", /documentary|document[aá]rio/], ["Drama", /drama/], ["Ficção científica", /science fiction|sci.?fi|fic[cç][aã]o cient[ií]fica/], ["Romance", /romance|romantic/], ["Suspense", /thriller|suspense/], ["Terror", /horror|terror/]];
    var encontrados = [];
    for (var i = 0; i < grupos.length; i += 1) { if (grupos[i][1].test(termos)) { encontrados.push(grupos[i][0]); } }
    if (!encontrados.length) { encontrados.push(termos ? "Outros gêneros identificados" : "Gênero não informado"); }
    return encontrados;
  }
  function classificarGenero(item) { return classificarGeneros(item)[0]; }
  function imagemHttp(valor) { valor = String(valor || ""); return /^https?:\/\//i.test(valor) ? valor : ""; }

  function renderCatalogo(resultado) {
    var area = elemento("iptv-catalogo-vod");
    if (!area) { return; }
    area.innerHTML = "";
    var dadosOriginais = catalogoTipo === "series" ? (resultado.series || []) : (resultado.filmes || []);
    var dados = global.DeltaflixParental ? global.DeltaflixParental.filter(dadosOriginais) : dadosOriginais.slice(0);
    if (generoCatalogo === "lancamentos") { dados.sort(function (a, b) { return (Number(b.adicionado) || 0) - (Number(a.adicionado) || 0); }); }
    var titulo = document.createElement("h2");
    titulo.textContent = catalogoTipo === "series" ? "Séries da lista" : "Filmes da lista";
    area.appendChild(titulo);
    var tabs = document.createElement("div");
    tabs.className = "iptv-vod-tabs";
    [["filmes", "Filmes", resultado.filmes || []], ["series", "Séries", resultado.series || []]].forEach(function (tab) {
      var button = document.createElement("button");
      button.className = "action-button action-secondary focusable";
      button.setAttribute("data-vod-tipo", tab[0]);
      button.setAttribute("aria-pressed", catalogoTipo === tab[0] ? "true" : "false");
      button.textContent = tab[1] + " (" + tab[2].length + ")";
      tabs.appendChild(button);
    });
    area.appendChild(tabs);
    var genres = {};
    var sourceCategories = {};
    for (var g = 0; g < dados.length; g += 1) { var gList = classificarGeneros(dados[g]); for (var gi = 0; gi < gList.length; gi += 1) { genres[gList[gi]] = true; } sourceCategories[String(dados[g].categoria || "Sem categoria")] = true; }
    var genreList = document.createElement("div");
    genreList.className = "iptv-vod-tabs";
    var genKeys = ["todos", "lancamentos"];
    for (var genre in genres) { if (Object.prototype.hasOwnProperty.call(genres, genre)) { genKeys.push(genre); } }
    genKeys.forEach(function (genre) {
      var button = document.createElement("button");
      button.className = "iptv-categoria focusable" + (generoCatalogo === genre ? " ativo" : "");
      button.setAttribute("data-vod-genero", genre);
      button.textContent = genre === "todos" ? "Todos os gêneros" : (genre === "lancamentos" ? "Lançamentos" : genre);
      genreList.appendChild(button);
    });
    area.appendChild(genreList);
    var categoryList = document.createElement("div"); categoryList.className = "iptv-vod-tabs";
    var categoryAll = document.createElement("button"); categoryAll.className = "iptv-categoria focusable" + (categoriaCatalogo === "todas" ? " ativo" : ""); categoryAll.setAttribute("data-vod-categoria", "todas"); categoryAll.textContent = "Todas as categorias"; categoryList.appendChild(categoryAll);
    for (var categoryName in sourceCategories) {
      if (Object.prototype.hasOwnProperty.call(sourceCategories, categoryName)) {
        var categoryButton = document.createElement("button"); categoryButton.className = "iptv-categoria focusable" + (categoriaCatalogo === categoryName ? " ativo" : ""); categoryButton.setAttribute("data-vod-categoria", categoryName); categoryButton.textContent = categoryName; categoryList.appendChild(categoryButton);
      }
    }
    area.appendChild(categoryList);
    var grid = document.createElement("div");
    grid.className = "iptv-vod-grid";
    var filtrados = [];
    for (var f = 0; f < dados.length; f += 1) {
      if (generoCatalogo === "lancamentos" && (!dados[f].adicionado || new Date().getTime() - dados[f].adicionado > 180 * 86400000)) { continue; }
      if (generoCatalogo !== "todos" && generoCatalogo !== "lancamentos" && classificarGeneros(dados[f]).indexOf(generoCatalogo) < 0) { continue; }
      if (categoriaCatalogo !== "todas" && String(dados[f].categoria || "Sem categoria") !== categoriaCatalogo) { continue; }
      filtrados.push(dados[f]);
    }
    dados = filtrados;
    var inicioCatalogo = catalogoPagina * 60;
    var limiteCatalogo = Math.min(dados.length, inicioCatalogo + 60);
    var contagem = 0;
    for (var i = inicioCatalogo; i < limiteCatalogo; i += 1) {
      var cartao = document.createElement("div");
      cartao.className = "iptv-vod-card-wrap";
      var card = document.createElement("button");
      card.className = "iptv-vod-card focusable";
      card.setAttribute("data-vod-item", dados[i].id);
      card.setAttribute("aria-label", dados[i].nome + (dados[i].ano ? ", " + dados[i].ano : ""));
      if (dados[i].poster) {
        var img = document.createElement("img");
        img.src = dados[i].poster;
        img.alt = "Capa de " + dados[i].nome;
        img.onerror = function () { this.hidden = true; };
        card.appendChild(img);
      } else {
        var semCapa = document.createElement("span");
        semCapa.className = "iptv-vod-sem-capa";
        semCapa.textContent = "Capa indisponível";
        card.appendChild(semCapa);
      }
      var nome = document.createElement("span");
      nome.className = "iptv-vod-title";
      nome.textContent = dados[i].nome;
      card.appendChild(nome);
      var categoria = document.createElement("span");
      categoria.className = "iptv-vod-meta";
      categoria.textContent = [dados[i].ano, classificarGeneros(dados[i]).join(", "), dados[i].categoria].filter(Boolean).join(" · ");
      card.appendChild(categoria);
      cartao.appendChild(card);
      var fav = document.createElement("button");
      var favoritados = dadosFavoritos();
      var favOn = favoritados.indexOf(favoritoKey(dados[i])) >= 0;
      fav.className = "iptv-favorito focusable";
      fav.setAttribute("data-vod-favorito", dados[i].id);
      fav.setAttribute("aria-pressed", favOn ? "true" : "false");
      fav.setAttribute("aria-label", favOn ? "Remover dos favoritos deste perfil" : "Adicionar aos favoritos deste perfil");
      fav.textContent = favOn ? "★ Favorito" : "☆ Favorito";
      cartao.appendChild(fav);
      grid.appendChild(cartao);
      contagem += 1;
    }
    area.appendChild(grid);
    if (dados.length > 60) {
      var pageControls = document.createElement("div"); pageControls.className = "iptv-vod-tabs";
      var prev = document.createElement("button"); prev.className = "action-button action-secondary focusable"; prev.setAttribute("data-vod-page", "previous"); prev.disabled = catalogoPagina === 0; prev.textContent = "‹ Anterior"; pageControls.appendChild(prev);
      var pageText = document.createElement("span"); pageText.textContent = "Página " + (catalogoPagina + 1) + " de " + Math.ceil(dados.length / 60); pageControls.appendChild(pageText);
      var next = document.createElement("button"); next.className = "action-button action-secondary focusable"; next.setAttribute("data-vod-page", "next"); next.disabled = limiteCatalogo >= dados.length; next.textContent = "Próxima ›"; pageControls.appendChild(next);
      area.appendChild(pageControls);
    }
    if (!dados.length) {
      var empty = document.createElement("p");
      empty.className = "iptv-vod-vazio";
      empty.textContent = resultado.tipo === "m3u" ? "Esta lista M3U contém canais ao vivo; ela não fornece um catálogo separado de filmes ou séries." : "A fonte não forneceu itens nesta categoria.";
      area.appendChild(empty);
    }
    renderDetalhe(area);
  }

  function renderDetalhe(area) {
    var box = document.createElement("section");
    box.className = "iptv-vod-detail";
    if (!detalheAtual) { box.hidden = true; area.appendChild(box); return; }
    box.hidden = false;
    var heading = document.createElement("h2"); heading.textContent = detalheAtual.nome; box.appendChild(heading);
    if (detalheAtual.poster) { var capa = document.createElement("img"); capa.className = "iptv-vod-detail-poster"; capa.src = detalheAtual.poster; capa.alt = "Capa de " + detalheAtual.nome; capa.onerror = function () { this.hidden = true; }; box.appendChild(capa); }
    var fields = [["Sinopse", detalheAtual.sinopse], ["Ano", detalheAtual.ano], ["Gênero informado pela fonte", detalheAtual.genero], ["Classificação indicativa", detalheAtual.classificacao], ["Nota informada pela fonte", detalheAtual.nota], ["Duração", detalheAtual.duracao], ["Categoria da fonte", detalheAtual.categoria]];
    for (var i = 0; i < fields.length; i += 1) { if (fields[i][1]) { var p = document.createElement("p"); p.textContent = fields[i][0] + ": " + fields[i][1]; box.appendChild(p); } }
    if (!detalheAtual.sinopse && !detalheAtual.ano && !detalheAtual.genero && !detalheAtual.classificacao && !detalheAtual.nota) { var absent = document.createElement("p"); absent.textContent = "A fonte não forneceu sinopse, ano, gênero ou classificação para este título."; box.appendChild(absent); }
    if (detalheAtual.tipo === "filme") {
      var play = document.createElement("button"); play.className = "action-button action-primary focusable"; play.setAttribute("data-vod-play", detalheAtual.id); var rotuloRetomar = rotuloRetomada(detalheAtual); play.textContent = rotuloRetomar ? "Retomar" : "Reproduzir filme"; play.disabled = !detalheAtual.url; box.appendChild(play);
      if (rotuloRetomar) { var info = document.createElement("p"); info.className = "iptv-retomada-info"; info.textContent = "Progresso salvo: " + rotuloRetomar; box.appendChild(info); }
    } else {
      var episodes = detalheAtual.episodios || [];
      var visibleEpisodeCount = 0;
      for (i = 0; i < episodes.length; i += 1) {
        var episode = episodes[i];
        var episodeForPolicy = { classificacao: episode.classificacao || detalheAtual.classificacao || "" };
        if (global.DeltaflixParental && global.DeltaflixParental.isBlocked(episodeForPolicy)) { continue; }
        visibleEpisodeCount += 1;
        var ep = document.createElement("button"); ep.className = "action-button action-secondary focusable iptv-episode"; ep.setAttribute("data-vod-episode", String(i)); ep.textContent = "Temporada " + (episode.temporada || "—") + " · Episódio " + (episode.episodio || "—") + " · " + (episode.nome || "Título não informado") + (episode.sinopse ? " — " + episode.sinopse : ""); ep.disabled = !episode.url; box.appendChild(ep);
        /* Progresso por episódio: concluído (ícone verde) ou ponto de retomada. */
        var progEp = progressoDe(String(detalheAtual.id) + ":" + episode.id);
        if (progEp) {
          var rotulo = document.createElement("span");
          rotulo.className = progEp.concluido ? "iptv-episode-concluido" : "iptv-episode-retomada";
          rotulo.textContent = progEp.concluido ? "✔ Concluído" : (progEp.posicao > 30 ? "Retomar em " + Math.floor(progEp.posicao / 60) + ":" + ("0" + (progEp.posicao % 60)).slice(-2) : "");
          if (rotulo.textContent) { ep.appendChild(document.createTextNode(" ")); ep.appendChild(rotulo); }
        }
      }
      if (episodes.length && !visibleEpisodeCount) { var restricted = document.createElement("p"); restricted.textContent = "Os episódios disponíveis estão ocultos pelas proteções deste perfil."; box.appendChild(restricted); }
      if (!episodes.length) { var load = document.createElement("button"); load.className = "action-button action-secondary focusable"; load.setAttribute("data-vod-load-episodes", detalheAtual.id); load.textContent = "Carregar temporadas e episódios"; box.appendChild(load); }
    }
    area.appendChild(box);
  }

  function carregarDetalheItem(item) {
    if (item && global.DeltaflixParental && global.DeltaflixParental.isBlocked(item)) { detalheAtual = null; renderCatalogo(resultadoAtual); return; }
    detalheAtual = item;
    if (!item || !resultadoAtual || resultadoAtual.tipo !== "xtream") { renderCatalogo(resultadoAtual); return; }
    var salvo = buscarConfigSalva();
    if (!salvo || !salvo.config || salvo.config.tipo !== "xtream") { renderCatalogo(resultadoAtual); return; }
    var cfg = salvo.config;
    if (item.tipo === "filme" && !item.url && item.extensao) { item.url = cfg.servidor.replace(/\/+$/g, "") + "/movie/" + encodeURIComponent(cfg.usuario) + "/" + encodeURIComponent(cfg.senha) + "/" + encodeURIComponent(item.id) + "." + item.extensao; }
    if (item.tipo === "filme" && (!item.url || !item.sinopse || !item.genero || !item.ano || !item.classificacao || !item.nota)) {
      solicitar(urlXtream(cfg.servidor, cfg.usuario, cfg.senha, "get_vod_info") + "&vod_id=" + encodeURIComponent(item.id), null, function (erro, corpo) {
        if (erro) { renderCatalogo(resultadoAtual); return; }
        try {
          var resposta = JSON.parse(corpo) || {};
          var info = resposta.info || {};
          item.sinopse = item.sinopse || String(info.plot || "");
          item.genero = item.genero || String(info.genre || "");
          item.classificacao = item.classificacao || String(info.mpaa_rating || info.age_rating || "");
          item.nota = item.nota || String(info.rating || "");
          var data = String(info.releaseDate || info.releasedate || "").match(/\b(?:19|20)\d{2}\b/);
          item.ano = item.ano || (data ? data[0] : "");
          item.poster = item.poster || imagemHttp(info.cover_big);
          item.url = item.url || "";
          var movie = resposta.movie_data || {};
          var ext = String(movie.container_extension || "").replace(/[^a-z0-9]/gi, "");
          if (ext) { item.url = cfg.servidor.replace(/\/+$/g, "") + "/movie/" + encodeURIComponent(cfg.usuario) + "/" + encodeURIComponent(cfg.senha) + "/" + encodeURIComponent(item.id) + "." + ext; }
        } catch (e) { /* Metadados incompletos permanecem explicitamente vazios. */ }
        salvarCatalogoLocal(resultadoAtual);
        renderCatalogo(resultadoAtual);
      });
      texto("iptv-status", "Consultando detalhes disponíveis na fonte…");
      renderCatalogo(resultadoAtual);
      return;
    }
    if (item.tipo === "serie" && (!item.episodios || (item.episodios.length && !item.episodios[0].url))) {
      solicitar(urlXtream(cfg.servidor, cfg.usuario, cfg.senha, "get_series_info") + "&series_id=" + encodeURIComponent(item.id), null, function (erroSerie, bodySerie) {
        if (!erroSerie) {
          try {
            var respostaSerie = JSON.parse(bodySerie) || {};
            var infoSerie = respostaSerie.info || {};
            item.sinopse = item.sinopse || String(infoSerie.plot || "");
            item.genero = item.genero || String(infoSerie.genre || "");
            item.classificacao = item.classificacao || String(infoSerie.mpaa_rating || infoSerie.age_rating || "");
            item.nota = item.nota || String(infoSerie.rating || "");
            var anoSerie = String(infoSerie.releaseDate || infoSerie.releasedate || "").match(/\b(?:19|20)\d{2}\b/);
            item.ano = item.ano || (anoSerie ? anoSerie[0] : "");
            item.poster = item.poster || imagemHttp(infoSerie.cover);
            item.episodios = [];
            var seasons = respostaSerie.episodes || {};
            for (var season in seasons) {
              if (!Object.prototype.hasOwnProperty.call(seasons, season) || Object.prototype.toString.call(seasons[season]) !== "[object Array]") { continue; }
              for (var e = 0; e < seasons[season].length; e += 1) {
                var ep = seasons[season][e] || {};
                var ext = String(ep.container_extension || "").replace(/[^a-z0-9]/gi, "");
                item.episodios.push({ id: String(ep.id || ""), temporada: String(ep.season || season), episodio: String(ep.episode_num || ep.episode || ""), nome: String(ep.title || ep.name || ""), sinopse: String(ep.info && ep.info.plot || ""), classificacao: String(ep.info && (ep.info.mpaa_rating || ep.info.age_rating) || ep.mpaa_rating || ep.age_rating || ""), extensao: ext, url: ext ? cfg.servidor.replace(/\/+$/g, "") + "/series/" + encodeURIComponent(cfg.usuario) + "/" + encodeURIComponent(cfg.senha) + "/" + encodeURIComponent(ep.id) + "." + ext : "" });
              }
            }
          } catch (e2) { item.episodios = []; }
        }
        salvarCatalogoLocal(resultadoAtual);
        renderCatalogo(resultadoAtual);
      });
      texto("iptv-status", "Consultando temporadas e episódios disponíveis…");
      renderCatalogo(resultadoAtual);
      return;
    }
    renderCatalogo(resultadoAtual);
  }

  function salvarHistoricoPerfil(item) {
    if (!global.DeltaflixPerfis || !global.DeltaflixPerfis.dadosPerfilAtivo) { return; }
    var dados = global.DeltaflixPerfis.dadosPerfilAtivo();
    dados.preferencias = dados.preferencias || {};
    dados.preferencias.iptvHistorico = dados.preferencias.iptvHistorico || [];
    var key = favoritoKey(item);
    var lista = dados.preferencias.iptvHistorico;
    var pos = lista.indexOf(key);
    if (pos >= 0) { lista.splice(pos, 1); }
    lista.unshift(key);
    if (lista.length > 50) { lista.length = 50; }
    global.DeltaflixPerfis.salvar();
  }

  /* ---------- Progresso de reprodução por episódio (Prioridade 3) ---------- */
  function progressoDe(idItem) {
    if (!global.DeltaflixPlayer || !global.DeltaflixPlayer.progressoDe) { return null; }
    return global.DeltaflixPlayer.progressoDe(idItem);
  }
  function rotuloRetomada(item) {
    var p = progressoDe(item.id);
    if (!p) { return ""; }
    if (p.concluido) { return "✔ Concluído"; }
    if (p.posicao > 30) { return "Retomar em " + Math.floor(p.posicao / 60) + ":" + ("0" + (p.posicao % 60)).slice(-2); }
    return "";
  }
  /* Salva o progresso quando o usuário interromre a reprodução (pausar/voltar). */
  function salvarProgressoAtual() {
    if (!global.DeltaflixPlayer || !global.DeltaflixPlayer.salvarProgresso) { return; }
    var canal = resultadoAtual && resultadoAtual.canais ? null : null;
    /* O player salva pelo índice atual da sua lista; aqui só garantimos a persistência. */
    global.DeltaflixPlayer.salvarProgresso(0);
  }

  function alternarSenha(botao) {
    var alvo = elemento(botao.getAttribute("data-password-target"));
    if (!alvo) {
      return;
    }
    var mostrar = alvo.type === "password";
    alvo.type = mostrar ? "text" : "password";
    botao.textContent = mostrar ? "Ocultar senha" : "Mostrar senha";
    botao.setAttribute("aria-pressed", mostrar ? "true" : "false");
  }

  document.addEventListener("click", function (event) {
    var alvo = event.target;
    if (!alvo) {
      return;
    }
    if (alvo.hasAttribute("data-iptv-modo")) {
      modo = alvo.getAttribute("data-iptv-modo");
      escolherModo(modo);
    } else if (alvo.hasAttribute("data-vod-tipo")) {
      catalogoTipo = alvo.getAttribute("data-vod-tipo") === "series" ? "series" : "filmes";
      generoCatalogo = "todos";
      categoriaCatalogo = "todas";
      catalogoPagina = 0;
      detalheAtual = null;
      renderCatalogo(resultadoAtual);
    } else if (alvo.hasAttribute("data-vod-genero")) {
      generoCatalogo = alvo.getAttribute("data-vod-genero") || "todos";
      catalogoPagina = 0;
      renderCatalogo(resultadoAtual);
    } else if (alvo.hasAttribute("data-vod-categoria")) {
      categoriaCatalogo = alvo.getAttribute("data-vod-categoria") || "todas";
      catalogoPagina = 0;
      renderCatalogo(resultadoAtual);
    } else if (alvo.hasAttribute("data-vod-page")) {
      catalogoPagina += alvo.getAttribute("data-vod-page") === "next" ? 1 : -1;
      if (catalogoPagina < 0) { catalogoPagina = 0; }
      renderCatalogo(resultadoAtual);
    } else if (alvo.hasAttribute("data-vod-item")) {
      var listaVod = catalogoTipo === "series" ? (resultadoAtual && resultadoAtual.series || []) : (resultadoAtual && resultadoAtual.filmes || []);
      var itemVod = null;
      for (var iv = 0; iv < listaVod.length; iv += 1) { if (String(listaVod[iv].id) === alvo.getAttribute("data-vod-item")) { itemVod = listaVod[iv]; break; } }
      if (itemVod) { carregarDetalheItem(itemVod); }
    } else if (alvo.hasAttribute("data-vod-favorito")) {
      var listaFavoritaVod = catalogoTipo === "series" ? (resultadoAtual && resultadoAtual.series || []) : (resultadoAtual && resultadoAtual.filmes || []);
      for (var fv = 0; fv < listaFavoritaVod.length; fv += 1) {
        if (String(listaFavoritaVod[fv].id) === alvo.getAttribute("data-vod-favorito")) {
          if (global.DeltaflixParental && global.DeltaflixParental.isBlocked(listaFavoritaVod[fv])) { texto("iptv-status", "Este título está oculto pelas proteções do perfil."); return; }
          alternarFavorito(listaFavoritaVod[fv]); break;
        }
      }
    } else if (alvo.hasAttribute("data-vod-load-episodes")) {
      if (detalheAtual) { detalheAtual.episodios = null; carregarDetalheItem(detalheAtual); }
    } else if (alvo.hasAttribute("data-vod-play")) {
      if (detalheAtual && global.DeltaflixParental && global.DeltaflixParental.isBlocked(detalheAtual)) { texto("iptv-status", "Este filme está oculto pelas proteções do perfil."); return; }
      if (detalheAtual && detalheAtual.url && global.DeltaflixPlayer) { salvarHistoricoPerfil(detalheAtual); global.DeltaflixPlayer.iniciar([detalheAtual], detalheAtual, {}, { tipo: "FILME" }); }
    } else if (alvo.hasAttribute("data-vod-episode")) {
      var epIndex = parseInt(alvo.getAttribute("data-vod-episode"), 10);
      var episodio = detalheAtual && detalheAtual.episodios && detalheAtual.episodios[epIndex];
      if (episodio && global.DeltaflixParental && global.DeltaflixParental.isBlocked({ classificacao: episodio.classificacao || (detalheAtual && detalheAtual.classificacao) || "" })) { texto("iptv-status", "Este episódio está oculto pelas proteções do perfil."); return; }
      if (episodio && !episodio.url && episodio.extensao) {
        var configSeries = buscarConfigSalva();
        if (configSeries && configSeries.config) { episodio.url = configSeries.config.servidor.replace(/\/+$/g, "") + "/series/" + encodeURIComponent(configSeries.config.usuario) + "/" + encodeURIComponent(configSeries.config.senha) + "/" + encodeURIComponent(episodio.id) + "." + episodio.extensao; }
      }
      if (episodio && episodio.url && global.DeltaflixPlayer) { salvarHistoricoPerfil({ id: detalheAtual.id + ":" + episodio.id, tipo: "episodio" }); global.DeltaflixPlayer.iniciar([episodio], episodio, {}, { tipo: "SÉRIE · TEMPORADA " + episodio.temporada + " · EPISÓDIO " + episodio.episodio }); }
    } else if (alvo.hasAttribute("data-iptv-categoria")) {
      categoriaAtual = alvo.getAttribute("data-iptv-categoria");
      paginaCanais = 0;
      renderResultado(resultadoAtual);
      var botoesCategoria = document.querySelectorAll("[data-iptv-categoria]");
      for (var i = 0; i < botoesCategoria.length; i += 1) {
        if (botoesCategoria[i].getAttribute("data-iptv-categoria") === categoriaAtual) {
          botoesCategoria[i].focus();
          break;
        }
      }
    } else if (alvo.hasAttribute("data-iptv-canal")) {
      var indiceCanal = parseInt(alvo.getAttribute("data-iptv-canal"), 10);
      var canal = resultadoAtual && resultadoAtual.canais[indiceCanal];
      if (canal && global.DeltaflixParental && global.DeltaflixParental.isBlocked(canal)) { texto("iptv-status", "Este canal está oculto pelas proteções do perfil."); return; }
      if (canal && global.DeltaflixPlayer) {
        if (!canal.url) {
          status("Este canal está na lista local. Conecte ao provedor para obter o endereço de reprodução.", true);
          return;
        }
        var dadosPerfil = global.DeltaflixPerfis.dadosPerfilAtivo();
        dadosPerfil.preferencias.iptvHistorico = dadosPerfil.preferencias.iptvHistorico || [];
        var hist = dadosPerfil.preferencias.iptvHistorico;
        var key = favoritoKey(canal);
        var pos = hist.indexOf(key);
        if (pos >= 0) { hist.splice(pos, 1); }
        hist.unshift(key);
        if (hist.length > 50) { hist.length = 50; }
        global.DeltaflixPerfis.salvar();
        global.DeltaflixPlayer.iniciar(resultadoAtual.canais, canal, resultadoAtual.epg || {});
      }
    } else if (alvo.hasAttribute("data-iptv-favorito")) {
      var canalFavorito = resultadoAtual && resultadoAtual.canais[parseInt(alvo.getAttribute("data-iptv-favorito"), 10)];
      if (canalFavorito && global.DeltaflixPerfis) { alternarFavorito(canalFavorito); }
    } else if (alvo.hasAttribute("data-password-target")) {
      alternarSenha(alvo);
    } else if (alvo.hasAttribute("data-iptv-filtro-favoritos")) {
      somenteFavoritos = !somenteFavoritos;
      paginaCanais = 0;
      alvo.textContent = somenteFavoritos ? "Mostrar todos os canais" : "Mostrar favoritos do perfil";
      renderResultado(resultadoAtual);
    } else if (alvo.hasAttribute("data-iptv-page")) {
      paginaCanais += alvo.getAttribute("data-iptv-page") === "next" ? 1 : -1;
      if (paginaCanais < 0) { paginaCanais = 0; }
      renderResultado(resultadoAtual);
      var paginas = document.querySelectorAll("[data-iptv-page]");
      for (var p = 0; p < paginas.length; p += 1) {
        if (paginas[p].getAttribute("data-iptv-page") === (alvo.getAttribute("data-iptv-page") === "next" ? "next" : "previous")) { paginas[p].focus(); break; }
      }
    }
  });

  global.DeltaflixIPTV = {
    abrir: abrir,
    salvar: salvar,
    excluir: excluir,
    desconectar: desconectar,
    confirmarRemocao: confirmarRemocao,
    cancelarRemocao: cancelarRemocao,
    removerListaConfirmada: removerListaConfirmada,
    conectar: conectar,
    restaurarCatalogo: restaurarCatalogo,
    catalogoAtual: function () { return resultadoAtual; },
    urlDeReproducao: urlDeReproducao,
    configAtivaBackend: configAtivaBackend,
    tokenSessao: tokenSessao,
    salvarCatalogoLocal: salvarCatalogoLocal,
    autoConectar: function () {
      /* Modo hospedado (backend): restaura sessão do localStorage. */
      if (temBackend()) {
        var cfgBackend = restaurarSessaoBackend();
        if (cfgBackend && __dfSessaoToken) {
          /* Tenta usar o token salvo para buscar o catálogo. */
          var idConexao = ++sequenciaConexao;
          conexaoAtiva = true;
          cancelarSolicitacoes();
          var pedidos = [
            ["categorias", "live_categories"], ["canais", "live_streams"],
            ["categoriasFilmes", "vod_categories"], ["filmes", "vod_streams"],
            ["categoriasSeries", "series_categories"], ["series", "series_list"],
          ];
          var respostas = {};
          var pendentes = pedidos.length;
          pedidos.forEach(function (p) {
            postBackend("/iptv/connect", { token: __dfSessaoToken, acao: p[1] }, function (err, body) {
              var valor = normalizarArrayXtream(body);
              respostas[p[0]] = valor;
              respostas[p[0] + "Falha"] = !!err;
              pendentes -= 1;
              if (pendentes) { return; }
              if (respostas.canaisFalha || respostas.categoriasFalha) {
                /* Sessão expirou: limpa e não reconecta automaticamente. */
                salvarSessaoBackend(null, null);
                return;
              }
              var resultado = organizarXtreamBackend(respostas.categorias, respostas.canais, cfgBackend.servidor, cfgBackend, respostas);
              resultado._configBackend = { token: __dfSessaoToken };
              concluirImportacao(resultado);
            });
          });
          return true;
        }
        /* Sem token salvo: tenta restaurar do catálogo em cache (localStorage). */
        return restaurarCatalogo();
      }
      /* Modo TV (KeyManager): fluxo original. */
      var salvo;
      try { salvo = buscarConfigSalva(); }
      catch (e) { return false; }
      try { if (global.localStorage.getItem(CHAVE_DESCONEXAO) === "1") { return false; } }
      catch (e0) { /* Continua a recuperação protegida. */ }
      if (!salvo || !salvo.config) { return false; }
      var config = salvo.config;
      aliasAtual = salvo.alias;
      if (validar(config)) { return false; }
      if (config.tipo === "xtream") {
        var idConexao = ++sequenciaConexao;
        conexaoAtiva = true;
        cancelarSolicitacoes();
        importarXtream(config, function (erro, resultado) {
          if (!conexaoAtiva || idConexao !== sequenciaConexao) { return; }
          if (erro) {
            status("Falha na conexão IPTV: " + String(erro.message || erro), true);
            return;
          }
          concluirImportacao(resultado);
        });
      } else {
        preencher(config);
        modo = "m3u";
        escolherModo(modo);
        conectar();
      }
      return true;
    },
    voltarALista: function () { renderResultado(resultadoAtual); },
    importarM3U: importarM3U,
    validarUrl: validarUrl,
    lerFormulario: lerFormulario,
    buscarConfigSalva: buscarConfigSalva,
    organizarXtream: organizarXtream,
    modoAtual: function () { return modo; },
    resultadoAtual: function () { return resultadoAtual; },
  };
})(window);
