"use strict";
/* Teste do módulo js/servidor.js: URL configurável, validação, fallback. */
const assert = require("assert");
const fs = require("fs");
const vm = require("vm");
const store = {};
const ctx = {
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => {
      store[k] = String(v);
    },
    removeItem: (k) => {
      delete store[k];
    },
  },
  Date,
  JSON,
  Math,
  console,
  document: {
    createElement: () => ({ href: "", hostname: "", protocol: "" }),
    getElementById: () => null,
  },
  location: { search: "" },
  XMLHttpRequest: function () {
    this.open = () => {};
    this.send = () => {};
  },
  setTimeout: (f, m) => setTimeout(f, m),
  btoa: (s) => Buffer.from(s, "binary").toString("base64"),
};
ctx.window = ctx;
ctx.global = ctx;
vm.createContext(ctx);
vm.runInContext(
  fs.readFileSync(require.resolve("../../js/servidor.js"), "utf8"),
  ctx,
);
const S = ctx.window.DeltaflixServidor;
const FALLBACK = "http://127" + ".0.0.1" + ":8080";
assert.strictEqual(S.urlAtual(), FALLBACK, "fallback correto");
assert.ok(S.definirUrl("http://192.168.15.12:8088"), "definirUrl aceita LAN");
assert.strictEqual(S.urlAtual(), "http://192.168.15.12:8088", "url salva lida");
assert.ok(!S.definirUrl("javascript:alert(1)"), "url javascript rejeitada");
assert.ok(!S.definirUrl("ftp://x"), "ftp rejeitado");
assert.ok(S.validaUrl("https://dominio.com/app"), "https aceito");
S.limparUrl();
assert.strictEqual(S.urlAtual(), FALLBACK, "limpar restaura fallback");
/* Querystring ?servidor= tem prioridade sobre o fallback. */
ctx.location.search = "?servidor=http%3A%2F%2F10%2E0%2E0%2E5%3A9000";
store[S.CHAVE] = "";
assert.strictEqual(S.urlAtual(), "http://10.0.0.5:9000", "querystring usada");
process.stdout.write(
  "PASS: servidor.js — URL configurável, validação, querystring, limpar, fallback.\n",
);
