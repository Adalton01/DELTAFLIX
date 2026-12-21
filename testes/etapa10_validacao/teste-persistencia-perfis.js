"use strict";
var assert = require("assert");
var fs = require("fs");
var vm = require("vm");
var source = fs.readFileSync(require.resolve("../../js/perfis.js"), "utf8");

function createModule(initial, failWrites) {
  var values = {};
  if (initial !== undefined) { values["deltaflix.dados.v1"] = initial; }
  var context = {
    localStorage: {
      getItem: function (key) { return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : null; },
      setItem: function (key, value) { if (failWrites) { throw new Error("quota exceeded"); } values[key] = String(value); },
      removeItem: function (key) { delete values[key]; }
    }
  };
  context.window = context;
  vm.runInNewContext(source, context);
  return { api: context.DeltaflixPerfis, values: values };
}

var corruptText = "{conteudo legado ilegivel";
var corrupt = createModule(corruptText, false);
corrupt.api.carregarGarantido();
assert.strictEqual(corrupt.values["deltaflix.dados.v1"], corruptText, "corrupt original profile data is never overwritten");
assert.strictEqual(corrupt.values["deltaflix.dados.v1.backupErro"], corruptText, "raw corrupt content is copied for recovery");
assert.strictEqual(corrupt.api.estadoPersistencia().recoveryRequired, true, "invalid data blocks writes until manual recovery");
assert.strictEqual(corrupt.api.estadoPersistencia().recoveryCopyAvailable, true, "the UI can accurately report that a recovery copy exists");
corrupt.api.criarPerfil("Temporário", "av-delta", "tema-delta");
assert.strictEqual(corrupt.values["deltaflix.dados.v1"], corruptText, "profile edits cannot overwrite the preserved original");

var full = createModule(undefined, true);
full.api.carregarGarantido();
assert.strictEqual(full.api.estadoPersistencia().writeFailed, true, "storage quota failure is exposed to the app");
full.api.criarPerfil("Em memória", "av-delta", "tema-delta");
assert.strictEqual(Object.prototype.hasOwnProperty.call(full.values, "deltaflix.dados.v1"), false, "failed writes do not pretend that data was persisted");
process.stdout.write("PASS: corrupt profile storage is preserved; quota failures are surfaced without destructive overwrite.\n");
