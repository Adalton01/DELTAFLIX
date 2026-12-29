/* DELTAFLIX — Perfis, personalização, avaliações e persistência (Etapa 5)
 * ES5 puro, compatível com Tizen 4.0 (Chromium M56).
 * Persistência: localStorage (suportado pelo WebKit/Chromium do Tizen TV). */
(function (global) {
  "use strict";

  var CHAVE = "deltaflix.dados.v1";
  var dados = null;
  var storageRecoveryRequired = false;
  var storageRecoveryCopyAvailable = false;
  var storageWriteFailed = false;

  /* Avatares vetoriais locais: não dependem das fontes emoji da televisão. */

  var AVATARES = [
    { id: "av-delta", arquivo: "img/avatares/avatar-dalton.png", nome: "Dalton" },
    { id: "av-coracao", arquivo: "img/avatares/avatar-familia.png", nome: "Família" },
    { id: "av-foguete", arquivo: "img/avatares/avatar-kids.png", nome: "Kids" },
    { id: "avatar-adicionar", arquivo: "img/avatares/avatar-adicionar.png", nome: "Adicionar perfil" },
    { id: "av-estrela", arquivo: "img/avatares/av-estrela.svg", nome: "Astronauta Estelar" },
    { id: "av-gato", arquivo: "img/avatares/av-gato.svg", nome: "Gato" },
    { id: "av-cachorro", arquivo: "img/avatares/av-cachorro.svg", nome: "Cachorro" },
    { id: "av-panda", arquivo: "img/avatares/av-panda.svg", nome: "Panda" },
    { id: "av-alien", arquivo: "img/avatares/av-alien.svg", nome: "Alien" },
    { id: "av-robô", arquivo: "img/avatares/av-robo.svg", nome: "Robô" },
    { id: "av-fantasma", arquivo: "img/avatares/av-fantasma.svg", nome: "Fantasma" },
    { id: "av-tigre", arquivo: "img/avatares/av-tigre.svg", nome: "Tigre" },
    { id: "av-unicornio", arquivo: "img/avatares/av-unicornio.svg", nome: "Unicórnio" },
    { id: "av-lua", arquivo: "img/avatares/av-lua.svg", nome: "Guardião Lunar" },
    { id: "av-fogo", arquivo: "img/avatares/av-fogo.svg", nome: "Viajante das Chamas" },
    { id: "av-musica", arquivo: "img/avatares/av-musica.svg", nome: "DJ Nebulosa" },
    { id: "av-girafa", arquivo: "img/avatares/av-girafa.svg", nome: "Girafa" },
    { id: "av-polvo", arquivo: "img/avatares/av-polvo.svg", nome: "Polvo" },
    { id: "av-aviao", arquivo: "img/avatares/av-aviao.svg", nome: "Piloto" }
  ];

  /* ---------- Temas prontos (identidade padrão: grafite + vermelho) ---------- */

  var TEMAS = [
    {
      id: "tema-delta",
      nome: "DELTA (padrão)",
      fundo: "#090a0d",
      destaque: "#E50914",
      secundario: "#ff6b61",
    },
    {
      id: "tema-rubi",
      nome: "Rubi profundo",
      fundo: "#120a0c",
      destaque: "#c40812",
      secundario: "#ff5c52",
    },
    {
      id: "tema-carmim",
      nome: "Carmim vibrante",
      fundo: "#0c0a10",
      destaque: "#ff2740",
      secundario: "#ff8a82",
    },
    {
      id: "tema-gelo",
      nome: "Gelo sobre grafite",
      fundo: "#090c10",
      destaque: "#4d9aff",
      secundario: "#8db9ff",
    },
    {
      id: "tema-esmeralda",
      nome: "Esmeralda",
      fundo: "#0a0f0c",
      destaque: "#0fce7c",
      secundario: "#7ce0b4",
    },
    {
      id: "tema-ambar",
      nome: "Âmbar cinematográfico",
      fundo: "#0f0c08",
      destaque: "#ffb020",
      secundario: "#ffd88a",
    },
    {
      id: "tema-violeta",
      nome: "Violeta noturno",
      fundo: "#0d0a14",
      destaque: "#8c5cff",
      secundario: "#c0a3ff",
    },
  ];

  /* ---------- Persistência ---------- */

  function novoId(prefixo) {
    return (
      prefixo +
      "-" +
      Date.now().toString(36) +
      "-" +
      Math.floor(Math.random() * 1e6).toString(36)
    );
  }

  function perfilPadrao() {
    return {
      ids: [] /* IDs em Minha lista */,
      avaliacoes: {} /* { idConteudo: 1..5 } */,
      historico: [] /* IDs já abertos */,
      preferencias: {},
    };
  }

  function dadosIniciais() {
    /* Perfis padrão da família. Perfis existentes na TV nunca são tocados:
     * isto só roda quando não há dados salvos (primeira instalação). */
    var perfisPadrao = [
      { nome: "Dalton", avatar: "av-delta", tema: "tema-delta" },
      { nome: "Andreia", avatar: "av-coracao", tema: "tema-carmim" },
      { nome: "Enzo", avatar: "av-foguete", tema: "tema-gelo" },
    ];
    var lista = [];
    var i;
    for (i = 0; i < perfisPadrao.length; i += 1) {
      lista.push({
        id: novoId("pf"),
        nome: perfisPadrao[i].nome,
        avatar: perfisPadrao[i].avatar,
        tema: perfisPadrao[i].tema,
        criadoEm: new Date().toISOString(),
        dados: perfilPadrao(),
      });
    }
    return { perfis: lista, perfilAtivoId: null };
  }

  function carregar() {
    if (dados) {
      return dados;
    }
    var bruto = null;
    try {
      bruto = global.localStorage.getItem(CHAVE);
      if (bruto) {
        dados = JSON.parse(bruto);
        if (!dados || !dados.perfis || !dados.perfis.length) {
          throw new Error("dados inválidos");
        }
      } else {
        dados = dadosIniciais();
        salvar();
      }
    } catch (e) {
      /* Guarda o conteúdo bruto e impede que o estado vazio o sobrescreva. */
      try {
        if (bruto !== null) { global.localStorage.setItem(CHAVE + ".backupErro", bruto); storageRecoveryCopyAvailable = true; }
      } catch (e2) {
        /* ignore */
      }
      dados = dadosIniciais();
      storageRecoveryRequired = bruto !== null;
      if (!storageRecoveryRequired) { salvar(); }
    }
    return dados;
  }

  function salvar() {
    if (storageRecoveryRequired) { return false; }
    try {
      global.localStorage.setItem(CHAVE, JSON.stringify(dados));
      storageWriteFailed = false;
      return true;
    } catch (e) {
      /* Armazenamento cheio ou indisponível: mantém em memória. */
      storageWriteFailed = true;
      return false;
    }
  }

  function estadoPersistencia() {
    return { recoveryRequired: storageRecoveryRequired, recoveryCopyAvailable: storageRecoveryCopyAvailable, writeFailed: storageWriteFailed };
  }

  /* ---------- API de perfis ---------- */

  function perfis() {
    return carregar().perfis;
  }

  function perfilAtivo() {
    var d = carregar();
    if (!d.perfilAtivoId) {
      return null;
    }
    for (var i = 0; i < d.perfis.length; i += 1) {
      if (d.perfis[i].id === d.perfilAtivoId) {
        return d.perfis[i];
      }
    }
    return null;
  }

  function criarPerfil(nome, avatarId, temaId) {
    var d = carregar();
    var p = {
      id: novoId("pf"),
      nome: nome || "Perfil",
      avatar: avatarId || "av-delta",
      tema: temaId || "tema-delta",
      criadoEm: new Date().toISOString(),
      dados: perfilPadrao(),
    };
    d.perfis.push(p);
    salvar();
    return p;
  }

  function editarPerfil(id, mudancas) {
    var d = carregar();
    for (var i = 0; i < d.perfis.length; i += 1) {
      if (d.perfis[i].id === id) {
        if (mudancas.nome !== undefined) {
          d.perfis[i].nome = mudancas.nome;
        }
        if (mudancas.avatar !== undefined) {
          d.perfis[i].avatar = mudancas.avatar;
        }
        if (mudancas.tema !== undefined) {
          d.perfis[i].tema = mudancas.tema;
        }
        salvar();
        return d.perfis[i];
      }
    }
    return null;
  }

  function excluirPerfil(id) {
    var d = carregar();
    if (d.perfis.length <= 1) {
      return false; /* Nunca exclui o último. */
    }
    var novos = [];
    for (var i = 0; i < d.perfis.length; i += 1) {
      if (d.perfis[i].id !== id) {
        novos.push(d.perfis[i]);
      }
    }
    d.perfis = novos;
    if (d.perfilAtivoId === id) {
      d.perfilAtivoId = null;
    }
    salvar();
    return true;
  }

  function selecionarPerfil(id) {
    var d = carregar();
    for (var i = 0; i < d.perfis.length; i += 1) {
      if (d.perfis[i].id === id) {
        d.perfilAtivoId = id;
        salvar();
        return d.perfis[i];
      }
    }
    return null;
  }

  function sairPerfil() {
    var d = carregar();
    d.perfilAtivoId = null;
    salvar();
  }

  /* ---------- Dados por perfil (lista, avaliações, histórico) ---------- */

  function dadosPerfilAtivo() {
    var p = perfilAtivo();
    if (!p) {
      return { ids: [], avaliacoes: {}, historico: [], preferencias: {} };
    }
    if (!p.dados) {
      p.dados = perfilPadrao();
    }
    if (!p.dados.preferencias) {
      p.dados.preferencias = {};
    }
    if (!p.dados.ids) { p.dados.ids = []; }
    if (!p.dados.avaliacoes) { p.dados.avaliacoes = {}; }
    if (!p.dados.historico) { p.dados.historico = []; }
    return p.dados;
  }

  function alternarLista(id) {
    var d = dadosPerfilAtivo();
    var i = d.ids.indexOf(id);
    if (i === -1) {
      d.ids.push(id);
      salvar();
      return true;
    }
    d.ids.splice(i, 1);
    salvar();
    return false;
  }

  function avaliar(idConteudo, nota) {
    var d = dadosPerfilAtivo();
    if (nota >= 1 && nota <= 5) {
      d.avaliacoes[idConteudo] = nota;
    } else {
      delete d.avaliacoes[idConteudo];
    }
    salvar();
  }

  function notaDe(idConteudo) {
    var d = dadosPerfilAtivo();
    return d.avaliacoes[idConteudo] || 0;
  }

  function registrarHistorico(idConteudo) {
    var d = dadosPerfilAtivo();
    if (d.historico.indexOf(idConteudo) === -1) {
      d.historico.push(idConteudo);
      salvar();
    }
  }

  /* Exporta API ES5. */
  global.DeltaflixPerfis = {
    AVATARES: AVATARES,
    TEMAS: TEMAS,
    avatarPorId: function (id) {
      for (var i = 0; i < AVATARES.length; i += 1) {
        if (AVATARES[i].id === id) {
          return AVATARES[i];
        }
      }
      return AVATARES[0];
    },
    temaPorId: function (id) {
      for (var i = 0; i < TEMAS.length; i += 1) {
        if (TEMAS[i].id === id) {
          return TEMAS[i];
        }
      }
      return TEMAS[0];
    },
    perfis: perfis,
    perfilAtivo: perfilAtivo,
    criarPerfil: criarPerfil,
    editarPerfil: editarPerfil,
    excluirPerfil: excluirPerfil,
    selecionarPerfil: selecionarPerfil,
    sairPerfil: sairPerfil,
    dadosPerfilAtivo: dadosPerfilAtivo,
    alternarLista: alternarLista,
    avaliar: avaliar,
    notaDe: notaDe,
    registrarHistorico: registrarHistorico,
    salvar: salvar,
    carregarGarantido: carregar,
    novoId: novoId,
    estadoPersistencia: estadoPersistencia,
  };
})(window);
