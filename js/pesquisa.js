/* DELTAFLIX — Pesquisa global e filtros (Etapa 6)
 * ES5 puro, Tizen 4.0. Pesquisa case-insensitive e parcial no catálogo local.
 * Não inventa resultados: só consulta metadados existentes. */
(function (global) {
  "use strict";

  function normalizar(texto) {
    return String(texto || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, ""); /* remove acentos */
  }

  /* Pesquisa global: título, gênero(s), atores e diretores (quando existirem
   * nos metadados). Case-insensitive, ignora acentos, exige correspondência
   * de TODAS as palavras digitadas (evita resultados por uma única letra).
   * Consulta o catálogo próprio e o catálogo IPTV (filmes/séries/canais),
   * sem duplicar itens. Campos ausentes são ignorados. */
  function camposDoItem(c) {
    return [
      c.titulo,
      c.nome,
      c.categoria,
      (c.generos || []).join ? (c.generos || []).join(" ") : "",
      c.genero || "",
      (c.atores || []).join(" "),
      c.diretor || "",
    ].join(" ");
  }

  function pesquisar(termo) {
    var t = normalizar(termo);
    var r = [];
    if (!t) {
      return r;
    }
    /* Todas as palavras do termo devem aparecer no item. */
    var palavras = t.split(/\s+/).filter(function (p) { return p; });
    if (!palavras.length) {
      return r;
    }
    function confere(c) {
      var texto = normalizar(camposDoItem(c));
      for (var k = 0; k < palavras.length; k += 1) {
        if (texto.indexOf(palavras[k]) === -1) {
          return false;
        }
      }
      return true;
    }
    var fontes = [];
    var D = global.DeltaflixData;
    if (D) {
      if (D.catalogo) { fontes = fontes.concat(D.catalogo); }
      if (typeof D.filmesIptv === "function") { fontes = fontes.concat(D.filmesIptv()); }
      if (typeof D.seriesIptv === "function") { fontes = fontes.concat(D.seriesIptv()); }
    }
    var IPTV = global.DeltaflixIPTV;
    if (IPTV && IPTV.catalogoAtual) {
      var cat = IPTV.catalogoAtual();
      if (cat && cat.canais) { fontes = fontes.concat(cat.canais); }
    }
    for (var i = 0; i < fontes.length; i += 1) {
      var c = fontes[i];
      if (confere(c) && r.indexOf(c) === -1) {
        r.push(c);
      }
    }
    return r;
  }

  /* Pesquisa dentro de um gênero, com filtros opcionais de tipo e ano. */
  function pesquisarNoGenero(genero, termo, filtroTipo, filtroAno) {
    var base = global.DeltaflixData.porGenero(genero, null);
    var t = normalizar(termo);
    var r = [];
    for (var i = 0; i < base.length; i += 1) {
      var c = base[i];
      if (filtroTipo && filtroTipo !== "todos" && c.tipo !== filtroTipo) {
        continue;
      }
      if (
        filtroAno &&
        filtroAno !== "todos" &&
        String(c.ano) !== String(filtroAno)
      ) {
        continue;
      }
      if (t) {
        var texto = normalizar(
          [
            c.titulo,
            c.categoria,
            (c.generos || []).join(" "),
            (c.atores || []).join(" "),
            c.diretor || "",
          ].join(" ")
        );
        if (texto.indexOf(t) === -1) {
          continue;
        }
      }
      r.push(c);
    }
    return r;
  }

  global.DeltaflixPesquisa = {
    pesquisar: pesquisar,
    pesquisarNoGenero: pesquisarNoGenero,
    normalizar: normalizar,
  };
})(window);
