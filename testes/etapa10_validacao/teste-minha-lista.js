"use strict";
/* Teste de isolamento da Minha lista entre perfis + persistência. */
const assert = require("assert");
const fs = require("fs");
const vm = require("vm");
const storage = {};
const ctx = {
  window: {},
  Date,
  JSON,
  Math,
  Promise,
  setTimeout,
  localStorage: {
    getItem: (k) => (k in storage ? storage[k] : null),
    setItem: (k, v) => {
      storage[k] = String(v);
    },
    removeItem: (k) => {
      delete storage[k];
    },
  },
};
ctx.window = ctx;
vm.runInNewContext(
  fs.readFileSync(require.resolve("../../js/perfis.js"), "utf8"),
  ctx,
);
const P = ctx.DeltaflixPerfis;
P.carregarGarantido();
P.criarPerfil("Perfil B de teste", "aurora", "gelo");
const lista = P.perfis();
const a = lista[0],
  b = lista[1];
assert.ok(a && b, "dois perfis existem");
P.selecionarPerfil(a.id);
P.alternarLista("df-001");
assert.strictEqual(P.dadosPerfilAtivo().ids.length, 1, "perfil A tem um item");
P.selecionarPerfil(b.id);
assert.strictEqual(P.dadosPerfilAtivo().ids.length, 0, "perfil B comeca vazio");
P.alternarLista("df-002");
assert.strictEqual(P.dadosPerfilAtivo().ids.length, 1, "perfil B tem um item");
P.alternarLista("df-002"); // remove
assert.strictEqual(
  P.dadosPerfilAtivo().ids.length,
  0,
  "remocao em B nao afeta A",
);
P.selecionarPerfil(a.id);
assert.strictEqual(P.dadosPerfilAtivo().ids.length, 1, "A preservado");
/* Persistencia: recarrega do storage simulado */
delete ctx.DeltaflixPerfis;
const ctx2 = {
  window: {},
  Date,
  JSON,
  Math,
  Promise,
  setTimeout,
  localStorage: {
    getItem: (k) => (k in storage ? storage[k] : null),
    setItem: (k, v) => {
      storage[k] = String(v);
    },
    removeItem: (k) => {
      delete storage[k];
    },
  },
};
ctx2.window = ctx2;
vm.runInNewContext(
  fs.readFileSync(require.resolve("../../js/perfis.js"), "utf8"),
  ctx2,
);
const P2 = ctx2.DeltaflixPerfis;
P2.carregarGarantido();
P2.selecionarPerfil(a.id);
assert.strictEqual(
  P2.dadosPerfilAtivo().ids.length,
  1,
  "A preservado apos reinicio",
);
process.stdout.write(
  "PASS: Minha lista isolada por perfil e persistente entre sessoes.\n",
);
