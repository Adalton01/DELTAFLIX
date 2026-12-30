/* DELTAFLIX — Pesquisa global e filtros (Etapa 6)
 * ES5 puro, Tizen 4.0. Pesquisa objetiva sobre metadados existentes.
 * - Ignora maiúsculas/minúsculas e acentos (normalização NFD).
 * - Ignora espaços duplicados e aparas.
 * - Consultas curtas ou com letras isoladas (ex.: "O", "OU", "O U") exigem
 *   correspondência estrita no título para evitar falsos positivos.
 * - Palavras múltiplas exigem correspondência de todas as palavras.
 * - Prioriza correspondência exata ou por prefixo no título completo.
 */
(function (global) {
  "use strict";

  function normalizar(texto) {
    var s = String(texto || "").toLowerCase();
    if (s.normalize) {
      s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }
    return s.replace(/\s+/g, " ").trim();
  }

  function comLimitesDePalavra(textoNorm) {
    return (
      " " +
      textoNorm
        .replace(/[^a-z0-9]+/g, " ")
        .replace(/\s+/g, " ")
        .trim() +
      " "
    );
  }

  function camposDoItem(c) {
    return [
      c.titulo || "",
      c.nome || "",
      c.categoria || "",
      c.category || "",
      (c.generos || []).join ? (c.generos || []).join(" ") : "",
      c.genero || "",
      (c.atores || []).join ? (c.atores || []).join(" ") : "",
      c.diretor || "",
    ].join(" ");
  }

  function conferePalavras(c, termoNorm, palavras) {
    if (!palavras.length) {
      return true;
    }

    var tituloNorm = normalizar(c.titulo || c.nome || "");
    var tituloLimites = comLimitesDePalavra(tituloNorm);

    if (palavras.length === 1 && palavras[0].length === 1) {
      return false;
    }

    if (palavras.length === 1 && palavras[0].length === 2) {
      var p2 = palavras[0];
      var partesTitulo = tituloNorm.split(" ");
      var matchInicia = tituloNorm.indexOf(p2) === 0;
      var matchParte = false;
      for (var j = 0; j < partesTitulo.length; j += 1) {
        if (partesTitulo[j].indexOf(p2) === 0) {
          matchParte = true;
          break;
        }
      }
      return matchInicia || matchParte;
    }

    /* Quando todas as palavras têm apenas 1 caractere (ex.: "O U"),
     * exige sequência consecutiva iniciada em limite de palavra no título. */
    var temPalavraLonga = false;
    for (var m = 0; m < palavras.length; m += 1) {
      if (palavras[m].length >= 2) {
        temPalavraLonga = true;
        break;
      }
    }
    if (!temPalavraLonga) {
      return tituloLimites.indexOf(" " + termoNorm) !== -1;
    }

    var textoCompleto = normalizar(camposDoItem(c));
    var textoLimites = comLimitesDePalavra(textoCompleto);

    for (var k = 0; k < palavras.length; k += 1) {
      var p = palavras[k];
      if (p.length === 1) {
        if (k < palavras.length - 1) {
          if (textoLimites.indexOf(" " + p + " ") === -1) {
            return false;
          }
        } else if (textoLimites.indexOf(" " + p) === -1) {
          return false;
        }
      } else if (p.length === 2) {
        if (textoLimites.indexOf(" " + p) === -1) {
          return false;
        }
      } else if (textoCompleto.indexOf(p) === -1) {
        return false;
      }
    }
    return true;
  }

  function pesquisar(termo) {
    var t = normalizar(termo);
    var r = [];
    if (!t) {
      return r;
    }
    var palavras = t.split(" ").filter(function (p) {
      return p.length > 0;
    });
    if (!palavras.length) {
      return r;
    }

    if (palavras.length === 1 && palavras[0].length === 1) {
      return [];
    }

    var fontes = [];
    var D = global.DeltaflixData;
    var temFilmesIptv = !!(D && typeof D.filmesIptv === "function");
    var temSeriesIptv = !!(D && typeof D.seriesIptv === "function");
    if (D) {
      if (D.catalogo) {
        fontes = fontes.concat(D.catalogo);
      }
      if (temFilmesIptv) {
        fontes = fontes.concat(D.filmesIptv());
      }
      if (temSeriesIptv) {
        fontes = fontes.concat(D.seriesIptv());
      }
    }
    var IPTV = global.DeltaflixIPTV;
    if (IPTV && IPTV.catalogoAtual) {
      var cat = IPTV.catalogoAtual();
      var P = global.DeltaflixParental;
      if (cat && cat.canais) {
        fontes = fontes.concat(P && P.filter ? P.filter(cat.canais) : cat.canais);
      }
      if (!temFilmesIptv && cat && cat.filmes) {
        fontes = fontes.concat(P && P.filter ? P.filter(cat.filmes) : cat.filmes);
      }
      if (!temSeriesIptv && cat && cat.series) {
        fontes = fontes.concat(P && P.filter ? P.filter(cat.series) : cat.series);
      }
    }

    var idsVistos = {};
    for (var i = 0; i < fontes.length; i += 1) {
      var c = fontes[i];
      if (!c) {
        continue;
      }
      var chaveId = c.id ? String(c.id) : null;
      if (r.indexOf(c) !== -1 || (chaveId && idsVistos[chaveId])) {
        continue;
      }
      if (conferePalavras(c, t, palavras)) {
        r.push(c);
        if (chaveId) {
          idsVistos[chaveId] = true;
        }
      }
    }

    r.sort(function (a, b) {
      var ta = normalizar(a.titulo || a.nome || "");
      var tb = normalizar(b.titulo || b.nome || "");
      var exatoA = ta === t ? 0 : 1;
      var exatoB = tb === t ? 0 : 1;
      if (exatoA !== exatoB) {
        return exatoA - exatoB;
      }

      var iniciaA = ta.indexOf(t) === 0 ? 0 : 1;
      var iniciaB = tb.indexOf(t) === 0 ? 0 : 1;
      if (iniciaA !== iniciaB) {
        return iniciaA - iniciaB;
      }

      var contemA = ta.indexOf(t) !== -1 ? 0 : 1;
      var contemB = tb.indexOf(t) !== -1 ? 0 : 1;
      if (contemA !== contemB) {
        return contemA - contemB;
      }

      return ta.localeCompare(tb);
    });

    return r;
  }

  /* Pesquisa dentro de um gênero, com filtros opcionais de tipo e ano. */
  function pesquisarNoGenero(genero, termo, filtroTipo, filtroAno) {
    var base = global.DeltaflixData.porGenero(genero, null);
    var t = normalizar(termo);
    var r = [];
    var palavras = t
      ? t.split(" ").filter(function (p) {
          return p.length > 0;
        })
      : [];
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
      if (palavras.length > 0 && !conferePalavras(c, t, palavras)) {
        continue;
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
