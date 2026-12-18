/* Node test for EPG selection/timezone rules; DOMParser is a deterministic XML fixture adapter. */
var fs = require("fs");
var vm = require("vm");
var path = require("path");
var assert = require("assert");
function attrs(text) {
  var result = {};
  text.replace(/([a-zA-Z-]+)="([^"]*)"/g, function (_, k, v) { result[k] = v; return _; });
  return result;
}
function XmlFixture(xml) {
  this.xml = xml;
  this.getElementsByTagName = function (name) {
    if (name === "parsererror") { return /<tv[\s>]/.test(xml) && /<\/tv>/.test(xml) ? [] : [{}]; }
    if (name === "tv") { return /<tv[\s>]/.test(xml) ? [{}] : []; }
    if (name === "programme") {
      var found = [];
      xml.replace(/<programme\s+([^>]*)>([\s\S]*?)<\/programme>/g, function (_, a, body) {
        found.push({
          getAttribute: function (k) { return attrs(a)[k] || null; },
          getElementsByTagName: function (tag) {
            var m = body.match(new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)<\\/" + tag + ">"));
            return m ? [{ textContent: m[1] }] : [];
          },
        });
        return _;
      });
      return found;
    }
    return [];
  };
}
var window = {};
var context = { window: window, DOMParser: function () { this.parseFromString = function (x) { return new XmlFixture(x); }; }, Date: Date };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.resolve(__dirname, "../../js/epg.js"), "utf8"), context);
var xml = '<tv><programme start="20261217103000 +0200" stop="20261217110000 +0200" channel="canal.1"><title>Programa atual</title></programme><programme start="20261217110000 +0200" stop="20261217113000 +0200" channel="canal.1"><title>Próximo programa</title></programme></tv>';
var now = new Date(Date.UTC(2026, 11, 17, 8, 45, 0));
var result = window.DeltaflixEPG.analisar(xml, [{ id: "stream-1", tvgId: "canal.1" }], now);
assert.strictEqual(result["stream-1"].atual.titulo, "Programa atual");
assert.strictEqual(result["stream-1"].proximo.titulo, "Próximo programa");
assert.strictEqual(result["stream-1"].atual.inicio.toISOString(), "2026-12-17T08:30:00.000Z");
assert.throws(function () { window.DeltaflixEPG.analisar("<tv><programme", [], now); }, /XMLTV inválido/);
console.log("PASS: XMLTV channel mapping, current/next schedule, UTC offset, malformed XML fixture.");
