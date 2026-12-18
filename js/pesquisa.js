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
   * nos metadados). Campos ausentes são simplesmente ignorados. */
  function pesquisar(termo) {
    var t = normalizar(termo);
    var r = [];
    if (!t) {
      return r;
    }
    var cat = global.DeltaflixData.catalogo;
    for (var i = 0; i < cat.length; i += 1) {
      var c = cat[i];
      var campos = [
        c.titulo,
        c.categoria,
        (c.generos || []).join(" "),
        (c.atores || []).join(" "),
        c.diretor || "",
      ];
      var texto = normalizar(campos.join(" "));
      if (texto.indexOf(t) !== -1 && r.indexOf(c) === -1) {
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
          ].join(" "),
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
