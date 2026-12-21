"use strict";
var assert = require("assert");
var fs = require("fs");
var vm = require("vm");
var webcrypto = require("crypto").webcrypto;
var storage = {};
var activeProfile = { id: "child" };

function loadModule() {
  var context = {
    crypto: webcrypto,
    Uint8Array: Uint8Array,
    Date: Date,
    JSON: JSON,
    Math: Math,
    Promise: Promise,
    DeltaflixPerfis: { perfilAtivo: function () { return activeProfile; } },
    tizen: { keymanager: {
      getDataAliasList: function () { return Object.keys(storage).map(function (name) { return { name: name }; }); },
      getData: function (opts) { return storage[opts.name]; },
      saveData: function (name, value, password, success) { storage[name] = value; success(); }
    } }
  };
  context.window = context;
  vm.runInNewContext(fs.readFileSync(require.resolve("../../js/parental.js"), "utf8"), context);
  vm.runInNewContext(fs.readFileSync(require.resolve("../../js/data.js"), "utf8"), context);
  return { parental: context.DeltaflixParental, data: context.DeltaflixData };
}
function call(fn) { return new Promise(function (resolve) { fn(function (ok, message) { resolve({ ok: ok, message: message }); }); }); }

(async function () {
  var modules = loadModule();
  var p = modules.parental;
  var created = await call(function (done) { p.createPin("135790", "135790", done); });
  assert.strictEqual(created.ok, true, "PIN can be provisioned with platform storage and crypto");
  assert.strictEqual(storage["deltaflix.parental.policy.v1"].indexOf("135790"), -1, "PIN is not persisted as clear text");
  assert.strictEqual(p.isBlocked({ classificacao: "18" }), false, "global adult block starts disabled");
  assert.strictEqual((await call(function (done) { p.unlock("135790", done); })).ok, true, "valid admin PIN unlocks");
  assert.strictEqual((await call(function (done) { p.setSettings(true, false, "child", true, 10, true, done); })).ok, true, "global and child policy persist");
  assert.strictEqual(p.isBlocked({ classificacao: "18" }), true, "global adult block applies");
  assert.strictEqual(p.isBlocked({ classificacao: "" }), true, "child profile conservatively blocks unknown rating");
  assert.strictEqual(p.isBlocked({ classificacao: "Livre" }), false, "permitted rating remains visible");
  assert.strictEqual(p.filter([{ classificacao: "18" }, { classificacao: "L" }]).length, 1, "catalog filter removes blocked items");
  assert.strictEqual(modules.data.porId("df-002"), null, "indirect detail lookup rejects a restricted catalog item");
  assert.strictEqual(modules.data.catalogo.some(function (item) { return item.id === "df-002"; }), false, "home/search catalog getter excludes restricted items");
  assert.strictEqual(modules.data.porGenero("Drama").some(function (item) { return item.id === "df-002"; }), false, "genre browsing excludes restricted items");
  activeProfile = { id: "adult" };
  assert.strictEqual(p.isBlocked({ classificacao: "18" }), true, "global rule takes precedence in other profiles");
  activeProfile = { id: "adult" };
  var restartedModules = loadModule();
  var restarted = restartedModules.parental;
  assert.strictEqual(restarted.load().globalBlockAdult, true, "policy survives module restart using persistent KeyManager data");
  assert.strictEqual(restarted.isBlocked({ classificacao: "18" }), true, "restored global rule still filters");
  assert.strictEqual((await call(function (done) { restarted.unlock("111111", done); })).ok, false, "wrong PIN is rejected");
  assert.strictEqual((await call(function (done) { restarted.unlock("135790", done); })).ok, true, "admin can unlock after a rejected attempt");
  assert.strictEqual((await call(function (done) { restarted.setSettings(false, false, "child", true, 10, true, done); })).ok, true, "individual restriction can be configured without global block");
  activeProfile = { id: "adult" };
  assert.strictEqual(restarted.isBlocked({ classificacao: "12" }), false, "child policy does not leak into another profile");
  assert.strictEqual(restarted.adultStatus("adult"), "Permitido", "profile list exposes the unblocked adult state");
  activeProfile = { id: "child" };
  assert.strictEqual(restarted.isBlocked({ classificacao: "12" }), true, "child age limit applies only to its profile");
  assert.strictEqual(restarted.adultStatus("child"), "Bloqueado", "profile list exposes the child adult-content block state");
  assert.strictEqual((await call(function (done) { restarted.setGlobal(false, true, done); })).ok, true, "global unknown-rating restriction can be configured independently");
  activeProfile = { id: "adult" };
  assert.strictEqual(restarted.isBlocked({ classificacao: "" }), true, "global unknown-rating block works when adult block is off");
  assert.strictEqual(restarted.isBlocked({ classificacao: "18" }), false, "adult block remains independently configurable");
  process.stdout.write("PASS: parental PIN, non-cleartext persistence, global/profile restrictions, unknown ratings, and simulated restart.\n");
})().catch(function (error) { process.stderr.write(error.stack + "\n"); process.exitCode = 1; });
