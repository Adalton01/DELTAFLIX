/* Offline behavior checks for js/iptv.js; no provider or real credentials used. */
var fs = require("fs");
var vm = require("vm");
var path = require("path");
var assert = require("assert");
var root = path.resolve(__dirname, "../..");
var vault = {};
var armazenamento = {};

function criarModulo() {
  var elementos = {};
  function obter(id) {
    if (!elementos[id]) {
      elementos[id] = {
        id: id,
        value: "",
        textContent: "",
        className: "",
        hidden: false,
        disabled: false,
        atributos: {},
        focus: function () {},
        hasAttribute: function (nome) {
          return Object.prototype.hasOwnProperty.call(this.atributos, nome);
        },
        setAttribute: function (nome, valor) {
          this.atributos[nome] = valor;
        },
        getAttribute: function (nome) {
          return this.atributos[nome] || null;
        },
        appendChild: function (filho) {
          this.filhos = this.filhos || [];
          this.filhos.push(filho);
        },
        scrollIntoView: function () {},
      };
    }
    return elementos[id];
  }

  var modos = [obter("modo-xtream"), obter("modo-m3u")];
  modos[0].setAttribute("data-iptv-modo", "xtream");
  modos[1].setAttribute("data-iptv-modo", "m3u");
  var ouvintes = {};
  var documento = {
    getElementById: obter,
    createElement: function (tag) {
      if (tag !== "a") {
        return obter("elemento-criado");
      }
      var link = {};
      Object.defineProperty(link, "href", {
        set: function (valor) {
          try {
            var url = new URL(valor, "file:///app/index.html");
            link.protocol = url.protocol;
            link.hostname = url.hostname;
            link.search = url.search;
            link.hash = url.hash;
            link.pathname = url.pathname;
          } catch (e) {
            link.protocol = "";
            link.hostname = "";
          }
        },
      });
      return link;
    },
    querySelectorAll: function (seletor) {
      return seletor === "[data-iptv-modo]" ? modos : [];
    },
    addEventListener: function (nome, callback) {
      ouvintes[nome] = callback;
    },
  };
  var keymanager = {
    getDataAliasList: function () {
      return Object.keys(vault).map(function (nome) {
        return { name: nome };
      });
    },
    getData: function (alias) {
      if (!vault[alias.name]) {
        throw new Error("not found");
      }
      return vault[alias.name];
    },
    saveData: function (nome, dados, senha, sucesso) {
      vault[nome] = dados;
      sucesso();
    },
    removeData: function (alias) {
      delete vault[alias.name];
    },
  };
  var janela = {
    document: documento,
    tizen: { keymanager: keymanager },
    localStorage: {
      getItem: function (chave) {
        return Object.prototype.hasOwnProperty.call(armazenamento, chave)
          ? armazenamento[chave]
          : null;
      },
      setItem: function (chave, valor) { armazenamento[chave] = String(valor); },
      removeItem: function (chave) { delete armazenamento[chave]; },
    },
    btoa: function (valor) {
      return Buffer.from(valor, "binary").toString("base64");
    },
    unescape: unescape,
    XMLHttpRequest: function () {
      this.open = function () {};
      this.setRequestHeader = function () {};
      this.send = function () {
        this.status = 0;
        this.readyState = 4;
        this.onreadystatechange();
      };
    },
  };
  janela.window = janela;
  vm.createContext(janela);
  vm.runInContext(
    fs.readFileSync(path.join(root, "js/iptv.js"), "utf8"),
    janela,
  );
  return { window: janela, element: obter, listeners: ouvintes };
}

var first = criarModulo();
var IPTV = first.window.DeltaflixIPTV;
IPTV.abrir();
first.element("iptv-nome").value = "Conta de teste";
first.element("iptv-servidor").value = "https://iptv.example:8080";
first.element("iptv-user-xtream").value = "usuario-teste";
first.element("iptv-pass-xtream").value = "senha-teste";
IPTV.salvar();
assert.strictEqual(Object.keys(vault).length, 1);
assert.strictEqual(JSON.stringify(armazenamento).indexOf("senha-teste"), -1);

