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
    if (resultadoAtual) { renderResultado(resultadoAtual); }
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
          var anterior = aliasAtual;
          aliasAtual = nomeAlias;
          try { global.localStorage.removeItem(CHAVE_DESCONEXAO); } catch (e0) { /* Credencial protegida permanece salva. */ }
          if (anterior && anterior !== nomeAlias) {
            try {
              global.tizen.keymanager.removeData({ name: anterior });
            } catch (e1) {
              /* A versão nova já está salva; aliases antigos não são exibidos. */
            }
          }
          status("Configuração salva no repositório seguro deste dispositivo.", false);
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

  function importarXtream(config, callback) {
    var base = config.servidor.replace(/\/+$/g, "");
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
      var categorias = null;
      var canais = null;
      var falha = false;
      function finalizar() {
        if (categorias === null || canais === null) {
          return;
        }
        if (falha) {
          callback("A conta respondeu, mas não foi possível importar categorias e canais ao vivo.");
          return;
        }
        callback(null, organizarXtream(categorias, canais, base, config));
      }
      solicitar(urlXtream(base, config.usuario, config.senha, "get_live_categories"), null, function (errCat, bodyCat) {
        try { categorias = errCat ? [] : JSON.parse(bodyCat); } catch (e1) { categorias = []; }
        if (errCat || Object.prototype.toString.call(categorias) !== "[object Array]") { falha = true; categorias = []; }
        finalizar();
      });
      solicitar(urlXtream(base, config.usuario, config.senha, "get_live_streams"), null, function (errCanais, bodyCanais) {
        try { canais = errCanais ? [] : JSON.parse(bodyCanais); } catch (e2) { canais = []; }
        if (errCanais || Object.prototype.toString.call(canais) !== "[object Array]") { falha = true; canais = []; }
        finalizar();
      });
    });
  }

  function organizarXtream(categorias, canais, base, config) {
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
    return {
      tipo: "xtream", categorias: saida, canais: lista, nome: config.nome,
      sourceKey: hashLocal(base + "\n" + config.nome),
      epgUrl: config.epg || base + "/xmltv.php?username=" + encodeURIComponent(config.usuario) + "&password=" + encodeURIComponent(config.senha),
      epgHeaders: null,
    };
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
      resultado.sourceKey = "m3u-" + hashLocal(source.hostname + ":" + source.port + "\n" + config.nome);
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
    if (!resultado.epg || !Object.keys(resultado.epg).length) {
      resultado.epg = agendaCachePara(resultado);
    }
    resultadoAtual = resultado;
    categoriaAtual = resultado.categorias.length ? resultado.categorias[0].id : null;
    renderResultado(resultado);
    var salvo = salvarCatalogoLocal(resultado);
    status("Conexão válida. " + resultado.canais.length + " canais em " + resultado.categorias.length + " categorias." + (salvo ? " Lista local atualizada." : " Não foi possível atualizar o cache local; a lista anterior foi mantida."), !salvo);
    carregarEPG(resultado);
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
    var dados = { versao: 1, tipo: resultado.tipo, nome: resultado.nome, sourceKey: resultado.sourceKey || "", salvoEm: new Date().getTime(), categorias: [], canais: [], epg: {} };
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
    try { global.localStorage.setItem(CHAVE_CATALOGO, JSON.stringify(dados)); return true; }
    catch (e) { return false; }
  }

  function restaurarCatalogo() {
    try {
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
      resultadoAtual = { tipo: dados.tipo || "m3u", nome: dados.nome || "Lista salva", sourceKey: dados.sourceKey || "", canais: canais, categorias: categorias, epg: agendaSalva };
      categoriaAtual = categorias.length ? categorias[0].id : null;
      renderResultado(resultadoAtual);
      texto("iptv-contagem", canais.length + " canais · " + categorias.length + " categorias · lista local");
      texto("iptv-status", "Lista local restaurada. Reprodução disponível após reconectar.");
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
    return String(resultadoAtual ? resultadoAtual.tipo : "iptv") + ":" + String(id);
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
      return;
    }
    texto("iptv-contagem", resultado.canais.length + " canais · " + resultado.categorias.length + " categorias · " + resultado.nome);
    var favoritas = dadosFavoritos();
    for (var i = 0; i < resultado.categorias.length; i += 1) {
      var cat = resultado.categorias[i];
      var botao = document.createElement("button");
      botao.className = "iptv-categoria focusable" + (cat.id === categoriaAtual ? " ativo" : "");
      botao.setAttribute("data-iptv-categoria", cat.id);
      botao.setAttribute("aria-label", cat.nome + ", " + cat.canais.length + " canais");
      botao.textContent = cat.nome + " · " + cat.canais.length;
      categoriasEl.appendChild(botao);
    }
    var escolhida = null;
    for (i = 0; i < resultado.categorias.length; i += 1) {
      if (resultado.categorias[i].id === categoriaAtual) {
        escolhida = resultado.categorias[i];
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
    salvarCatalogoLocal: salvarCatalogoLocal,
    autoConectar: function () {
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
          if (erro) { return; }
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
