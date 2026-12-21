/* DELTAFLIX — Navegação, renderização dinâmica e tela Explorar (Etapas 2 e 3)
 * ES5 puro, compatível com Chromium M56 / Tizen 4.0. */
(function () {
  "use strict";

  var focusableSelector = ".focusable";
  var toast = document.getElementById("toast");
  var toastTimer = null;
  var rowsContainer = document.getElementById("rows-container");
  var minhaLista = []; /* Espelho da lista do perfil ativo (Etapa 5) */
  var heroAtual = null; /* Conteúdo exibido no banner */
  var telaAtual = "inicio"; /* inclui as telas de configuração */
  var generoAberto = null; /* Gênero em exibição na tela Explorar */
  var cardOrigem = null; /* Card que originou a navegação (foco de retorno) */
  var cardOrigemRowId = null;
  var cardOrigemScrollLeft = null;
  var perfilPendenteAposPin = null;
  var perfilParentalSelecionado = null;
  var sequenciaFileira = 0;
  var avisouFalhaPersistenciaPerfil = false;

  /* ---------- Toast ---------- */

  function showMessage(message) {
    if (!toast) {
      return;
    }
    toast.textContent = message;
    toast.className = "toast is-visible";
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.className = "toast";
    }, 2600);
  }

  /* ---------- Foco ---------- */

  function focusElement(element) {
    if (!element) {
      return;
    }
    element.focus();
    if (element.className && element.className.indexOf("poster-card") !== -1) {
      var rowParent = element.parentNode;
      while (rowParent && rowParent.className !== "poster-row") {
        rowParent = rowParent.parentNode;
      }
      if (rowParent) {
        garantirCardVisivel(rowParent, element);
        return;
      }
    }
    /* Garante visibilidade integral: rola o mínimo necessário em ambos eixos. */
    if (element.scrollIntoViewIfNeeded) {
      element.scrollIntoViewIfNeeded(false);
    } else if (element.scrollIntoView) {
      element.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  function getFocusableElements() {
    var all = document.querySelectorAll(focusableSelector);
    var visible = [];
    var i;
    for (i = 0; i < all.length; i += 1) {
      if (
        !all[i].disabled &&
        all[i].getAttribute("aria-hidden") !== "true" &&
        all[i].offsetParent !== null
      ) {
        visible.push(all[i]);
      }
    }
    return visible;
  }

  function moveFocus(direction) {
    var elements = getFocusableElements();
    var current = document.activeElement;
    var currentRect, currentX, currentY;
    var best = null;
    var bestScore = Infinity;
    var i;

    if (!current || !current.matches || !current.matches(focusableSelector)) {
      focusElement(document.getElementById("nav-home"));
      return;
    }

    currentRect = current.getBoundingClientRect();
    currentX = currentRect.left + currentRect.width / 2;
    currentY = currentRect.top + currentRect.height / 2;

    for (i = 0; i < elements.length; i += 1) {
      var candidate = elements[i];
      var rect = candidate.getBoundingClientRect();
      var x = rect.left + rect.width / 2;
      var y = rect.top + rect.height / 2;
      var primary =
        direction === "left"
          ? currentX - x
          : direction === "right"
            ? x - currentX
            : direction === "up"
              ? currentY - y
              : y - currentY;

      if (primary <= 2) {
        continue;
      }

      /* Penaliza candidatos muito fora do eixo cruzado (mantém a coluna). */
      var cross =
        direction === "left" || direction === "right"
          ? Math.abs(y - currentY)
          : Math.abs(x - currentX);
      var alignBonus =
        (direction === "left" || direction === "right") && cross < rect.height
          ? -40
          : 0;
      var score = primary + cross * 2.4 + alignBonus;
      if (score < bestScore) {
        bestScore = score;
        best = candidate;
      }
    }

    if (best) {
      focusElement(best);
    }
  }

  /* ---------- Renderização de cards e fileiras ---------- */

  function posterInnerHTML(item) {
    var palavras = item.titulo.toUpperCase().split(" ");
    var linha1 =
      palavras.length > 1
        ? palavras.slice(0, Math.ceil(palavras.length / 2)).join(" ")
        : palavras[0];
    var linha2 =
      palavras.length > 1
        ? palavras.slice(Math.ceil(palavras.length / 2)).join(" ")
        : "";
    return (
      '<span class="poster-art"><span class="poster-sun"></span><span class="poster-shape"></span>' +
      '<span class="poster-word">' +
      linha1 +
      (linha2 ? "<br/>" + linha2 : "") +
      "</span>" +
      '<span class="poster-number">' +
      item.classificacao +
      " · " +
      item.ano +
      "</span></span>" +
      '<span class="poster-info"><span class="poster-title">' +
      item.titulo +
      "</span>" +
      '<span class="poster-genre">' +
      item.categoria +
      " · " +
      item.ano +
      "</span></span>"
    );
  }

  function criarCard(item) {
    var btn = document.createElement("button");
    btn.className = "poster-card focusable " + item.capa;
    btn.setAttribute("data-id", item.id);
    btn.setAttribute("data-title", item.titulo);
    btn.setAttribute(
      "aria-label",
      item.titulo + ", " + item.categoria + " · " + item.ano
    );
    if (item.imagem && /^https?:\/\//i.test(item.imagem)) {
      /* Card com cartaz real da lista IPTV: lazy-load para não disparar
       * dezenas de requisições de imagem simultâneas na TV. */
      btn.className += " poster-card-real";
      btn.setAttribute("data-imagem", item.imagem);
      btn.innerHTML = posterCapaInnerHTML(item);
    } else {
      btn.innerHTML = posterInnerHTML(item);
    }
    return btn;
  }

  /* Carrega as imagens lazy dos cards da tela visível em lotes pequenos
   * (6 por vez, a cada 150ms), evitando travar o main thread da TV. */
  function carregarLoteImagens() {
    if (window.__dfxImagemTimer) {
      window.clearTimeout(window.__dfxImagemTimer);
    }
    var pendentes = document.querySelectorAll(
      ".poster-card[data-imagem]:not([data-imagem-carregada])"
    );
    if (!pendentes.length) {
      return;
    }
    var i;
    for (i = 0; i < pendentes.length && i < 6; i += 1) {
      var card = pendentes[i];
      var img = document.createElement("img");
      img.className = "poster-art-img";
      img.alt = "";
      img.setAttribute("data-id", card.getAttribute("data-id") || "");
      img.onerror = function () {
        /* Falha de imagem: remove e mantém a arte genérica do card. */
        this.parentNode.removeChild(this);
      };
      img.src = card.getAttribute("data-imagem");
      var arte = card.querySelector(".poster-art");
      if (arte) {
        arte.insertBefore(img, arte.firstChild);
      }
      card.setAttribute("data-imagem-carregada", "1");
    }
    if (pendentes.length > 6) {
      window.__dfxImagemTimer = window.setTimeout(carregarLoteImagens, 150);
    }
  }

  /* Cartaz real (fundo) sobre a arte genérica, com título por cima. */
  function posterCapaInnerHTML(item) {
    var palavras = item.titulo.toUpperCase().split(" ");
    var linha1 =
      palavras.length > 1
        ? palavras.slice(0, Math.ceil(palavras.length / 2)).join(" ")
        : palavras[0];
    var linha2 =
      palavras.length > 1
        ? palavras.slice(Math.ceil(palavras.length / 2)).join(" ")
        : "";
    return (
      '<span class="poster-art poster-art-com-capa"><span class="poster-sun"></span><span class="poster-shape"></span>' +
      '<span class="poster-word poster-word-capa">' +
      linha1 +
      (linha2 ? "<br/>" + linha2 : "") +
      "</span>" +
      '<span class="poster-number">' +
      item.classificacao +
      " · " +
      item.ano +
      "</span></span>" +
      '<span class="poster-info"><span class="poster-title">' +
      item.titulo +
      "</span>" +
      '<span class="poster-genre">' +
      item.categoria +
      " · " +
      item.ano +
      "</span></span>"
    );
  }

  function criarEstadoVazio(mensagem) {
    var div = document.createElement("div");
    div.className = "row-empty";
    div.setAttribute("aria-hidden", "true");
    div.textContent = mensagem;
    return div;
  }

  function itensDaFileira(fileira) {
    var i,
      r = [];
    if (fileira.tipo === "lista") {
      for (i = 0; i < minhaLista.length; i += 1) {
        var item = window.DeltaflixData.porId(minhaLista[i]);
        if (item) {
          r.push(item);
        }
      }
      return r;
    }
    if (fileira.tipo === "progresso") {
      /* Etapa 5: alimenta com o histórico do perfil ativo (sem progresso real). */
      var hist = window.DeltaflixPerfis
        ? window.DeltaflixPerfis.dadosPerfilAtivo().historico
        : [];
      for (i = 0; i < hist.length; i += 1) {
        var h = window.DeltaflixData.porId(hist[i]);
        if (h) {
          r.push(h);
        }
      }
      return r;
    }
    if (fileira.fonte && window.DeltaflixData[fileira.fonte]) {
      return window.DeltaflixData[fileira.fonte]();
    }
    for (i = 0; i < window.DeltaflixData.catalogo.length; i += 1) {
      if (fileira.filtro(window.DeltaflixData.catalogo[i])) {
        r.push(window.DeltaflixData.catalogo[i]);
      }
    }
    if (fileira.ordem) {
      r = window.DeltaflixData.ordenarPor(fileira.ordem, r);
    }
    return r;
  }

  function criarFileira(titulo, kicker, itens) {
    var section = document.createElement("div");
    section.className = "catalog-row";

    var head = document.createElement("div");
    head.className = "row-heading";
    head.innerHTML =
      '<p class="section-kicker">' +
      kicker +
      "</p>" +
      '<h3 class="row-title">' +
      titulo +
      ' <span class="heading-arrow">›</span></h3>';
    section.appendChild(head);

    if (itens.length === 0) {
      return section; /* Estado vazio é definido pelo chamador. */
    }

    var controls = document.createElement("div");
    controls.className = "poster-row-wrap";
    var rowId = "poster-row-" + ++sequenciaFileira;
    var left = document.createElement("button");
    left.className = "poster-row-arrow poster-row-arrow-left focusable";
    left.type = "button";
    left.setAttribute("data-row-arrow", "left");
    left.setAttribute("data-row-target", rowId);
    left.setAttribute("aria-controls", rowId);
    left.setAttribute("aria-label", "Voltar cards nesta fileira");
    left.textContent = "‹";
    left.hidden = true;
    controls.appendChild(left);

    var row = document.createElement("div");
    row.className = "poster-row";
    row.id = rowId;
    row.setAttribute("aria-label", titulo);
    for (var j = 0; j < itens.length; j += 1) {
      row.appendChild(criarCard(itens[j]));
    }
    controls.appendChild(row);
    var right = document.createElement("button");
    right.className = "poster-row-arrow poster-row-arrow-right focusable";
    right.type = "button";
    right.setAttribute("data-row-arrow", "right");
    right.setAttribute("data-row-target", rowId);
    right.setAttribute("aria-controls", rowId);
    right.setAttribute("aria-label", "Avançar cards nesta fileira");
    right.textContent = "›";
    right.hidden = true;
    controls.appendChild(right);
    row.addEventListener("scroll", function () {
      atualizarControleFileira(controls, row);
    });
    section.appendChild(controls);
    return section;
  }

  function atualizarControleFileira(wrap, row) {
    if (!wrap || !row) {
      return;
    }
    var left = wrap.querySelector("[data-row-arrow='left']");
    var right = wrap.querySelector("[data-row-arrow='right']");
    var limites = window.DeltaflixCarousel.bounds(
      row.scrollLeft,
      row.clientWidth,
      row.scrollWidth
    );
    var hasLeft = limites.hasLeft;
    var hasRight = limites.hasRight;
    left.hidden = !hasLeft;
    right.hidden = !hasRight;
    wrap.className =
      "poster-row-wrap" +
      (hasLeft ? " has-more-left" : "") +
      (hasRight ? " has-more-right" : "");
  }

  function atualizarControlesFileiras(root) {
    if (!root || !root.querySelectorAll) {
      return;
    }
    var rows = root.querySelectorAll(".poster-row");
    for (var i = 0; i < rows.length; i += 1) {
      atualizarControleFileira(rows[i].parentNode, rows[i]);
    }
  }

  /* Espaço reservado às setas (56px + 4px de folga) — constante, não muda a largura da fileira. */
  var AREA_SETA = 60;

  /* Retângulo útil da fileira para medição de foco, descontando a área das setas.
   * As setas são absolutas dentro do wrap; a fileira inteira é uma faixa rolável,
   * então a medição usa sempre as mesmas margens fixas (62px em ambos os lados). */
  function retanguloUtilFileira(row) {
    var rect = row.getBoundingClientRect();
    return { left: rect.left + AREA_SETA, right: rect.right - AREA_SETA };
  }

  /* Agenda trabalho depois da estabilização do layout (ES5: setTimeout em duas etapas).
   * Nada é medido no mesmo frame da mudança de margem/scroll. */
  function aposEstabilizarLayout(callback) {
    window.setTimeout(function () {
      window.setTimeout(callback, 30);
    }, 30);
  }

  function garantirCardVisivel(row, card, seDepois) {
    var medir = function () {
      var tentativas = 0;
      while (tentativas < 4) {
        atualizarControleFileira(row.parentNode, row);
        var rowRect = retanguloUtilFileira(row);
        var cardRect = card.getBoundingClientRect();
        var delta = 0;
        if (cardRect.left < rowRect.left - 1) {
          delta = cardRect.left - rowRect.left - 8;
        } else if (cardRect.right > rowRect.right + 1) {
          delta = cardRect.right - rowRect.right + 8;
        }
        if (window.__dfxCarouselTrace) {
          window.__dfxCarouselTrace.push({
            phase: "measure",
            attempt: tentativas,
            scroll: row.scrollLeft,
            clientWidth: row.clientWidth,
            scrollWidth: row.scrollWidth,
            rowLeft: rowRect.left,
            rowRight: rowRect.right,
            cardLeft: cardRect.left,
            cardRight: cardRect.right,
            delta: delta,
            wrapper: row.parentNode.className,
          });
        }
        if (!delta) {
          break;
        }
        var anterior = row.scrollLeft;
        row.scrollLeft += delta;
        atualizarControleFileira(row.parentNode, row);
        if (window.__dfxCarouselTrace) {
          window.__dfxCarouselTrace.push({
            phase: "apply",
            attempt: tentativas,
            before: anterior,
            after: row.scrollLeft,
            clientWidth: row.clientWidth,
            scrollWidth: row.scrollWidth,
            wrapper: row.parentNode.className,
          });
        }
        if (Math.abs(row.scrollLeft - anterior) < 1) {
          break;
        }
        tentativas += 1;
      }
      if (seDepois) {
        seDepois();
      }
    };
    /* Primeira passada imediata: corrige o caso óbvio sem atraso perceptível. */
    medir();
    /* Revalida após a estabilização do layout, quando as margens/transições assentam. */
    aposEstabilizarLayout(medir);
  }

  function moverFileira(row, direction) {
    if (!row) {
      return;
    }
    var start = row.scrollLeft;
    var end = window.DeltaflixCarousel.destination(
      start,
      row.clientWidth,
      row.scrollWidth,
      direction,
      Math.max(240, row.clientWidth * 0.78)
    );
    var distance = end - start;
    if (!distance) {
      atualizarControleFileira(row.parentNode, row);
      return;
    }
    var started = new Date().getTime();
    var duration = 220;
    function step() {
      var progress = Math.min(1, (new Date().getTime() - started) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      row.scrollLeft = start + distance * eased;
      atualizarControleFileira(row.parentNode, row);
      if (progress < 1) {
        if (window.requestAnimationFrame) {
          window.requestAnimationFrame(step);
        } else {
          window.setTimeout(step, 16);
        }
      } else {
        focarCardVisivel(row, direction);
      }
    }
    step();
  }

  function focarCardVisivel(row, direction) {
    var cards = row.querySelectorAll(".poster-card");
    if (!cards.length) {
      return;
    }
    var escolher = function () {
      var rowRect = retanguloUtilFileira(row);
      var cardRects = [];
      for (var i = 0; i < cards.length; i += 1) {
        cardRects.push(cards[i].getBoundingClientRect());
      }
      var selectedIndex = window.DeltaflixCarousel.fullyVisibleIndex(
        cardRects,
        rowRect,
        direction
      );
      var selected = selectedIndex >= 0 ? cards[selectedIndex] : null;
      if (selected) {
        selected.focus();
      }
    };
    /* Mede só depois de a animação/scroll assentar. */
    aposEstabilizarLayout(escolher);
  }

  function renderFileiras() {
    var fileiras = window.DeltaflixData.fileiras;
    var i;
    if (window.__dfxImagemTimer) {
      window.clearTimeout(window.__dfxImagemTimer);
    }
    rowsContainer.innerHTML = "";

    for (i = 0; i < fileiras.length; i += 1) {
      var fileira = fileiras[i];
      var itens = itensDaFileira(fileira);
      var section = criarFileira(fileira.titulo, fileira.kicker, itens);
      section.setAttribute("data-row", fileira.id);

      if (itens.length === 0) {
        section.appendChild(
          criarEstadoVazio(
            fileira.tipo === "lista"
              ? "Sua lista está vazia. Selecione “+ Minha lista” em um título para adicioná-lo aqui."
              : "Nenhum título assistido recentemente. Os títulos que você retomar aparecerão aqui."
          )
        );
      }
      rowsContainer.appendChild(section);
    }
    atualizarControlesFileiras(rowsContainer);
    carregarLoteImagens();
  }

  /* ---------- Interface shell exposta para módulos (iptv.js) ---------- */
  window.DeltaflixShell = {
    /* Re-renderiza as fileiras do início com o catálogo IPTV atual e
     * atualiza o destaque hero com um lançamento da lista, se houver. */
    recarregarCatalogoIptv: function () {
      integrarCatalogoIptvNaHome();
      renderFileiras();
      var iptv = window.DeltaflixIPTV;
      var catalogo = iptv && iptv.catalogoAtual ? iptv.catalogoAtual() : null;
      if (catalogo && catalogo.filmes && catalogo.filmes.length) {
        var lancamento = null;
        for (var i = 0; i < catalogo.filmes.length; i += 1) {
          if (
            !lancamento ||
            (catalogo.filmes[i].adicionado || 0) > (lancamento.adicionado || 0)
          ) {
            if (catalogo.filmes[i].poster) {
              lancamento = catalogo.filmes[i];
            }
          }
        }
        if (lancamento) {
          preencherHero({
            titulo: lancamento.nome,
            descricao:
              lancamento.sinopse || "Lançamento disponível na sua lista IPTV.",
            classificacao: lancamento.classificacao || "—",
            ano: lancamento.ano || "",
            categoria:
              lancamento.genero || lancamento.categoria || "Lançamento",
            duracao: lancamento.duracao || "",
            capa: "poster-1",
            imagem: lancamento.poster,
            tipo: "filme",
          });
        }
      }
    },
  };

  /* ---------- Hero ---------- */

  function preencherHero(item) {
    if (!item) {
      return;
    }
    heroAtual = item;
    document.getElementById("hero-title").textContent = item.titulo;
    document.getElementById("hero-title").className =
      item.tipo === "serie" ? "is-series" : "";
    document.querySelector(".hero-description").textContent = item.descricao;
    document.querySelector(".content-type").innerHTML =
      "DESTAQUE <span>•</span> " +
      (item.tipo === "serie" ? "SÉRIE" : "FILME") +
      " DEMONSTRATIVO";
    document.querySelector(".meta-rating").textContent = item.classificacao;
    document.querySelector(".hero-meta").innerHTML =
      '<span class="meta-rating">' +
      item.classificacao +
      "</span>" +
      "<span>" +
      item.ano +
      '</span><span class="meta-separator">•</span>' +
      "<span>" +
      item.categoria +
      '</span><span class="meta-separator">•</span>' +
      "<span>" +
      item.duracao +
      "</span>";
    var art = document.querySelector(".hero-art");
    art.className =
      "hero-art hero-" + item.capa.replace("poster-", "backdrop-");
    /* Cartaz real no destaque, quando a fonte (IPTV) forneceu imagem. */
    var destaqueImg = document.querySelector(".hero-art-img");
    if (item.imagem && /^https?:\/\//i.test(item.imagem)) {
      if (!destaqueImg) {
        destaqueImg = document.createElement("img");
        destaqueImg.className = "hero-art-img";
        destaqueImg.alt = "";
        destaqueImg.onerror = function () {
          this.hidden = true;
        };
        art.appendChild(destaqueImg);
      }
      destaqueImg.src = item.imagem;
      destaqueImg.hidden = false;
    } else if (destaqueImg) {
      destaqueImg.hidden = true;
    }
  }

  /* ---------- Tela Explorar ---------- */

  function mostrarTela(nome) {
    telaAtual = nome;
    document.getElementById("inicio").hidden = nome !== "inicio";
    document.getElementById("explorar").hidden = nome !== "explorar";
    document.getElementById("detalhes").hidden = nome !== "detalhes";
    document.getElementById("tela-perfis").hidden = nome !== "perfis";
    document.getElementById("tela-fundos").hidden = nome !== "fundos";
    document.getElementById("tela-pesquisa").hidden = nome !== "pesquisa";
    document.getElementById("tela-iptv").hidden = nome !== "iptv";
    document.getElementById("tela-configuracoes").hidden =
      nome !== "configuracoes";
    document.getElementById("tela-parental").hidden = nome !== "parental";
    /* O menu superior só é visível dentro do app (não na seleção de perfis). */
    document.querySelector(".topbar").style.visibility =
      nome === "perfis" ? "hidden" : "visible";
    /* Destaca o item do menu correspondente à tela ativa. */
    document.getElementById("nav-home").className =
      "nav-link focusable" + (nome === "inicio" ? " is-current" : "");
    document.getElementById("nav-iptv").className =
      "nav-link focusable" + (nome === "iptv" ? " is-current" : "");
    document.getElementById("nav-configuracoes").className =
      "nav-link focusable" +
      (nome === "configuracoes" || nome === "parental" ? " is-current" : "");
    window.scrollTo(0, 0);
    window.setTimeout(function () {
      atualizarControlesFileiras(document);
    }, 0);
  }

  /* ---------- Tela de Detalhes (Etapa 4) ---------- */

  var detalheAtual = null; /* Conteúdo aberto na tela de detalhes */
  var cardOrigemTela = null; /* Tela da qual os detalhes foram abertos */

  function abrirDetalhes(item, origem) {
    if (window.DeltaflixParental && window.DeltaflixParental.isBlocked(item)) {
      showMessage("Este conteúdo está oculto pelas proteções do perfil.");
      return;
    }
    detalheAtual = item;
    cardOrigem = origem || null;
    cardOrigemRowId = null;
    cardOrigemScrollLeft = null;
    if (
      origem &&
      origem.className &&
      origem.className.indexOf("poster-card") !== -1
    ) {
      var rowOrigem = origem.parentNode;
      while (rowOrigem && rowOrigem.className !== "poster-row") {
        rowOrigem = rowOrigem.parentNode;
      }
      if (rowOrigem) {
        cardOrigemScrollLeft = rowOrigem.scrollLeft;
        var secaoOrigem =
          rowOrigem.parentNode && rowOrigem.parentNode.parentNode;
        cardOrigemRowId =
          secaoOrigem && secaoOrigem.getAttribute
            ? secaoOrigem.getAttribute("data-row")
            : null;
      }
    }
    cardOrigemTela = telaAtual;
    var tipoRotulo = item.iptvId
      ? item.tipo === "serie"
        ? "SÉRIE IPTV"
        : "FILME IPTV"
      : item.tipo === "serie"
        ? "SÉRIE DEMONSTRATIVA"
        : "FILME DEMONSTRATIVO";
    document.getElementById("det-tipo").innerHTML =
      "DESTAQUE <span>•</span> " + tipoRotulo;
    document.getElementById("det-titulo").textContent = item.titulo;
    document.getElementById("det-descricao").textContent = item.descricao;

    /* Meta: ano · classificação · duração/temporadas (+ episódios quando houver) */
    var metaHtml =
      '<span class="meta-rating">' +
      item.classificacao +
      "</span>" +
      "<span>" +
      item.ano +
      '</span><span class="meta-separator">•</span>' +
      "<span>" +
      item.categoria +
      '</span><span class="meta-separator">•</span>' +
      "<span>" +
      item.duracao +
      "</span>";
    if (item.tipo === "serie" && item.episodios) {
      metaHtml +=
        '<span class="meta-separator">•</span><span>' +
        item.episodios +
        " episódios</span>";
    }
    if (item.minisserie) {
      metaHtml +=
        '<span class="meta-separator">•</span><span>Minissérie</span>';
    }
    document.getElementById("det-meta").innerHTML = metaHtml;

    /* Chips de todos os gêneros do título (principal + secundários). */
    var generos = window.DeltaflixData.generosDe(item);
    var chipHtml = "";
    for (var i = 0; i < generos.length; i += 1) {
      chipHtml += '<span class="det-genero">' + generos[i] + "</span>";
    }
    document.getElementById("det-generos").innerHTML = chipHtml;

    /* Backdrop cinematográfico: cartaz real da lista IPTV quando disponível;
     * caso contrário, gradiente reutilizando o tema da capa. */
    var backdrop = document.getElementById("det-backdrop");
    var backdropImg = document.getElementById("det-backdrop-img");
    if (item.imagem && /^https?:\/\//i.test(item.imagem)) {
      if (!backdropImg) {
        backdropImg = document.createElement("img");
        backdropImg.id = "det-backdrop-img";
        backdropImg.className = "det-backdrop-img";
        backdropImg.alt = "";
        backdropImg.onerror = function () {
          this.hidden = true;
        };
        backdrop.appendChild(backdropImg);
      }
      backdropImg.src = item.imagem;
      backdropImg.hidden = false;
    } else if (backdropImg) {
      backdropImg.hidden = true;
    }
    backdrop.className =
      "detalhes-backdrop" +
      (item.imagem
        ? " detalhes-back-imagem"
        : " detalhes-back-" + item.capa.replace("poster-", ""));

    atualizarBotaoLista();
    renderEstrelas();
    mostrarTela("detalhes");
    focusElement(document.getElementById("det-btn-lista"));
  }

  function estaNaLista(id) {
    return minhaLista.indexOf(id) !== -1;
  }

  function atualizarBotaoLista() {
    var btn = document.getElementById("det-btn-lista");
    if (!detalheAtual) {
      return;
    }
    var naLista = estaNaLista(detalheAtual.id);
    btn.setAttribute("aria-pressed", naLista ? "true" : "false");
    btn.className =
      "action-button action-primary focusable" + (naLista ? " is-saved" : "");
    document.getElementById("det-btn-lista-label").textContent = naLista
      ? "Remover da minha lista"
      : "Adicionar à minha lista";
    btn.querySelector(".plus-icon").textContent = naLista ? "✓" : "+";
  }

  function alternarListaDetalhes() {
    if (!detalheAtual) {
      return;
    }
    var id = detalheAtual.id;
    var adicionado = window.DeltaflixPerfis.alternarLista(id);
    sincronizarLista();
    if (adicionado) {
      showMessage(
        "“" + detalheAtual.titulo + "” adicionado à sua lista desta sessão."
      );
    } else {
      showMessage(
        "“" + detalheAtual.titulo + "” removido da sua lista desta sessão."
      );
    }
    atualizarBotaoLista();
    /* Atualiza a fileira Minha lista da tela inicial em segundo plano. */
    renderFileiras();
  }

  /* Sincroniza o espelho em memória com a lista persistida do perfil ativo. */
  function sincronizarLista() {
    minhaLista = window.DeltaflixPerfis.dadosPerfilAtivo().ids.slice(0);
  }

  /* ---------- Etapa 5: avaliação por estrelas ---------- */

  function renderEstrelas() {
    var cont = document.getElementById("estrelas");
    if (!cont || !detalheAtual) {
      return;
    }
    var nota = window.DeltaflixPerfis.notaDe(detalheAtual.id);
    var html = "";
    for (var i = 1; i <= 5; i += 1) {
      html +=
        '<button class="estrela focusable' +
        (i <= nota ? " preenchida" : "") +
        '" data-nota="' +
        i +
        '" role="radio" aria-label="Avaliar com ' +
        i +
        " estrela" +
        (i > 1 ? "s" : "") +
        '" aria-checked="' +
        (nota === i ? "true" : "false") +
        '">★</button>';
    }
    cont.innerHTML = html;
    document.getElementById("btn-remover-avaliacao").hidden = nota === 0;
  }

  function avaliarEstrelas(nota) {
    if (!detalheAtual) {
      return;
    }
    /* Selecionar a mesma nota novamente remove a avaliação. */
    if (window.DeltaflixPerfis.notaDe(detalheAtual.id) === nota) {
      nota = 0;
    }
    window.DeltaflixPerfis.avaliar(detalheAtual.id, nota);
    renderEstrelas();
    showMessage(
      nota === 0
        ? "Avaliação de “" + detalheAtual.titulo + "” removida."
        : "“" +
            detalheAtual.titulo +
            "” avaliado com " +
            nota +
            " estrela" +
            (nota > 1 ? "s" : "") +
            "."
    );
    var alvo = nota > 0 ? nota : 1;
    var estrela = document.querySelector('.estrela[data-nota="' + alvo + '"]');
    if (estrela) {
      focusElement(estrela);
    }
  }

  function fecharDetalhes() {
    var volta = cardOrigem;
    var voltaId =
      volta && volta.getAttribute ? volta.getAttribute("data-id") : null;
    var origemRowId = cardOrigemRowId;
    var origemScrollLeft = cardOrigemScrollLeft;
    detalheAtual = null;
    mostrarTela(cardOrigemTela || "inicio");
    /* O card pode ter sido recriado pela renderização da lista — re-localiza. */
    if (volta && document.contains(volta) && volta.offsetParent !== null) {
      focusElement(volta);
    } else if (voltaId) {
      var novoCard = document.querySelector('[data-id="' + voltaId + '"]');
      if (novoCard && novoCard.offsetParent !== null) {
        focusElement(novoCard);
      } else {
        focusElement(document.getElementById("nav-home"));
      }
    } else {
      focusElement(document.getElementById("nav-home"));
    }
    if (voltaId && typeof origemScrollLeft === "number") {
      var rowRetorno = null;
      var secoesRetorno = document.querySelectorAll(
        "#rows-container .catalog-row"
      );
      var ri;
      for (ri = 0; ri < secoesRetorno.length; ri += 1) {
        if (
          origemRowId &&
          secoesRetorno[ri].getAttribute("data-row") === origemRowId
        ) {
          rowRetorno = secoesRetorno[ri].querySelector(".poster-row");
          break;
        }
      }
      if (!rowRetorno && volta && volta.parentNode) {
        rowRetorno = volta.parentNode;
        while (rowRetorno && rowRetorno.className !== "poster-row") {
          rowRetorno = rowRetorno.parentNode;
        }
      }
      if (rowRetorno) {
        var wrapperRetorno = rowRetorno.parentNode;
        if (
          origemScrollLeft > 2 &&
          wrapperRetorno.className.indexOf("has-more-left") === -1
        ) {
          wrapperRetorno.className += " has-more-left";
        }
        rowRetorno.scrollLeft = Math.max(0, origemScrollLeft);
        atualizarControleFileira(wrapperRetorno, rowRetorno);
        rowRetorno.scrollLeft = Math.max(
          0,
          Math.min(
            rowRetorno.scrollWidth - rowRetorno.clientWidth,
            origemScrollLeft
          )
        );
        atualizarControleFileira(rowRetorno.parentNode, rowRetorno);
        var cardRetorno =
          volta && document.contains(volta)
            ? volta
            : document.querySelector('[data-id="' + voltaId + '"]');
        if (cardRetorno) {
          garantirCardVisivel(rowRetorno, cardRetorno);
        }
      }
    }
    cardOrigem = null;
    cardOrigemRowId = null;
    cardOrigemScrollLeft = null;
    cardOrigemTela = null;
  }

  function abrirExplorar() {
    generoAberto = null;
    document.getElementById("genre-results").hidden = true;
    document.getElementById("genre-grid").hidden = false;
    renderGenreGrid();
    mostrarTela("explorar");
    var primeiro = document.querySelector("#genre-grid .genre-chip");
    if (primeiro) {
      focusElement(primeiro);
    }
  }

  function renderGenreGrid() {
    var grid = document.getElementById("genre-grid");
    var generos = window.DeltaflixData.generosDisponiveis(null);
    var i;
    grid.innerHTML = "";
    for (i = 0; i < generos.length; i += 1) {
      var g = generos[i];
      var total = window.DeltaflixData.porGenero(g, null).length;
      var chip = document.createElement("button");
      chip.className = "genre-chip focusable";
      chip.setAttribute("data-genero", g);
      chip.setAttribute("role", "option");
      chip.innerHTML =
        '<span class="genre-name">' +
        g +
        "</span>" +
        '<span class="genre-count">' +
        total +
        " título" +
        (total > 1 ? "s" : "") +
        "</span>";
      grid.appendChild(chip);
    }
  }

  function abrirGenero(genero) {
    generoAberto = genero;
    filtroGeneroTipo = "todos";
    filtroGeneroAno = "todos";
    document.getElementById("inp-pesquisa-genero").value = "";
    tecladoAtivo = document.getElementById("inp-pesquisa-genero");
    document.getElementById("genre-results-title").innerHTML =
      genero + ' <span class="heading-arrow">›</span>';
    var conteiner = document.getElementById("genre-rows");
    conteiner.innerHTML = "";

    /* Filmes do gênero */
    var filmes = window.DeltaflixData.ordenarPor(
      "popularidade",
      window.DeltaflixData.porGenero(genero, "filme")
    );
    if (filmes.length > 0) {
      conteiner.appendChild(
        criarFileira(
          genero + " — Filmes",
          "FILMES · ORDENADOS POR POPULARIDADE",
          filmes
        )
      );
    }
    /* Séries do gênero */
    var series = window.DeltaflixData.ordenarPor(
      "popularidade",
      window.DeltaflixData.porGenero(genero, "serie")
    );
    if (series.length > 0) {
      conteiner.appendChild(
        criarFileira(
          genero + " — Séries",
          "SÉRIES · ORDENADAS POR POPULARIDADE",
          series
        )
      );
    }

    document.getElementById("genre-grid").hidden = true;
    document.getElementById("genre-results").hidden = false;
    var primeiro = document.querySelector("#genre-rows .poster-card");
    if (primeiro) {
      focusElement(primeiro);
    } else {
      focusElement(document.getElementById("btn-voltar-generos"));
    }
  }

  function voltarExplorar() {
    generoAberto = null;
    cardOrigem = null;
    document.getElementById("genre-results").hidden = true;
    document.getElementById("genre-grid").hidden = false;
    var grid = document.getElementById("genre-grid");
    grid.innerHTML = "";
    renderGenreGrid();
    var primeiro = document.querySelector("#genre-grid .genre-chip");
    if (primeiro) {
      focusElement(primeiro);
    }
  }

  /* ---------- Ações ---------- */

  function toggleLista(elemento, id) {
    var idx = minhaLista.indexOf(id);
    var adicionado = idx === -1;
    if (adicionado) {
      minhaLista.push(id);
      elemento.setAttribute("aria-pressed", "true");
      if (elemento.className.indexOf("is-saved") === -1) {
        elemento.className += " is-saved";
      }
    } else {
      minhaLista.splice(idx, 1);
      elemento.setAttribute("aria-pressed", "false");
      elemento.className = elemento.className.replace(" is-saved", "");
    }
    showMessage(
      adicionado
        ? "“" + idNome(id) + "” adicionado à sua lista desta sessão."
        : "“" + idNome(id) + "” removido da sua lista desta sessão."
    );
    /* Re-renderiza Minha lista mantendo o foco no elemento atual. */
    var focado = document.activeElement;
    renderFileiras();
    if (focado && document.contains(focado)) {
      focusElement(focado);
    } else if (focado && focado.getAttribute("data-id")) {
      var novo = document.querySelector(
        '[data-id="' + focado.getAttribute("data-id") + '"]'
      );
      if (novo) {
        focusElement(novo);
      }
    }
  }

  function idNome(id) {
    var item = window.DeltaflixData.porId(id);
    return item ? item.titulo : id;
  }

  function handleCard(id, origem) {
    var item = window.DeltaflixData.porId(id);
    if (!item) {
      return;
    }
    /* Item da lista IPTV com stream pronto: reproduz direto pelo AVPlay. */
    if (item.iptvId && item.urlStream && item.urlStream.indexOf("/") !== -1) {
      if (window.DeltaflixPlayer) {
        window.DeltaflixPlayer.iniciar(
          [item],
          item,
          {},
          { tipo: item.tipo === "serie" ? "SÉRIE IPTV" : "FILME IPTV" }
        );
      }
      return;
    }
    /* Etapa 4: Enter em qualquer card abre a tela de detalhes. */
    abrirDetalhes(item, origem);
  }

  function handleAction(element, id) {
    var action = element.getAttribute("data-action");

    if (id) {
      handleCard(id, element);
      return;
    }

    if (action === "details") {
      if (heroAtual) {
        showMessage(
          "“" +
            heroAtual.titulo +
            "” (" +
            heroAtual.ano +
            ") — demonstrativo, sem reprodução conectada."
        );
      } else {
        showMessage(
          "Detalhes demonstrativos. Nenhum serviço de streaming está conectado."
        );
      }
    } else if (action === "list") {
      toggleLista(element, heroAtual ? heroAtual.id : null);
    } else if (action === "lista-detalhes") {
      alternarListaDetalhes();
    } else if (action === "voltar-detalhes") {
      fecharDetalhes();
    } else if (action === "demo-aviso") {
      showMessage(
        "Conteúdo demonstrativo — nenhum serviço de streaming conectado."
      );
    } else if (action === "voltar-generos") {
      voltarExplorar();
    } else if (action === "remover-avaliacao") {
      avaliarEstrelas(0);
    } else if (action === "trocar-perfil") {
      abrirTelaPerfis();
    } else if (action === "editar-perfil") {
      abrirModalPerfil(element.getAttribute("data-perfil-id"));
    } else if (action === "excluir-perfil") {
      abrirModalExcluir(element.getAttribute("data-perfil-id"));
    } else if (action === "salvar-perfil") {
      salvarModalPerfil();
    } else if (action === "fechar-modal") {
      fecharModais();
    } else if (action === "confirmar-exclusao") {
      confirmarExclusao();
    } else if (action === "novo-perfil") {
      abrirModalPerfil(null);
    } else if (action === "pesquisa") {
      abrirTelaPesquisa();
    } else if (action === "fundos") {
      abrirTelaFundos();
    } else if (action === "abrir-configuracoes") {
      mostrarTela("configuracoes");
      focusElement(
        document.querySelector(
          "#tela-configuracoes [data-action='abrir-parental']"
        )
      );
    } else if (action === "voltar-configuracoes") {
      mostrarTela("configuracoes");
      focusElement(
        document.querySelector(
          "#tela-configuracoes [data-action='abrir-parental']"
        )
      );
    } else if (action === "abrir-iptv") {
      mostrarTela("iptv");
      window.DeltaflixIPTV.abrir();
      focusElement(
        document.getElementById(
          window.DeltaflixIPTV.modoAtual() === "m3u"
            ? "iptv-nome-m3u"
            : "iptv-nome"
        )
      );
    } else if (action === "abrir-parental") {
      abrirControleParental(null);
    } else if (action === "parental-create-pin") {
      var novoPin = document.getElementById("parental-pin-new").value;
      var confirmaPin = document.getElementById("parental-pin-confirm").value;
      window.DeltaflixParental.createPin(
        novoPin,
        confirmaPin,
        function (ok, mensagem) {
          document.getElementById("parental-pin-new").value = "";
          document.getElementById("parental-pin-confirm").value = "";
          statusParental(mensagem);
          mostrarPainelParental();
          if (ok) {
            focusElement(document.getElementById("parental-pin-entry"));
          }
        }
      );
    } else if (action === "parental-unlock") {
      var pinEntrada = document.getElementById("parental-pin-entry").value;
      document.getElementById("parental-pin-entry").value = "";
      window.DeltaflixParental.unlock(pinEntrada, function (ok, mensagem) {
        statusParental(mensagem);
        if (ok && perfilPendenteAposPin) {
          var trocarPara = perfilPendenteAposPin;
          perfilPendenteAposPin = null;
          selecionarPerfilUI(trocarPara);
          return;
        }
        mostrarPainelParental();
        if (ok) {
          focusElement(document.getElementById("parental-global-adult"));
        }
      });
    } else if (action === "parental-save") {
      var perfilSegurancaId = perfilParentalSelecionado;
      if (!perfilSegurancaId) {
        statusParental(
          "Selecione um perfil para configurar as restrições individuais."
        );
        return;
      }
      window.DeltaflixParental.setSettings(
        document.getElementById("parental-global-adult").checked,
        document.getElementById("parental-global-unknown").checked,
        perfilSegurancaId,
        document.getElementById("parental-child-enabled").checked,
        document.getElementById("parental-max-age").value,
        document.getElementById("parental-child-unknown").checked,
        function (ok, mensagem) {
          statusParental(mensagem);
          if (ok) {
            revalidarCatalogosParental();
          }
          mostrarPainelParental();
        }
      );
    } else if (action === "parental-lock") {
      window.DeltaflixParental.lock();
      mostrarPainelParental();
      focusElement(document.getElementById("parental-pin-entry"));
    } else if (action === "conectar-iptv") {
      window.DeltaflixIPTV.conectar();
    } else if (action === "salvar-iptv") {
      window.DeltaflixIPTV.salvar();
    } else if (action === "excluir-iptv") {
      window.DeltaflixIPTV.excluir();
    } else if (action === "desconectar-iptv") {
      window.DeltaflixIPTV.desconectar();
    } else if (action === "remover-lista-iptv") {
      window.DeltaflixIPTV.confirmarRemocao();
    } else if (action === "confirmar-remover-lista-iptv") {
      window.DeltaflixIPTV.removerListaConfirmada();
    } else if (action === "cancelar-remover-lista-iptv") {
      window.DeltaflixIPTV.cancelarRemocao();
    } else if (action === "aplicar-fundo") {
      aplicarFundoUI();
    } else if (action === "restaurar-fundo") {
      restaurarFundoUI();
    } else if (action === "voltar-inicio") {
      mostrarTela("inicio");
      focusElement(document.getElementById("nav-home"));
    } else if (action === "limpar-pesquisa") {
      var inp = document.getElementById("inp-pesquisa");
      inp.value = "";
      executarPesquisaGlobal("");
      focusElement(inp);
    } else if (action === "limpar-filtros") {
      limparFiltrosGenero();
    }
  }

  /* ---------- Navegação por alvos ---------- */

  function scrollToTarget(targetId) {
    var target = document.getElementById(targetId);
    if (target && target.scrollIntoView) {
      target.scrollIntoView(false);
    }
    if (targetId === "inicio") {
      mostrarTela("inicio");
      window.scrollTo(0, 0);
      focusElement(document.getElementById("nav-home"));
    } else if (targetId === "explorar") {
      abrirExplorar();
    } else if (targetId === "colecao" || targetId === "categorias") {
      /* Navegação principal: abre a tela Explorar (Etapa 3). */
      abrirExplorar();
    }
  }

  /* ---------- Tratamento do botão Voltar ---------- */

  function handleBack() {
    if (window.DeltaflixPlayer && window.DeltaflixPlayer.estaAtivo()) {
      window.DeltaflixPlayer.parar();
      return;
    }
    /* Etapa 5: modais fecham primeiro; tela de perfis não tem "trás". */
    if (
      !document.getElementById("modal-perfil").hidden ||
      !document.getElementById("modal-excluir").hidden
    ) {
      fecharModais();
      return;
    }
    if (telaAtual === "fundos" || telaAtual === "pesquisa") {
      mostrarTela("inicio");
      focusElement(document.getElementById("nav-home"));
      return;
    }
    if (telaAtual === "parental") {
      mostrarTela("configuracoes");
      focusElement(
        document.querySelector(
          "#tela-configuracoes [data-action='abrir-parental']"
        )
      );
      return;
    }
    if (telaAtual === "configuracoes") {
      mostrarTela("inicio");
      focusElement(document.getElementById("nav-home"));
      return;
    }
    if (telaAtual === "iptv") {
      mostrarTela("inicio");
      focusElement(document.getElementById("nav-home"));
      return;
    }
    if (telaAtual === "perfis") {
      /* Sem perfil ativo: permanece na seleção (é a porta de entrada). */
      showMessage("Selecione um perfil para continuar.");
      return;
    }
    /* Etapa 4: tela de detalhes volta para a tela de origem com foco no card. */
    if (telaAtual === "detalhes") {
      fecharDetalhes();
      return;
    }
    if (telaAtual === "explorar" && generoAberto) {
      voltarExplorar();
      return;
    }
    if (telaAtual === "explorar") {
      mostrarTela("inicio");
      window.scrollTo(0, 0);
      focusElement(
        cardOrigem &&
          document.contains(cardOrigem) &&
          cardOrigem.offsetParent !== null
          ? cardOrigem
          : document.getElementById("nav-home")
      );
      cardOrigem = null;
      return;
    }
    var active = document.activeElement;
    if (active && active.id === "nav-home") {
      showMessage("Você está no início do DELTAFLIX.");
    } else {
      scrollToTarget("inicio");
    }
  }

  /* ---------- Eventos ---------- */

  /* Registro dinâmico de teclas NÃO obrigatórias, conforme a documentação oficial
   * Samsung (TVInputDevice API / Remote Control):
   * - Teclas obrigatórias (ArrowLeft/Right/Up/Down, Enter, Back) são nativas e NÃO
   *   aparecem em getSupportedKeys(); não devem ser registradas.
   * - getSupportedKeys() retorna somente as teclas que podem ser registradas.
   * - Cada registerKey() é envolvido em try/catch (SecurityError se o privilégio
   *   tv.inputdevice não estiver declarado; UnknownError em outros casos).
   * - O privilégio http://tizen.org/privilege/tv.inputdevice está no config.xml.
   * Referência: https://developer.samsung.com/smarttv/develop/api-references/
   * tizen-web-device-api-references/tvinputdevice-api.html */
  function registrarTeclasSuportadas() {
    if (typeof tizen === "undefined" || !tizen.tvinputdevice) {
      return;
    }
    var suportadas = [];
    try {
      if (typeof tizen.tvinputdevice.getSupportedKeys === "function") {
        suportadas = tizen.tvinputdevice.getSupportedKeys() || [];
      }
    } catch (eSuportadas) {
      /* SecurityError (privilégio ausente) ou UnknownError: segue sem registro. */
      return;
    }
    var obrigatorias = {
      ArrowLeft: true,
      ArrowRight: true,
      ArrowUp: true,
      ArrowDown: true,
      Enter: true,
      Back: true,
    };
    for (var ti = 0; ti < suportadas.length; ti += 1) {
      var nome = suportadas[ti] && suportadas[ti].name;
      if (!nome || obrigatorias[nome]) {
        continue;
      }
      try {
        if (typeof tizen.tvinputdevice.registerKey === "function") {
          tizen.tvinputdevice.registerKey(nome);
        }
      } catch (eTecla) {
        /* Falha por tecla individual: ignora e segue para as demais. */
      }
    }
  }
  /* Inicialização de foco compatível com Samsung Tizen 4.0. */
  if (document.body) {
    document.body.setAttribute("tabindex", "-1");
    var focoInicial = document.activeElement;

    if (
      !focoInicial ||
      focoInicial === document.body ||
      focoInicial === document.documentElement
    ) {
      document.body.focus();
    }
  }

  registrarTeclasSuportadas();
  document.addEventListener("click", function (event) {
    var target = event.target;
    while (target && target !== document) {
      if (
        target.hasAttribute &&
        target.hasAttribute("data-id") &&
        target.className.indexOf("poster-card") !== -1
      ) {
        handleAction(target, target.getAttribute("data-id"));
        return;
      }
      if (
        target.hasAttribute &&
        target.hasAttribute("data-genero") &&
        target.className.indexOf("genre-chip") !== -1
      ) {
        abrirGenero(target.getAttribute("data-genero"));
        return;
      }
      /* Etapa 5: seleção de perfil e de avatar/tema no modal. */
      if (target.hasAttribute && target.hasAttribute("data-perfil-selecao")) {
        selecionarPerfilUI(target.getAttribute("data-perfil-selecao"));
        return;
      }
      if (target.hasAttribute && target.hasAttribute("data-parental-profile")) {
        perfilParentalSelecionado = target.getAttribute(
          "data-parental-profile"
        );
        mostrarPainelParental();
        var profileButtons = document.querySelectorAll(
          "[data-parental-profile]"
        );
        for (var pi = 0; pi < profileButtons.length; pi += 1) {
          if (
            profileButtons[pi].getAttribute("data-parental-profile") ===
            perfilParentalSelecionado
          ) {
            focusElement(profileButtons[pi]);
            break;
          }
        }
        return;
      }
      if (
        target.hasAttribute &&
        target.hasAttribute("data-avatar") &&
        target.className.indexOf("avatar-opcao") !== -1
      ) {
        selecionarAvatarUI(target.getAttribute("data-avatar"));
        return;
      }
      if (
        target.hasAttribute &&
        target.hasAttribute("data-tema") &&
        target.className.indexOf("tema-opcao") !== -1
      ) {
        selecionarTemaUI(target.getAttribute("data-tema"));
        return;
      }
      if (
        target.hasAttribute &&
        target.hasAttribute("data-nota") &&
        target.className.indexOf("estrela") !== -1
      ) {
        avaliarEstrelas(parseInt(target.getAttribute("data-nota"), 10));
        return;
      }
      /* Etapa 6: teclas do teclado virtual, cartões de fundo e filtros. */
      if (
        target.hasAttribute &&
        target.hasAttribute("data-tecla") &&
        target.className.indexOf("tecla") !== -1
      ) {
        pressionarTecla(target.getAttribute("data-tecla"));
        return;
      }
      if (target.hasAttribute && target.hasAttribute("data-fundo-id")) {
        selecionarFundoUI(target.getAttribute("data-fundo-id"));
        return;
      }
      if (target.hasAttribute && target.hasAttribute("data-fundo-cat")) {
        selecionarCategoriaFundos(target.getAttribute("data-fundo-cat"));
        return;
      }
      if (target.hasAttribute && target.hasAttribute("data-row-arrow")) {
        var rowTarget = document.getElementById(
          target.getAttribute("data-row-target")
        );
        moverFileira(
          rowTarget,
          target.getAttribute("data-row-arrow") === "right" ? 1 : -1
        );
        return;
      }
      if (
        target.hasAttribute &&
        (target.hasAttribute("data-filtro-tipo") ||
          target.hasAttribute("data-filtro-ano"))
      ) {
        if (target.hasAttribute("data-filtro-tipo")) {
          filtroGeneroTipo = target.getAttribute("data-filtro-tipo");
        } else {
          filtroGeneroAno = target.getAttribute("data-filtro-ano");
        }
        aplicarFiltrosGenero();
        return;
      }
      if (target.getAttribute && target.hasAttribute("data-action")) {
        handleAction(target, null);
        return;
      }
      if (target.getAttribute && target.hasAttribute("data-target")) {
        scrollToTarget(target.getAttribute("data-target"));
        return;
      }
      if (target.id === "brand-home") {
        event.preventDefault();
        scrollToTarget("inicio");
        return;
      }
      target = target.parentNode;
    }
  });

  document.body.addEventListener("keydown", function (event) {
    var key = event.key;
    var code = event.keyCode || event.which;
    var direction = null;
    var active = document.activeElement;

    if (
      active &&
      ((active.tagName === "INPUT" &&
        active.type !== "checkbox" &&
        active.type !== "radio" &&
        !active.readOnly) ||
        active.tagName === "SELECT")
    ) {
      return; /* Deixa setas/Enter para edição de texto e controles nativos, como PIN e limite etário. */
    }

    if (key === "ArrowLeft" || code === 37) {
      direction = "left";
    } else if (key === "ArrowRight" || code === 39) {
      direction = "right";
    } else if (key === "ArrowUp" || code === 38) {
      direction = "up";
    } else if (key === "ArrowDown" || code === 40) {
      direction = "down";
    }

    if (direction) {
      event.preventDefault();
      if (
        active &&
        active.className &&
        active.className.indexOf("poster-card") !== -1 &&
        (direction === "left" || direction === "right")
      ) {
        var row = active.parentNode;
        if (
          row &&
          row.querySelectorAll &&
          window.DeltaflixCarousel &&
          typeof window.DeltaflixCarousel.nextIndex === "function"
        ) {
          var cards = row.querySelectorAll(".poster-card");
          var currentIndex = -1;
          for (var ci = 0; ci < cards.length; ci += 1) {
            if (cards[ci] === active) {
              currentIndex = ci;
              break;
            }
          }
          var nextIndex = window.DeltaflixCarousel.nextIndex(
            currentIndex,
            direction,
            cards.length
          );
          if (nextIndex >= 0) {
            focusElement(cards[nextIndex]);
          }
          return;
        }
      }
      moveFocus(direction);
      return;
    }

    if (key === "Enter" || code === 13) {
      if (active && active.matches && active.matches(focusableSelector)) {
        event.preventDefault();
        active.click();
      }
      return;
    }

    if (
      key === "Escape" ||
      key === "Backspace" ||
      key === "BrowserBack" ||
      code === 27 ||
      code === 8 ||
      code === 10009
    ) {
      event.preventDefault();
      handleBack();
    }
  });

  /* ---------- Etapa 5: UI de perfis ---------- */

  var modalPerfilEditando = null; /* ID do perfil em edição (null = novo) */
  var avatarSelecionado = null;
  var temaSelecionado = null;
  var perfilExcluirId = null;

  function abrirTelaPerfis() {
    renderPerfis();
    mostrarTela("perfis");
    var primeiro = document.querySelector("#perfis-grid .perfil-card");
    if (primeiro) {
      focusElement(primeiro);
    }
  }

  function renderPerfis() {
    var P = window.DeltaflixPerfis;
    var grid = document.getElementById("perfis-grid");
    var lista = P.perfis();
    var ativo = P.perfilAtivo();
    var i;
    grid.innerHTML = "";

    for (i = 0; i < lista.length; i += 1) {
      var p = lista[i];
      var av = P.avatarPorId(p.avatar);
      var tema = P.temaPorId(p.tema);
      var grupo = document.createElement("div");
      grupo.className = "perfil-grupo";
      var card = document.createElement("div");
      card.className =
        "perfil-card focusable" + (ativo && ativo.id === p.id ? " ativo" : "");
      card.setAttribute("data-perfil-selecao", p.id);
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute(
        "aria-label",
        "Perfil " + p.nome + ", avatar " + av.nome
      );
      card.innerHTML =
        '<span class="perfil-avatar-grande' +
        (av.animado ? " animado" : "") +
        '"><img src="' +
        av.arquivo +
        '" alt="" onerror="this.onerror=null;this.src=&quot;img/avatares/avatar-fallback.svg&quot;" />' +
        "</span>" +
        '<span class="perfil-nome">' +
        p.nome +
        "</span>" +
        '<span class="perfil-tema" style="color:' +
        tema.destaque +
        '">' +
        tema.nome +
        "</span>";
      grupo.appendChild(card);

      /* Mini-botões de editar/excluir abaixo do cartão. */
      var acoes = document.createElement("div");
      acoes.className = "perfil-card-perfil";
      acoes.innerHTML =
        '<button class="perfil-mini focusable" data-action="editar-perfil" data-perfil-id="' +
        p.id +
        '" aria-label="Editar perfil " + p.nome + "">Editar</button>' +
        '<button class="perfil-mini focusable" data-action="excluir-perfil" data-perfil-id="' +
        p.id +
        '" aria-label="Excluir perfil " + p.nome + "">Excluir</button>';
      grupo.appendChild(acoes);
      grid.appendChild(grupo);
    }

    /* Cartão “Adicionar perfil”. */
    var novo = document.createElement("div");
    novo.className = "perfil-card perfil-card-novo focusable";
    novo.setAttribute("data-action", "novo-perfil");
    novo.setAttribute("role", "button");
    novo.setAttribute("tabindex", "0");
    novo.setAttribute("aria-label", "Adicionar perfil");
    novo.innerHTML =
      '<span class="perfil-avatar-grande">+</span>' +
      '<span class="perfil-nome">Adicionar perfil</span>';
    grid.appendChild(novo);
  }

  function selecionarPerfilUI(id) {
    var P = window.DeltaflixPerfis;
    var anterior = P.perfilAtivo();
    var parental = window.DeltaflixParental;
    var regraAnterior =
      anterior && parental ? parental.profilePolicy(anterior.id) : null;
    if (
      anterior &&
      anterior.id !== id &&
      regraAnterior &&
      regraAnterior.child &&
      !parental.adminUnlocked()
    ) {
      perfilPendenteAposPin = id;
      abrirControleParental(id);
      document.getElementById("parental-status").textContent =
        "Trocar de um perfil infantil para outro perfil exige o PIN administrativo.";
      focusElement(document.getElementById("parental-pin-entry"));
      return;
    }
    var p = P.selecionarPerfil(id);
    if (!p) {
      return;
    }
    sincronizarLista();
    renderFileiras();
    aplicarTemaPerfil();
    window.DeltaflixFundos.aplicar();
    mostrarTela("inicio");
    atualizarPerfilAtivoUI();
    showMessage(
      anterior && anterior.id !== id
        ? "Perfil ativo: " + p.nome + "."
        : "Bem-vindo de volta, " + p.nome + "."
    );
    focusElement(document.getElementById("nav-home"));
    if (parental) {
      parental.lock();
    }
    perfilPendenteAposPin = null;
    if (!anterior && window.DeltaflixIPTV) {
      window.DeltaflixIPTV.autoConectar();
    }
  }

  function statusParental(texto) {
    var el = document.getElementById("parental-status");
    if (el) {
      el.textContent = texto;
    }
  }

  /* Lista de perfis com estado Permitido/Bloqueado. Em ambientes sem KeyManager
   * é exibida em somente leitura, para avaliação visual da interface. */
  function renderListaPerfisParental(P) {
    var profiles = window.DeltaflixPerfis.perfis();
    var active = window.DeltaflixPerfis.perfilAtivo();
    var selected = null;
    var profileList = document.getElementById("parental-profile-list");
    var i;
    for (i = 0; i < profiles.length; i += 1) {
      if (profiles[i].id === perfilParentalSelecionado) {
        selected = profiles[i];
        break;
      }
    }
    if (!selected) {
      selected = active || profiles[0] || null;
      perfilParentalSelecionado = selected ? selected.id : null;
    }
    profileList.innerHTML = "";
    var perfis = window.DeltaflixPerfis;
    for (i = 0; i < profiles.length; i += 1) {
      var profile = profiles[i];
      var adultBlocked = P.adultStatus(profile.id) === "Bloqueado";
      var profileButton = document.createElement("button");
      profileButton.type = "button";
      profileButton.className =
        "parental-profile-row focusable" +
        (profile.id === perfilParentalSelecionado ? " is-selected" : "");
      profileButton.setAttribute("data-parental-profile", profile.id);
      profileButton.setAttribute(
        "aria-pressed",
        profile.id === perfilParentalSelecionado ? "true" : "false"
      );
      if (!P.state().available) {
        profileButton.disabled = true;
        profileButton.className =
          "parental-profile-row" +
          (profile.id === perfilParentalSelecionado ? " is-selected" : "");
      }
      var avatar = perfis.avatarPorId(profile.avatar);
      var profileAvatar = document.createElement("img");
      profileAvatar.className = "parental-profile-avatar";
      profileAvatar.src = avatar.arquivo;
      profileAvatar.alt = "";
      var profileName = document.createElement("span");
      profileName.className = "parental-profile-name";
      profileName.textContent =
        profile.nome + (active && active.id === profile.id ? " · ativo" : "");
      var profileState = document.createElement("span");
      profileState.className =
        "parental-profile-state" +
        (adultBlocked ? " is-blocked" : " is-allowed");
      profileState.textContent = adultBlocked
        ? "Adulto: Bloqueado"
        : "Adulto: Permitido";
      profileButton.appendChild(profileAvatar);
      profileButton.appendChild(profileName);
      profileButton.appendChild(profileState);
      profileList.appendChild(profileButton);
    }
    return selected;
  }

  function mostrarPainelParental() {
    var P = window.DeltaflixParental;
    var state = P.state();
    document.getElementById("parental-setup").hidden =
      state.configured || !state.available;
    document.getElementById("parental-unlock").hidden =
      !state.configured || state.unlocked;
    /* Sem KeyManager a seção fica visível em somente leitura (avaliação visual). */
    var somenteLeitura = !state.available;
    document.getElementById("parental-admin").hidden =
      !state.unlocked && !somenteLeitura;
    if (!state.available) {
      /* Diagnóstico separado por causa; não esconde a verificação. */
      var cryptoOk = !!(
        window.crypto &&
        window.crypto.subtle &&
        window.crypto.getRandomValues
      );
      var tizenOk = !!(
        window.tizen &&
        window.tizen.keymanager &&
        window.tizen.keymanager.saveData
      );
      var motivo;
      if (!cryptoOk && !tizenOk) {
        motivo =
          "KeyManager do Tizen e Web Crypto indisponíveis neste ambiente. O PIN não pode ser configurado com segurança aqui; a interface pode ser avaliada visualmente.";
      } else if (!tizenOk) {
        motivo =
          "KeyManager do Tizen indisponível neste ambiente (fora da TV). O PIN não pode ser salvo com segurança; a interface pode ser avaliada visualmente.";
      } else {
        motivo =
          "Web Crypto indisponível neste ambiente. O PIN não pode ser derivado com PBKDF2 aqui.";
      }
      statusParental(motivo);
      /* Somente leitura: perfis e estados visíveis, sem edição nem PIN. */
      renderListaPerfisParental(P);
      var globals = [
        "parental-global-adult",
        "parental-global-unknown",
        "parental-child-enabled",
        "parental-max-age",
        "parental-child-unknown",
      ];
      for (var gi = 0; gi < globals.length; gi += 1) {
        var g = document.getElementById(globals[gi]);
        if (g) {
          g.disabled = true;
          g.checked = false;
        }
      }
      var saveBtns = document.querySelectorAll(
        "#parental-admin [data-action='parental-save'], #parental-admin [data-action='parental-lock']"
      );
      for (var bi = 0; bi < saveBtns.length; bi += 1) {
        saveBtns[bi].disabled = true;
      }
      document.getElementById("parental-profile-title").textContent =
        "Restrições por perfil";
      return;
    }
    if (!state.configured) {
      statusParental(
        "Crie o PIN administrativo antes de configurar ou entregar perfis infantis."
      );
      return;
    }
    if (!state.unlocked) {
      statusParental(
        "As proteções estão bloqueadas para edição. Digite o PIN administrativo."
      );
      return;
    }
    var selected = renderListaPerfisParental(P);
    var globals = [
      "parental-global-adult",
      "parental-global-unknown",
      "parental-child-enabled",
      "parental-max-age",
      "parental-child-unknown",
    ];
    for (var gi = 0; gi < globals.length; gi += 1) {
      var g = document.getElementById(globals[gi]);
      if (g) {
        g.disabled = false;
      }
    }
    var saveBtns = document.querySelectorAll(
      "#parental-admin [data-action='parental-save'], #parental-admin [data-action='parental-lock']"
    );
    for (var bi = 0; bi < saveBtns.length; bi += 1) {
      saveBtns[bi].disabled = false;
    }
    document.getElementById("parental-global-adult").checked =
      state.globalBlockAdult;
    document.getElementById("parental-global-unknown").checked =
      state.blockUnratedGlobal;
    document.getElementById("parental-profile-title").textContent = selected
      ? "Restrições de " + selected.nome
      : "Restrições por perfil";
    var policy = selected
      ? P.profilePolicy(selected.id)
      : { child: false, maxAge: 12, blockUnknown: true };
    document.getElementById("parental-child-enabled").checked = policy.child;
    document.getElementById("parental-max-age").value = String(policy.maxAge);
    document.getElementById("parental-child-unknown").checked =
      policy.blockUnknown;
    document.getElementById("parental-max-age").disabled =
      !selected || !policy.child;
    document.getElementById("parental-child-unknown").disabled =
      !selected || !policy.child;
    statusParental(
      "Administração desbloqueada por tempo limitado. As alterações são salvas no KeyManager."
    );
  }

  function abrirControleParental(perfilPendente) {
    perfilPendenteAposPin = perfilPendente || null;
    var active = window.DeltaflixPerfis.perfilAtivo();
    perfilParentalSelecionado = active ? active.id : null;
    window.DeltaflixParental.lock();
    window.DeltaflixParental.load();
    mostrarTela("parental");
    mostrarPainelParental();
    var state = window.DeltaflixParental.state();
    focusElement(
      document.getElementById(
        !state.configured ? "parental-pin-new" : "parental-pin-entry"
      )
    );
  }

  function revalidarCatalogosParental() {
    renderFileiras();
    if (generoAberto) {
      abrirGenero(generoAberto);
    }
    var termo = document.getElementById("inp-pesquisa").value;
    if (termo) {
      executarPesquisaGlobal(termo);
    }
    if (detalheAtual && window.DeltaflixParental.isBlocked(detalheAtual)) {
      fecharDetalhes();
    }
    if (window.DeltaflixIPTV) {
      window.DeltaflixIPTV.voltarALista();
    }
  }

  function atualizarPerfilAtivoUI() {
    var P = window.DeltaflixPerfis;
    var chip = document.querySelector(".profile-chip");
    var p = P.perfilAtivo();
    if (chip && p) {
      var av = P.avatarPorId(p.avatar);
      chip.querySelector(".profile-avatar").innerHTML =
        '<img src="' +
        av.arquivo +
        '" alt="" onerror="this.onerror=null;this.src=&quot;img/avatares/avatar-fallback.svg&quot;" />';
      chip.querySelector(".profile-label").textContent = p.nome;
      chip.setAttribute(
        "aria-label",
        "Trocar de perfil; perfil ativo " + p.nome
      );
    }
    var btnTrocar = document.getElementById("btn-trocar-perfil");
    if (btnTrocar) {
      btnTrocar.hidden = !p;
    }
  }

  /* ---------- Etapa 5: modais (criar/editar/excluir, avatares, temas) ---------- */

  function abrirModalPerfil(idPerfil) {
    var P = window.DeltaflixPerfis;
    modalPerfilEditando = idPerfil || null;
    var p = idPerfil ? P.perfis()[0] : null;
    var lista = P.perfis();
    for (var i = 0; i < lista.length; i += 1) {
      if (lista[i].id === idPerfil) {
        p = lista[i];
      }
    }
    document.getElementById("modal-perfil-titulo").textContent = p
      ? "Editar perfil"
      : "Adicionar perfil";
    document.getElementById("inp-nome").value = p ? p.nome : "";
    avatarSelecionado = p ? p.avatar : "av-delta";
    temaSelecionado = p ? p.tema : "tema-delta";
    renderGradeAvatares();
    renderGradeTemas();
    document.getElementById("modal-perfil").hidden = false;
    focusElement(document.getElementById("inp-nome"));
  }

  function renderGradeAvatares() {
    var P = window.DeltaflixPerfis;
    var grade = document.getElementById("grade-avatares");
    grade.innerHTML = "";
    for (var i = 0; i < P.AVATARES.length; i += 1) {
      var av = P.AVATARES[i];
      var b = document.createElement("button");
      b.className =
        "avatar-opcao focusable" +
        (av.animado ? " animado" : "") +
        (av.id === avatarSelecionado ? " selecionado" : "");
      b.setAttribute("data-avatar", av.id);
      b.setAttribute("aria-label", "Avatar " + av.nome);
      b.innerHTML =
        '<img src="' +
        av.arquivo +
        '" alt="" onerror="this.onerror=null;this.src=&quot;img/avatares/avatar-fallback.svg&quot;" />';
      grade.appendChild(b);
    }
  }

  function renderGradeTemas() {
    var P = window.DeltaflixPerfis;
    var grade = document.getElementById("grade-temas");
    grade.innerHTML = "";
    for (var i = 0; i < P.TEMAS.length; i += 1) {
      var t = P.TEMAS[i];
      var b = document.createElement("button");
      b.className =
        "tema-opcao focusable" +
        (t.id === temaSelecionado ? " selecionado" : "");
      b.setAttribute("data-tema", t.id);
      b.setAttribute("aria-label", "Tema " + t.nome);
      b.innerHTML =
        '<span class="tema-amostra">' +
        '<i style="background:' +
        t.fundo +
        '"></i>' +
        '<i style="background:' +
        t.destaque +
        '"></i>' +
        '<i style="background:' +
        t.secundario +
        '"></i></span>' +
        "<span>" +
        t.nome +
        "</span>";
      grade.appendChild(b);
    }
  }

  function selecionarAvatarUI(id) {
    avatarSelecionado = id;
    renderGradeAvatares();
    var el = document.querySelector('[data-avatar="' + id + '"]');
    if (el) {
      focusElement(el);
    }
  }

  function selecionarTemaUI(id) {
    temaSelecionado = id;
    renderGradeTemas();
    var el = document.querySelector('[data-tema="' + id + '"]');
    if (el) {
      focusElement(el);
    }
  }

  function salvarModalPerfil() {
    var P = window.DeltaflixPerfis;
    var nome = document
      .getElementById("inp-nome")
      .value.replace(/^\s+|\s+$/g, "");
    if (!nome) {
      showMessage("Informe um nome para o perfil.");
      focusElement(document.getElementById("inp-nome"));
      return;
    }
    if (modalPerfilEditando) {
      P.editarPerfil(modalPerfilEditando, {
        nome: nome,
        avatar: avatarSelecionado,
        tema: temaSelecionado,
      });
      showMessage("Perfil atualizado.");
    } else {
      P.criarPerfil(nome, avatarSelecionado, temaSelecionado);
      showMessage("Perfil criado. Selecione-o para entrar.");
    }
    fecharModais();
    /* Reaplica o tema caso o perfil ativo tenha sido editado. */
    aplicarTemaPerfil();
    atualizarPerfilAtivoUI();
    renderPerfis();
    var primeiro = document.querySelector("#perfis-grid .perfil-card");
    if (primeiro) {
      focusElement(primeiro);
    }
  }

  function abrirModalExcluir(idPerfil) {
    var P = window.DeltaflixPerfis;
    var lista = P.perfis();
    var p = null;
    for (var i = 0; i < lista.length; i += 1) {
      if (lista[i].id === idPerfil) {
        p = lista[i];
      }
    }
    if (!p) {
      return;
    }
    if (lista.length <= 1) {
      showMessage(
        "Não é possível excluir o último perfil. Crie outro primeiro."
      );
      return;
    }
    perfilExcluirId = idPerfil;
    document.getElementById("modal-excluir-texto").textContent =
      "Excluir o perfil “" +
      p.nome +
      "”? A lista, o histórico e as avaliações deste perfil serão apagadas.";
    document.getElementById("modal-excluir").hidden = false;
    focusElement(document.getElementById("btn-confirmar-exclusao"));
  }

  function confirmarExclusao() {
    var P = window.DeltaflixPerfis;
    var ok = P.excluirPerfil(perfilExcluirId);
    perfilExcluirId = null;
    fecharModais();
    if (ok) {
      showMessage("Perfil excluído.");
    }
    renderPerfis();
    var primeiro = document.querySelector("#perfis-grid .perfil-card");
    if (primeiro) {
      focusElement(primeiro);
    }
  }

  function fecharModais() {
    document.getElementById("modal-perfil").hidden = true;
    document.getElementById("modal-excluir").hidden = true;
    modalPerfilEditando = null;
    perfilExcluirId = null;
    /* Devolve o foco à tela de perfis. */
    if (telaAtual === "perfis") {
      var primeiro = document.querySelector("#perfis-grid .perfil-card");
      if (primeiro) {
        focusElement(primeiro);
      }
    }
  }

  /* ---------- Etapa 5: tema por perfil ---------- */

  function aplicarTemaPerfil() {
    var P = window.DeltaflixPerfis;
    var p = P.perfilAtivo();
    var raiz = document.documentElement;
    if (!p) {
      raiz.style.removeProperty("--df-fundo");
      raiz.style.removeProperty("--df-destaque");
      return;
    }
    var tema = P.temaPorId(p.tema);
    raiz.style.setProperty("--df-fundo", tema.fundo);
    raiz.style.setProperty("--df-destaque", tema.destaque);
    raiz.style.setProperty("--df-secundario", tema.secundario);
  }

  /* ---------- Etapa 6: galeria de fundos ---------- */

  var fundoSelecionado = null; /* Item da galeria em pré-visualização */
  var categoriaAtiva = "Todas";

  /* Etapa 7: chips de categoria (navegação por setas do controle). */
  function categoriasFundos() {
    var F = window.DeltaflixFundos;
    var cats = ["Todas"];
    for (var i = 0; i < F.GALERIA.length; i += 1) {
      var c = F.GALERIA[i].categoria;
      if (cats.indexOf(c) === -1) {
        cats.push(c);
      }
    }
    return cats;
  }

  function renderCategoriasFundos() {
    var cont = document.getElementById("fundo-categorias");
    var cats = categoriasFundos();
    cont.innerHTML = "";
    for (var i = 0; i < cats.length; i += 1) {
      var b = document.createElement("button");
      b.className =
        "fundo-cat-chip focusable" +
        (cats[i] === categoriaAtiva ? " selecionado" : "");
      b.setAttribute("data-fundo-cat", cats[i]);
      var total = 0;
      for (var j = 0; j < window.DeltaflixFundos.GALERIA.length; j += 1) {
        if (
          cats[i] === "Todas" ||
          window.DeltaflixFundos.GALERIA[j].categoria === cats[i]
        ) {
          total += 1;
        }
      }
      b.innerHTML =
        cats[i] + ' <span class="fundo-cat-total">' + total + "</span>";
      cont.appendChild(b);
    }
  }

  function selecionarCategoriaFundos(cat) {
    categoriaAtiva = cat;
    renderCategoriasFundos();
    renderGradeFundos();
    var el = document.querySelector('[data-fundo-cat="' + cat + '"]');
    if (el) {
      focusElement(el);
    }
  }

  function abrirTelaFundos() {
    var F = window.DeltaflixFundos;
    fundoSelecionado = F.fundoDoPerfil();
    categoriaAtiva = "Todas";
    renderCategoriasFundos();
    renderGradeFundos();
    var f = F.fundoDoPerfil();
    document.getElementById("rng-escuro").value = Math.round(
      f.escurecimento * 100
    );
    document.getElementById("rng-camada").value = Math.round(f.camada * 100);
    mostrarTela("fundos");
    mostrarPreviewFundo(fundoSelecionado);
    var primeiro = document.querySelector("#fundo-categorias .fundo-cat-chip");
    if (primeiro) {
      focusElement(primeiro);
    }
  }

  function renderGradeFundos() {
    var F = window.DeltaflixFundos;
    var grade = document.getElementById("fundo-grade");
    grade.innerHTML = "";
    for (var i = 0; i < F.GALERIA.length; i += 1) {
      var item = F.GALERIA[i];
      if (categoriaAtiva !== "Todas" && item.categoria !== categoriaAtiva) {
        continue;
      }
      var card = document.createElement("button");
      card.className =
        "fundo-card focusable" +
        (fundoSelecionado &&
        fundoSelecionado.tipo === item.tipo &&
        fundoSelecionado.valor === item.valor
          ? " selecionado"
          : "");
      card.setAttribute("data-fundo-id", item.id);
      card.setAttribute("aria-label", "Fundo " + item.nome);
      var estilo = "";
      if (item.tipo === "imagem") {
        estilo = "background-image:url('" + item.valor + "')";
      } else if (item.tipo === "gradiente") {
        estilo = "background-image:" + item.valor;
      } else if (item.tipo === "cor") {
        estilo = "background-color:" + item.valor;
      } else {
        estilo = "background:linear-gradient(150deg,#12161f,#191d28)";
      }
      card.innerHTML =
        '<span class="fundo-mini" style="' +
        estilo +
        '"></span>' +
        '<span class="fundo-nome">' +
        item.nome +
        "</span>" +
        '<span class="fundo-cat">' +
        item.categoria +
        "</span>";
      grade.appendChild(card);
    }
  }

  function selecionarFundoUI(id) {
    var F = window.DeltaflixFundos;
    fundoSelecionado = F.porId(id);
    renderGradeFundos();
    mostrarPreviewFundo(fundoSelecionado);
    var el = document.querySelector('[data-fundo-id="' + id + '"]');
    if (el) {
      focusElement(el);
    }
  }

  /* Pré-visualização: aplica temporariamente sobre o shell antes de confirmar. */
  function mostrarPreviewFundo(item) {
    var preview = document.getElementById("fundo-preview");
    var estilo = "";
    if (item.tipo === "imagem") {
      estilo = "background-image:url('" + item.valor + "')";
    } else if (item.tipo === "gradiente") {
      estilo = "background-image:" + item.valor;
    } else if (item.tipo === "cor") {
      estilo = "background-color:" + item.valor;
    } else {
      estilo = "background:#090a0d";
    }
    preview.style.cssText = estilo + ";border-radius:8px";
    preview.hidden = false;
  }

  function ajustarFundo(tipoAjuste, valor) {
    var F = window.DeltaflixFundos;
    if (!fundoSelecionado) {
      return;
    }
    var atual = F.fundoDoPerfil();
    fundoSelecionado = {
      tipo: fundoSelecionado.tipo,
      valor: fundoSelecionado.valor,
      escurecimento:
        tipoAjuste === "escuro" ? valor / 100 : atual.escurecimento,
      camada: tipoAjuste === "camada" ? valor / 100 : atual.camada,
    };
  }

  function aplicarFundoUI() {
    var F = window.DeltaflixFundos;
    if (!fundoSelecionado) {
      return;
    }
    var esc = parseInt(document.getElementById("rng-escuro").value, 10) / 100;
    var cam = parseInt(document.getElementById("rng-camada").value, 10) / 100;
    F.definirFundo({
      tipo: fundoSelecionado.tipo,
      valor: fundoSelecionado.valor,
      escurecimento: esc,
      camada: cam,
    });
    F.aplicar();
    showMessage("Fundo aplicado ao seu perfil.");
  }

  function restaurarFundoUI() {
    var F = window.DeltaflixFundos;
    F.restaurarPadrao();
    F.aplicar();
    fundoSelecionado = F.fundoDoPerfil();
    renderGradeFundos();
    document.getElementById("rng-escuro").value = 45;
    document.getElementById("rng-camada").value = 25;
    showMessage("Fundo padrão restaurado.");
  }

  /* ---------- Etapa 6: pesquisa global + teclado virtual ---------- */

  var tecladoAtivo = null; /* input alvo do teclado virtual */
  var tecladoLinhas = ["ABCDEFGHIJ", "KLMNOPQRST", "UVWXYZ0123", "456789_-"];

  function abrirTelaPesquisa() {
    mostrarTela("pesquisa");
    renderTeclado();
    document.getElementById("resultados-pesquisa").innerHTML = "";
    document.getElementById("inp-pesquisa").value = "";
    focusElement(document.querySelector("#teclado-virtual .tecla"));
  }

  function renderTeclado() {
    var cont = document.getElementById("teclado-virtual");
    cont.innerHTML = "";
    for (var i = 0; i < tecladoLinhas.length; i += 1) {
      var linha = document.createElement("div");
      linha.className = "teclado-linha";
      var letras = tecladoLinhas[i].split("");
      for (var j = 0; j < letras.length; j += 1) {
        linha.appendChild(criarTecla(letras[j], letras[j]));
      }
      cont.appendChild(linha);
    }
    var linhaAcoes = document.createElement("div");
    linhaAcoes.className = "teclado-linha";
    linhaAcoes.appendChild(criarTecla("espaco", "␣ Espaço", "espaco"));
    linhaAcoes.appendChild(criarTecla("apagar", "⌫ Apagar", "apagar"));
    linhaAcoes.appendChild(criarTecla("limpar", "✕ Limpar", "limpar"));
    cont.appendChild(linhaAcoes);
  }

  function criarTecla(valor, rotulo, especial) {
    var b = document.createElement("button");
    b.className = "tecla focusable" + (especial ? " tecla-especial" : "");
    b.setAttribute("data-tecla", valor);
    b.textContent = rotulo;
    return b;
  }

  function pressionarTecla(valor) {
    var inp = tecladoAtivo || document.getElementById("inp-pesquisa");
    if (valor === "espaco") {
      inp.value += " ";
    } else if (valor === "apagar") {
      inp.value = inp.value.slice(0, -1);
    } else if (valor === "limpar") {
      inp.value = "";
    } else {
      inp.value += valor;
    }
    /* Pesquisa em tempo real conforme digita. */
    if (inp.id === "inp-pesquisa") {
      executarPesquisaGlobal(inp.value);
    } else {
      executarPesquisaGenero();
    }
  }

  function executarPesquisaGlobal(termo) {
    var cont = document.getElementById("resultados-pesquisa");
    cont.innerHTML = "";
    if (!termo || !termo.replace(/\s/g, "")) {
      cont.innerHTML =
        '<p class="row-empty">Digite um termo para pesquisar títulos, gêneros, atores ou diretores.</p>';
      return;
    }
    var resultados = window.DeltaflixPesquisa.pesquisar(termo);
    if (resultados.length === 0) {
      cont.innerHTML =
        '<p class="row-empty">Nenhum resultado para “' +
        termo +
        "”. Tente outro termo.</p>";
      return;
    }
    cont.appendChild(
      criarFileira(
        resultados.length +
          " resultado" +
          (resultados.length > 1 ? "s" : "") +
          " para “" +
          termo +
          "”",
        "PESQUISA GLOBAL",
        resultados
      )
    );
    var primeiro = cont.querySelector(".poster-card");
    if (primeiro) {
      focusElement(primeiro);
    }
  }

  /* ---------- Etapa 6: pesquisa/filtros dentro do gênero ---------- */

  var filtroGeneroTipo = "todos";
  var filtroGeneroAno = "todos";

  function configurarTecladoGenero() {
    tecladoAtivo = document.getElementById("inp-pesquisa-genero");
  }

  function executarPesquisaGenero() {
    if (!generoAberto) {
      return;
    }
    var termo = document.getElementById("inp-pesquisa-genero").value;
    var r = window.DeltaflixPesquisa.pesquisarNoGenero(
      generoAberto,
      termo,
      filtroGeneroTipo,
      filtroGeneroAno
    );
    var cont = document.getElementById("genre-rows");
    cont.innerHTML = "";
    if (r.length === 0) {
      cont.innerHTML =
        '<p class="row-empty">Nenhum título no gênero “' +
        generoAberto +
        "” corresponde aos filtros atuais. Ajuste a pesquisa ou limpe os filtros.</p>";
      return;
    }
    var filmes = [],
      series = [];
    for (var i = 0; i < r.length; i += 1) {
      (r[i].tipo === "serie" ? series : filmes).push(r[i]);
    }
    if (filmes.length) {
      cont.appendChild(
        criarFileira(generoAberto + " — Filmes", "FILMES", filmes)
      );
    }
    if (series.length) {
      cont.appendChild(
        criarFileira(generoAberto + " — Séries", "SÉRIES", series)
      );
    }
    var primeiro = cont.querySelector(".poster-card");
    if (primeiro) {
      focusElement(primeiro);
    }
  }

  function aplicarFiltrosGenero() {
    var botoesTipo = document.querySelectorAll("[data-filtro-tipo]");
    var botoesAno = document.querySelectorAll("[data-filtro-ano]");
    var i;
    for (i = 0; i < botoesTipo.length; i += 1) {
      botoesTipo[i].setAttribute(
        "aria-pressed",
        botoesTipo[i].getAttribute("data-filtro-tipo") === filtroGeneroTipo
          ? "true"
          : "false"
      );
    }
    for (i = 0; i < botoesAno.length; i += 1) {
      botoesAno[i].setAttribute(
        "aria-pressed",
        botoesAno[i].getAttribute("data-filtro-ano") === filtroGeneroAno
          ? "true"
          : "false"
      );
    }
    executarPesquisaGenero();
  }

  function limparFiltrosGenero() {
    filtroGeneroTipo = "todos";
    filtroGeneroAno = "todos";
    document.getElementById("inp-pesquisa-genero").value = "";
    aplicarFiltrosGenero();
    showMessage("Filtros limpos.");
  }

  /* ---------- Integração do catálogo IPTV na interface principal ---------- */

  /* Converte itens Xtream (filmes/séries) para o formato dos cards da home.
   * Não descarta nada: canais ao vivo permanecem no módulo IPTV; os VOD
   * ganham fileiras na home com cartazes individuais. */
  function itemIptvParaCard(item, tipo) {
    return {
      id: "iptv-" + tipo + "-" + item.id,
      iptvId: item.id,
      iptvTipo: tipo,
      titulo: item.nome,
      descricao: item.sinopse || "",
      classificacao: item.classificacao || "—",
      ano: item.ano || "—",
      categoria: item.genero || item.categoria || "IPTV",
      duracao: item.duracao || "",
      capa: "poster-" + (((String(item.id).charCodeAt(0) || 65) % 6) + 1),
      imagem: item.poster || "",
      tipo: tipo === "serie" ? "serie" : "filme",
      urlStream: item.url || "",
    };
  }

  function integrarCatalogoIptvNaHome() {
    var iptv = window.DeltaflixIPTV;
    var catalogo = iptv && iptv.catalogoAtual ? iptv.catalogoAtual() : null;
    if (!catalogo) {
      return;
    }
    var dados = window.DeltaflixData;
    var i;
    if (catalogo.filmes && catalogo.filmes.length) {
      var filmes = [];
      for (i = 0; i < catalogo.filmes.length && i < 200; i += 1) {
        filmes.push(itemIptvParaCard(catalogo.filmes[i], "filme"));
      }
      dados.filmesIptv = function () {
        return window.DeltaflixParental.filter(filmes);
      };
      inserirFileiraIptv(
        {
          id: "iptv-filmes",
          titulo: "Filmes da sua lista",
          kicker: "CATÁLOGO IPTV",
          fonte: "filmesIptv",
        },
        3
      );
    }
    if (catalogo.series && catalogo.series.length) {
      var series = [];
      for (i = 0; i < catalogo.series.length && i < 200; i += 1) {
        series.push(itemIptvParaCard(catalogo.series[i], "serie"));
      }
      dados.seriesIptv = function () {
        return window.DeltaflixParental.filter(series);
      };
      inserirFileiraIptv(
        {
          id: "iptv-series",
          titulo: "Séries da sua lista",
          kicker: "CATÁLOGO IPTV",
          fonte: "seriesIptv",
        },
        4
      );
    }
  }

  /* Insere uma fileira IPTV na lista de fileiras da home (idempotente). */
  function inserirFileiraIptv(fileira, posicao) {
    var lista = window.DeltaflixData.fileiras;
    var i;
    for (i = 0; i < lista.length; i += 1) {
      if (lista[i].id === fileira.id) {
        return;
      }
    }
    lista.splice(Math.min(posicao, lista.length), 0, fileira);
  }

  document.addEventListener("DOMContentLoaded", function () {
    var P = window.DeltaflixPerfis;
    window.DeltaflixParental.load();
    P.carregarGarantido();
    var storageState = P.estadoPersistencia();
    if (storageState.recoveryRequired) {
      avisouFalhaPersistenciaPerfil = true;
      showMessage(
        storageState.recoveryCopyAvailable
          ? "Dados do perfil inválidos: o original foi preservado e uma cópia local foi criada para recuperação."
          : "Dados do perfil inválidos: o original foi preservado, mas a cópia auxiliar não pôde ser criada."
      );
    } else if (storageState.writeFailed) {
      avisouFalhaPersistenciaPerfil = true;
      showMessage(
        "Não foi possível salvar os dados do perfil. Verifique o armazenamento local."
      );
    }
    window.DeltaflixIPTV.restaurarCatalogo();
    integrarCatalogoIptvNaHome();
    renderFileiras();
    var destaque = window.DeltaflixData.destaques()[0];
    if (destaque) {
      preencherHero(destaque);
    }
    /* Sem perfil ativo: abre a tela de seleção de perfis. */
    if (!P.perfilAtivo()) {
      abrirTelaPerfis();
    } else {
      sincronizarLista();
      renderFileiras();
      aplicarTemaPerfil();
      window.DeltaflixFundos.aplicar();
      atualizarPerfilAtivoUI();
      mostrarTela("inicio");
      focusElement(document.getElementById("nav-home"));
      window.DeltaflixIPTV.autoConectar();
    }
  });

  document.addEventListener("change", function (event) {
    if (event.target && event.target.id === "parental-child-enabled") {
      var enabled = !!event.target.checked;
      document.getElementById("parental-max-age").disabled = !enabled;
      document.getElementById("parental-child-unknown").disabled = !enabled;
    }
  });

  /* Etapa 6: sliders de escurecimento/camada atualizam a prévia em tempo real. */
  document.addEventListener("input", function (event) {
    var alvo = event.target;
    if (!alvo || !alvo.getAttribute || !alvo.getAttribute("data-ajuste")) {
      return;
    }
    ajustarFundo(alvo.getAttribute("data-ajuste"), parseInt(alvo.value, 10));
    if (fundoSelecionado) {
      /* Etapa 7: prévia ao vivo do escurecimento aplicado na tela inteira. */
      var esc = parseInt(document.getElementById("rng-escuro").value, 10) / 100;
      window.DeltaflixFundos.aplicarComEscurecimento(fundoSelecionado, esc);
      mostrarPreviewFundo(fundoSelecionado);
    }
  });

  /* Etapa 6: teclado virtual assume o input focado (pesquisa global/gênero). */
  document.addEventListener("focusin", function (event) {
    var alvo = event.target;
    if (alvo && alvo.id === "inp-pesquisa") {
      tecladoAtivo = alvo;
    } else if (alvo && alvo.id === "inp-pesquisa-genero") {
      tecladoAtivo = alvo;
    }
  });

  document.addEventListener("click", function () {
    window.setTimeout(function () {
      if (avisouFalhaPersistenciaPerfil || !window.DeltaflixPerfis) {
        return;
      }
      var storageState = window.DeltaflixPerfis.estadoPersistencia();
      if (storageState.recoveryRequired) {
        avisouFalhaPersistenciaPerfil = true;
        showMessage(
          storageState.recoveryCopyAvailable
            ? "Dados do perfil inválidos: o original foi preservado e uma cópia local foi criada."
            : "Dados do perfil inválidos: o original foi preservado, mas a cópia auxiliar falhou."
        );
      } else if (storageState.writeFailed) {
        avisouFalhaPersistenciaPerfil = true;
        showMessage(
          "Armazenamento local indisponível ou cheio. A alteração pode valer só nesta sessão."
        );
      }
    }, 0);
  });
})();
