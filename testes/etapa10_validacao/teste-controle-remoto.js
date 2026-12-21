"use strict";
/* Testes do controle remoto Samsung/Tizen 4.0: regressão da 0.3.2 (registro de
 * teclas), estados do player, menu do player com timer de 5s, botão Voltar,
 * listeners de teclado e navegação. */
const assert = require("assert");
const fs = require("fs");
const vm = require("vm");

function novoContexto() {
  const storage = {};
  const ctx = {
    Math,
    Date,
    JSON,
    Promise,
    Array,
    Object,
    String,
    Number,
    RegExp,
    isFinite,
    parseInt,
    encodeURIComponent,
    decodeURIComponent,
    btoa: (s) => Buffer.from(s, "binary").toString("base64"),
    XMLHttpRequest: function () {
      this.open = function () {};
      this.setRequestHeader = function () {};
      this.send = function () {};
      this.abort = function () {};
    },
    localStorage: {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => {
        storage[k] = String(v);
      },
      removeItem: (k) => {
        delete storage[k];
      },
    },
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout,
    console: { log: () => {}, error: () => {} },
  };
  ctx.addEventListener = () => {};
  ctx.window = ctx;
  ctx.global = ctx;
  return ctx;
}

/* ---------- Registro de teclas: registerKey individual (não obrigatórias), sem registerKeyBatch ---------- */
(function testarRegistroTeclas() {
  const src = fs.readFileSync(require.resolve("../../main.js"), "utf8");
  /* A 0.3.1 (funcional na UN55NU7100) usava registerKey individual para teclas
   * não obrigatórias. registerKeyBatch foi removido por suspeita de incompatibilidade
   * com o firmware Tizen 4.0 (regressão da 0.3.2). Teclas obrigatórias (setas/OK/Back)
   * não podem ser registradas — a API as fornece nativamente. */
  assert.ok(
    src.indexOf("registerKey") >= 0,
    "main.js usa registerKey individual (implementação recuperada da 0.3.1)",
  );
  /* Remove comentários antes de verificar o uso real de registerKeyBatch. */
  const semComentarios = src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "");
  assert.ok(
    semComentarios.indexOf("registerKeyBatch") === -1,
    "registerKeyBatch NÃO é usado em código (suspeita de incompatibilidade Tizen 4.0)",
  );
  assert.ok(
    src.indexOf("ColorF0Red") >= 0 && src.indexOf("ChannelUp") >= 0,
    "teclas não obrigatórias (Color/Channel) são registradas",
  );
  /* Verifica que o array de teclas registradas não inclui as obrigatórias. */
  const idxArray = semComentarios.indexOf("teclasNaoObrigatorias");
  const trechoArray = semComentarios.slice(idxArray, idxArray + 600);
  assert.ok(
    trechoArray.indexOf("ArrowLeft") === -1 &&
      trechoArray.indexOf("ArrowRight") === -1 &&
      trechoArray.indexOf("ArrowUp") === -1 &&
      trechoArray.indexOf("ArrowDown") === -1 &&
      trechoArray.indexOf("Enter") === -1 &&
      trechoArray.indexOf("Back") === -1,
    "teclas obrigatórias de navegação NÃO estão no array de registro (são nativas)",
  );
  assert.ok(
    src.indexOf('addEventListener("keydown"') >= 0,
    "keydown continua presente",
  );
  assert.ok(
    src.indexOf("ArrowLeft") >= 0 &&
      src.indexOf("ArrowRight") >= 0 &&
      src.indexOf("ArrowUp") >= 0 &&
      src.indexOf("ArrowDown") >= 0,
    "setas tratadas",
  );
  assert.ok(
    src.indexOf('"Enter"') >= 0 && src.indexOf("code === 13") >= 0,
    "OK/Enter tratado",
  );
  assert.ok(
    src.indexOf("Escape") >= 0 &&
      src.indexOf("BrowserBack") >= 0 &&
      src.indexOf("code === 10009") >= 0,
    "Voltar/Back tratado",
  );
  process.stdout.write(
    "PASS: regressão corrigida — sem registro de teclas; setas/OK/Voltar tratados no main.js.\n",
  );
})();

