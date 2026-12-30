/* DELTAFLIX — Catálogo demonstrativo (Etapa 2)
 * Estrutura de dados pura, ES5, sem dependências.
 * Não contém links de reprodução nem simula disponibilidade de vídeos.
 */
(function (global) {
  "use strict";

  /* Cada conteúdo: id, titulo, descricao, tipo, categoria (gênero principal),
   * generos (gêneros secundários), ano, classificacao, capa, destaque, duracao,
   * popularidade (0-100), adicionadoEm (YYYY-MM-DD).
   * "capa" referencia gradientes de arte CSS locais — nenhuma imagem externa. */
  var catalogo = [
    {
      id: "df-001",
      titulo: "A Última Fronteira",
      descricao:
        "Quando o mapa termina, a jornada começa. Uma equipe parte em busca de um lugar que não deveria existir.",
      tipo: "filme",
      categoria: "Aventura",
      generos: ["Aventura", "Mistério"],
      ano: 2026,
      classificacao: "L",
      capa: "poster-frontier",
      imagem: "img/posters/poster-ultima-fronteira-tv.jpg",
      destaque: true,
      duracao: "1h 48min",
      popularidade: 92,
      adicionadoEm: "2026-12-01",
    },
    {
      id: "df-002",
      titulo: "Maré de Vidro",
      descricao:
        "Uma cidade costeira guarda segredos que a maré traz e leva a cada noite.",
      tipo: "filme",
      categoria: "Drama",
      generos: ["Drama", "Mistério", "Romance"],
      ano: 2026,
      classificacao: "12",
      capa: "poster-tide",
      destaque: false,
      duracao: "2h 05min",
      popularidade: 78,
      adicionadoEm: "2026-12-05",
    },
    {
      id: "df-003",
      titulo: "Arquivo Boreal",
      descricao:
        "Um investigador encontra registros que reescrevem um caso arquivado há trinta anos.",
      tipo: "serie",
      categoria: "Mistério",
      generos: ["Mistério", "Policial", "Suspense"],
      ano: 2025,
      classificacao: "14",
      capa: "poster-north",
      destaque: true,
      duracao: "3 temporadas",
      popularidade: 88,
      adicionadoEm: "2026-11-20",
    },
    {
      id: "df-004",
      titulo: "Cidade Suspensa",
      descricao:
        "Sobre as nuvens, uma metrópole flutua — e quem desce não volta igual.",
      tipo: "filme",
      categoria: "Ficção",
      generos: ["Ficção científica", "Fantasia", "Aventura"],
      ano: 2026,
      classificacao: "12",
      capa: "poster-city",
      destaque: false,
      duracao: "1h 57min",
      popularidade: 81,
      adicionadoEm: "2026-12-10",
    },
    {
      id: "df-005",
      titulo: "Jardim Lunar",
      descricao:
        "Dois botânicos disputam a última semente capaz de florescer fora da Terra.",
      tipo: "serie",
      categoria: "Aventura",
      generos: ["Aventura", "Ficção científica", "Família"],
      ano: 2025,
      classificacao: "L",
      capa: "poster-orbit",
      destaque: false,
      duracao: "2 temporadas",
      popularidade: 74,
      adicionadoEm: "2026-11-28",
    },
    {
      id: "df-006",
      titulo: "O Último Sinal",
      descricao:
        "Uma rádio abandonada volta a transmitir — e só uma pessoa escuta.",
      tipo: "filme",
      categoria: "Suspense",
      generos: ["Suspense", "Terror", "Mistério"],
      ano: 2026,
      classificacao: "14",
      capa: "poster-signal",
      destaque: false,
      duracao: "1h 36min",
      popularidade: 83,
      adicionadoEm: "2026-12-12",
    },
    {
      id: "df-007",
      titulo: "Linha de Origem",
      descricao:
        "Três gerações de uma família enfrentam a mesma escolha impossível.",
      tipo: "serie",
      categoria: "Drama",
      generos: ["Drama", "História"],
      ano: 2025,
      classificacao: "14",
      capa: "poster-garden",
      destaque: false,
      duracao: "4 temporadas",
      popularidade: 76,
      adicionadoEm: "2026-10-15",
    },
    {
      id: "df-008",
      titulo: "Rota do Eclipse",
      descricao:
        "Uma caravana atravessa continentes perseguindo o maior eclipse do século.",
      tipo: "filme",
      categoria: "Aventura",
      generos: ["Aventura", "Documentário", "Esportes"],
      ano: 2026,
      classificacao: "12",
      capa: "poster-eclipse",
      destaque: false,
      duracao: "2h 12min",
      popularidade: 69,
      adicionadoEm: "2026-12-14",
    },
    {
      id: "df-009",
      titulo: "Vertente Zero",
      descricao:
        "Uma mergulhadora localiza uma estrutura que não consta em nenhum mapa submarino.",
      tipo: "filme",
      categoria: "Ação",
      generos: ["Ação", "Mistério", "Suspense"],
      ano: 2025,
      classificacao: "14",
      capa: "poster-vertente",
      destaque: false,
      duracao: "1h 49min",
      popularidade: 85,
      adicionadoEm: "2026-11-05",
    },
    {
      id: "df-010",
      titulo: "Pulso de Ferro",
      descricao:
        "Ex-combatentes protegem uma comboia de refugiados por estradas hostis.",
      tipo: "filme",
      categoria: "Ação",
      generos: ["Ação", "Guerra", "Drama"],
      ano: 2026,
      classificacao: "16",
      capa: "poster-pulso",
      destaque: false,
      duracao: "2h 01min",
      popularidade: 80,
      adicionadoEm: "2026-12-08",
    },
    {
      id: "df-011",
      titulo: "Constelação Negra",
      descricao:
        "A tripulação de uma estação órfã detecta um sinal vindo de fora da galáxia.",
      tipo: "serie",
      categoria: "Ficção",
      generos: ["Ficção científica", "Suspense", "Mistério"],
      ano: 2026,
      classificacao: "14",
      capa: "poster-constelacao",
      destaque: false,
      duracao: "2 temporadas",
      popularidade: 90,
      adicionadoEm: "2026-12-15",
    },
    {
      id: "df-012",
      titulo: "Câmara Fria",
      descricao:
        "Um laboratório polar perde contato após registrar algo se movendo no gelo.",
      tipo: "filme",
      categoria: "Ficção",
      generos: ["Ficção científica", "Terror", "Suspense"],
      ano: 2025,
      classificacao: "16",
      capa: "poster-camara",
      destaque: false,
      duracao: "1h 44min",
      popularidade: 72,
      adicionadoEm: "2026-10-30",
    },
    {
      id: "df-013",
      titulo: "Vigilante de Neon",
      descricao:
        "Nas ruas de uma cidade que nunca dorme, alguém caça quem a lei esqueceu.",
      tipo: "serie",
      categoria: "Ação",
      generos: ["Ação", "Policial", "Crime"],
      ano: 2026,
      classificacao: "16",
      capa: "poster-neon",
      destaque: false,
      duracao: "3 temporadas",
      popularidade: 87,
      adicionadoEm: "2026-12-03",
    },
    {
      id: "df-014",
      titulo: "Estação Aurora",
      descricao:
        "Um museu flutuante guarda memórias que ainda reagem aos visitantes.",
      tipo: "serie",
      categoria: "Ficção",
      generos: ["Ficção científica", "Fantasia", "Família"],
      ano: 2025,
      classificacao: "L",
      capa: "poster-aurora",
      destaque: false,
      duracao: "1 temporada",
      popularidade: 66,
      adicionadoEm: "2026-09-18",
      minisserie: true,
    },
    {
      id: "df-015",
      titulo: "Trilha de Cinzas",
      descricao:
        "Um guia de montanha aceita levar um cliente até um acampamento proibido.",
      tipo: "filme",
      categoria: "Aventura",
      generos: ["Aventura", "Suspense", "Crime"],
      ano: 2025,
      classificacao: "12",
      capa: "poster-cinzas",
      destaque: false,
      duracao: "1h 52min",
      popularidade: 63,
      adicionadoEm: "2026-09-02",
    },
  ];

  /* Definição das fileiras da tela inicial. "Em alta" e "Adicionados recentemente"
   * derivam dos metadados (popularidade/adicionadoEm) automaticamente. */
  var fileiras = [
    {
      id: "continuar",
      titulo: "Continue assistindo",
      kicker: "RETOMAR DE ONDE PAROU",
      tipo: "progresso",
    },
    {
      id: "lancamentos",
      titulo: "Lançamentos",
      kicker: "RECENTES NO CATÁLOGO",
      filtro: function (c) {
        return c.ano >= 2026;
      },
      ordem: "adicao",
    },
    {
      id: "emalta",
      titulo: "Em alta",
      kicker: "O QUE TODO MUNDO ESTÁ ASSISTINDO DEMO",
      fonte: "emAlta",
    },
    {
      id: "populares",
      titulo: "Filmes populares",
      kicker: "MAIS ASSISTIDOS DEMO",
      filtro: function (c) {
        return c.tipo === "filme";
      },
      ordem: "popularidade",
    },
    {
      id: "series",
      titulo: "Séries",
      kicker: "TEMPORADAS COMPLETAS DEMO",
      filtro: function (c) {
        return c.tipo === "serie";
      },
      ordem: "popularidade",
    },
    {
      id: "recentes",
      titulo: "Adicionados recentemente",
      kicker: "NOVIDADES NO CATÁLOGO DEMO",
      fonte: "adicionadosRecentes",
    },
    {
      id: "acao",
      titulo: "Ação e aventura",
      kicker: "ADRENALINA EM CENA",
      filtro: function (c) {
        return c.categoria === "Ação" || c.categoria === "Aventura";
      },
    },
    {
      id: "ficcao",
      titulo: "Ficção científica",
      kicker: "MUNDOS ALÉM DO CONHECIDO",
      filtro: function (c) {
        return (
          c.categoria === "Ficção" ||
          (c.generos && c.generos.indexOf("Ficção científica") !== -1)
        );
      },
    },
    {
      id: "minhalista",
      titulo: "Minha lista",
      kicker: "SUA SELEÇÃO DESTA SESSÃO",
      tipo: "lista",
    },
  ];

  /* ---------- Motor de categorias automáticas ----------
   * Deriva, a partir dos metadados, todas as categorias que têm conteúdo.
   * Gêneros: categoria principal + generos[]; séries ganham fileiras próprias. */
  var GENEROS_TODOS = [
    "Ação",
    "Aventura",
    "Animação",
    "Anime",
    "Comédia",
    "Comédia romântica",
    "Drama",
    "Romance",
    "Terror",
    "Suspense",
    "Mistério",
    "Ficção científica",
    "Fantasia",
    "Policial",
    "Crime",
    "Documentário",
    "Guerra",
    "História",
    "Musical",
    "Família",
    "Infantil",
    "Faroeste",
    "Esportes",
    "Biografia",
  ];

  function generosDe(c) {
    var r = [c.categoria],
      i;
    if (c.generos) {
      for (i = 0; i < c.generos.length; i += 1) {
        if (r.indexOf(c.generos[i]) === -1) {
          r.push(c.generos[i]);
        }
      }
    }
    return r;
  }

  function visiveis(lista) {
    return global.DeltaflixParental ? global.DeltaflixParental.filter(lista) : lista.slice(0);
  }

  function porGenero(genero, tipo) {
    var r = [],
      i;
    var itens = visiveis(catalogo);
    /* Inclui também os itens IPTV (filmes/séries) se registrados. */
    if (typeof api.filmesIptv === "function" && tipo !== "serie") {
      itens = itens.concat(api.filmesIptv());
    }
    if (typeof api.seriesIptv === "function" && tipo !== "filme") {
      itens = itens.concat(api.seriesIptv());
    }
    for (i = 0; i < itens.length; i += 1) {
      var c = itens[i];
      if (tipo && c.tipo !== tipo) {
        continue;
      }
      if (generosDe(c).indexOf(genero) !== -1 && r.indexOf(c) === -1) {
        r.push(c);
      }
    }
    return r;
  }

  function ordenarPor(opcao, lista) {
    var r = lista.slice(0); /* cópia — nunca muta a origem */
    if (opcao === "popularidade") {
      r.sort(function (a, b) {
        return (b.popularidade || 0) - (a.popularidade || 0);
      });
    } else if (opcao === "adicao") {
      r.sort(function (a, b) {
        return (b.adicionadoEm || "") < (a.adicionadoEm || "") ? -1 : 1;
      });
    } else if (opcao === "ano") {
      r.sort(function (a, b) {
        return b.ano - a.ano;
      });
    }
    return r;
  }

  /* Exporta API simples em ES5. */
  var api = {
    fileiras: fileiras,
    generosTodos: GENEROS_TODOS,
    destaques: function () {
      var r = [],
        i;
      var itens = visiveis(catalogo);
      for (i = 0; i < itens.length; i += 1) {
        if (itens[i].destaque) {
          r.push(itens[i]);
        }
      }
      return r;
    },
    porId: function (id) {
      var i;
      for (i = 0; i < catalogo.length; i += 1) {
        if (catalogo[i].id === id && (!global.DeltaflixParental || !global.DeltaflixParental.isBlocked(catalogo[i]))) {
          return catalogo[i];
        }
      }
      /* Itens da lista IPTV (filmes/séries) registrados via home. */
      var extra = [api.filmesIptv, api.seriesIptv];
      for (i = 0; i < extra.length; i += 1) {
        if (typeof extra[i] === "function") {
          var listaExtra = extra[i]();
          for (var j = 0; j < listaExtra.length; j += 1) {
            if (listaExtra[j].id === id) { return listaExtra[j]; }
          }
        }
      }
      return null;
    },
    generosDe: generosDe,
    porGenero: porGenero,
    ordenarPor: ordenarPor,
    /* Gêneros com conteúdo: usado pela tela Explorar (nunca exibe vazio). */
    generosDisponiveis: function (tipo) {
      var r = [],
        i;
      for (i = 0; i < GENEROS_TODOS.length; i += 1) {
        if (porGenero(GENEROS_TODOS[i], tipo).length > 0) {
          r.push(GENEROS_TODOS[i]);
        }
      }
      return r;
    },
    /* Categorias de séries derivadas automaticamente dos metadados. */
    categoriasSeries: function () {
      var r = [],
        i;
      for (i = 0; i < GENEROS_TODOS.length; i += 1) {
        if (porGenero(GENEROS_TODOS[i], "serie").length > 0) {
          r.push({
            genero: GENEROS_TODOS[i],
            total: porGenero(GENEROS_TODOS[i], "serie").length,
          });
        }
      }
      return r;
    },
    emAlta: function () {
      return ordenarPor("popularidade", visiveis(catalogo)).slice(0, 10);
    },
    adicionadosRecentes: function () {
      return ordenarPor("adicao", visiveis(catalogo)).slice(0, 10);
    },
  };
  Object.defineProperty(api, "catalogo", { enumerable: true, get: function () { return visiveis(catalogo); } });
  global.DeltaflixData = api;
})(window);