var second = criarModulo();
second.window.DeltaflixIPTV.abrir();
assert.strictEqual(second.element("iptv-pass-xtream").value, "senha-teste");
assert.strictEqual(second.window.DeltaflixIPTV.autoConectar(), true);
assert.strictEqual(
  second.window.DeltaflixIPTV.validarUrl("http://servidor.local:8080", true),
  true,
);
assert.strictEqual(
  second.window.DeltaflixIPTV.validarUrl("javascript:alert(1)", false),
  false,
);
second.listeners.click({ target: second.element("modo-m3u") });
assert.strictEqual(second.window.DeltaflixIPTV.modoAtual(), "m3u");
assert.strictEqual(second.element("iptv-form-m3u").hidden, false);
assert.strictEqual(second.element("iptv-form-xtream").hidden, true);
second.listeners.click({ target: second.element("modo-xtream") });
second.element("iptv-pass-xtream").type = "password";
second.element("botao-senha").setAttribute(
  "data-password-target",
  "iptv-pass-xtream",
);
second.listeners.click({ target: second.element("botao-senha") });
assert.strictEqual(second.element("iptv-pass-xtream").type, "text");
second.listeners.click({ target: second.element("modo-xtream") });

var lista = second.window.DeltaflixIPTV.importarM3U(
  '#EXTM3U\n#EXTINF:-1 tvg-id="canal.1" tvg-logo="https://img.test/a.png" group-title="Notícias",Canal A\nhttps://stream.test/a.m3u8?username=fixture&password=fixture-secret\n#EXTINF:-1 group-title="Esportes",Canal B\nhttp://stream.test/b.ts',
  "Lista de teste",
);
assert.strictEqual(lista.canais.length, 2);
assert.strictEqual(lista.categorias.length, 2);
assert.strictEqual(lista.canais[0].logo, "https://img.test/a.png");
var agoraTeste = new Date();
lista.epg = {
  "m3u-1": {
    atual: { titulo: "Programa Fixture", inicio: new Date(agoraTeste.getTime() - 60000), fim: new Date(agoraTeste.getTime() + 60000) },
    proximo: { titulo: "Próximo Fixture", inicio: new Date(agoraTeste.getTime() + 120000), fim: new Date(agoraTeste.getTime() + 180000) },
  },
};
assert.strictEqual(second.window.DeltaflixIPTV.salvarCatalogoLocal(lista), true);
assert.strictEqual(armazenamento["deltaflix.iptv.catalog.v1"].indexOf("fixture-secret"), -1);
assert.strictEqual(armazenamento["deltaflix.iptv.catalog.v1"].indexOf("stream.test"), -1);
var restored = criarModulo();
assert.strictEqual(restored.window.DeltaflixIPTV.restaurarCatalogo(), true);
assert.strictEqual(restored.window.DeltaflixIPTV.resultadoAtual().canais.length, 2);
assert.strictEqual(restored.window.DeltaflixIPTV.resultadoAtual().categorias.length, 2);
assert.strictEqual(restored.window.DeltaflixIPTV.resultadoAtual().canais[0].url, "");
assert.strictEqual(restored.window.DeltaflixIPTV.resultadoAtual().epg["m3u-1"].atual.titulo, "Programa Fixture");
restored.window.DeltaflixIPTV.desconectar();
assert.strictEqual(restored.window.DeltaflixIPTV.autoConectar(), false);
assert(Object.prototype.hasOwnProperty.call(armazenamento, "deltaflix.iptv.catalog.v1"));

second.element("iptv-nome").value = "";
second.window.DeltaflixIPTV.conectar();
assert(
  second.element("iptv-status").textContent.toLowerCase().indexOf("nome") !== -1,
);
second.element("iptv-nome").value = "Conta de teste";
second.element("iptv-servidor").value = "javascript:alert(1)";
second.element("iptv-user-xtream").value = "usuario-teste";
second.element("iptv-pass-xtream").value = "senha-teste";
second.window.DeltaflixIPTV.conectar();
assert(
  second.element("iptv-status").textContent.toLowerCase().indexOf("servidor") !== -1,
);

second.element("iptv-servidor").value = "https://iptv.example:8080";
second.window.DeltaflixIPTV.conectar();
assert(
  second.element("iptv-status").textContent.toLowerCase().indexOf("não foi possível alcançar") !== -1,
);
second.window.DeltaflixIPTV.excluir();
assert.strictEqual(Object.keys(vault).length, 0);
second.window.DeltaflixIPTV.removerListaConfirmada();
assert.strictEqual(
  Object.prototype.hasOwnProperty.call(armazenamento, "deltaflix.iptv.catalog.v1"),
  false,
);
console.log(
  "PASS: KeyManager save/reload; safe catalog cache and restore; disconnect preservation; confirmed removal; validation and simulated network failure.",
);