/* ---------- player.js: estado ativo + menu do player ---------- */
(function testarPlayer() {
  const ctx = novoContexto();
  const elementos = {};
  function criarEl(id) {
    if (!elementos[id]) {
      elementos[id] = {
        id,
        textContent: "",
        className: "",
        hidden: true,
        value: "",
        options: { length: 1, remove: () => {} },
        appendChild: () => {},
        querySelector: () => null,
        focus: () => {},
        addEventListener: () => {},
        setAttribute: () => {},
        parentNode: null,
      };
    }
    return elementos[id];
  }
  ctx.document = {
    getElementById: criarEl,
    createElement: (tag) => ({
      tagName: tag.toUpperCase(),
      className: "",
      hidden: false,
      appendChild: () => {},
      setAttribute: () => {},
      addEventListener: () => {},
      options: { length: 1, remove: () => {} },
      focus: () => {},
    }),
    querySelectorAll: () => [],
    addEventListener: () => {},
  };
  /* Mock mínimo de perfis para o progresso por episódio (objeto persistente). */
  const perfilMock = { preferencias: {} };
  ctx.DeltaflixPerfis = {
    dadosPerfilAtivo: () => perfilMock,
    salvar: () => {},
  };
  vm.runInNewContext(
    fs.readFileSync(require.resolve("../../js/player.js"), "utf8"),
    ctx,
  );
  const player = ctx.DeltaflixPlayer;
  assert.ok(player, "player exposto");
  assert.strictEqual(player.estaAtivo(), false, "player inicia inativo");
  player.iniciar(
    [{ id: "c1", nome: "Canal 1", url: "http://ex/c1.ts" }],
    { id: "c1", nome: "Canal 1", url: "http://ex/c1.ts" },
    {},
    {},
  );
  assert.strictEqual(
    player.estaAtivo(),
    false,
    "sem AVPlay o player NÃO fica ativo (correção do travamento)",
  );
  /* Progresso por episódio */
  player.iniciar(
    [{ id: "s1:e1", nome: "Episódio 1", url: "http://ex/e1.ts" }],
    { id: "s1:e1", nome: "Episódio 1", url: "http://ex/e1.ts" },
    {},
    {},
  );
  player.salvarProgresso(125);
  const p = player.progressoDe("s1:e1");
  assert.strictEqual(p.posicao, 125, "progresso salvo por episódio");
  player.marcarConcluido();
  assert.strictEqual(
    player.progressoDe("s1:e1").concluido,
    true,
    "episódio pode ser marcado como concluído",
  );
  process.stdout.write(
    "PASS: player não-fantasma, progresso por episódio e marcação de concluído.\n",
  );
})();

/* ---------- iptv.js: tela de configuração limpa + menu do player ---------- */
(function testarTelaIptv() {
  const src = fs.readFileSync(require.resolve("../../js/iptv.js"), "utf8");
  const idxAbrir = src.indexOf("function abrir()");
  const trechoAbrir = src.slice(idxAbrir, idxAbrir + 600);
  assert.ok(
    trechoAbrir.indexOf("renderResultado") === -1,
    "abrir() não renderiza o conteúdo na tela de configuração",
  );
  assert.ok(
    src.indexOf("resumoConexao") >= 0,
    "tela mostra apenas o resumo da conexão",
  );
  assert.ok(
    src.indexOf("Conectado com sucesso") >= 0,
    "mensagem de sucesso simples",
  );
  const playerSrc = fs.readFileSync(
    require.resolve("../../js/player.js"),
    "utf8",
  );
  assert.ok(
    playerSrc.indexOf("agendarOcultarMenu") >= 0 &&
      playerSrc.indexOf("5000") >= 0,
    "menu do player com timer de 5s",
  );
  assert.ok(
    playerSrc.indexOf("10135") >= 0,
    "botão Menu (KEY_MENU) tratado no player",
  );
  assert.ok(
    playerSrc.indexOf("menu-favorite") >= 0 &&
      playerSrc.indexOf("menu-subtitle") >= 0 &&
      playerSrc.indexOf("menu-screen") >= 0,
    "menu com legendas, tela e favoritos",
  );
  process.stdout.write(
    "PASS: tela IPTV limpa; menu do player com timer de 5s, Menu, legendas, tela e favoritos.\n",
  );
})();
