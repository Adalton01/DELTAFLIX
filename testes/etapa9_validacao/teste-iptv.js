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
assert.strictEqual(JSON.stringify(armazenamento).indexOf("fixture-secret"), -1);
assert.strictEqual(JSON.stringify(armazenamento).indexOf("stream.test"), -1);
var restored = criarModulo();
assert.strictEqual(restored.window.DeltaflixIPTV.restaurarCatalogo(), true);
assert.strictEqual(restored.window.DeltaflixIPTV.resultadoAtual().canais.length, 2);
assert.strictEqual(restored.window.DeltaflixIPTV.resultadoAtual().categorias.length, 2);
assert.strictEqual(restored.window.DeltaflixIPTV.resultadoAtual().canais[0].url, "");
/* O cache persistente nao guarda a programacao (EPG e sensível ao tempo e
 * e recarregada ao reconectar); o restaurado traz canais/categorias/VOD. */
assert(typeof restored.window.DeltaflixIPTV.resultadoAtual().epg === "object");
restored.window.DeltaflixIPTV.desconectar();
assert.strictEqual(restored.window.DeltaflixIPTV.autoConectar(), false);
assert(Object.prototype.hasOwnProperty.call(armazenamento, "deltaflix.iptv.catalog.meta.v1"));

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
  Object.prototype.hasOwnProperty.call(armazenamento, "deltaflix.iptv.catalog.meta.v1"),
  false,
);

var vodModule = criarModulo();
var vodIPTV = vodModule.window.DeltaflixIPTV;
var vodResult = vodIPTV.organizarXtream(
  [{ category_id: "live1", category_name: "Notícias" }],
  [{ stream_id: 7, name: "Canal fixture", category_id: "live1", container_extension: "m3u8" }],
  "https://iptv.example:8080",
  { nome: "Conta fixture", usuario: "fixture-user", senha: "fixture-secret" },
  {
    categoriasFilmes: [{ category_id: "f1", category_name: "Ação" }],
    filmes: [{ stream_id: 101, name: "Filme fixture", category_id: "f1", container_extension: "mp4", added: "1760000000", stream_icon: "https://images.example/movie.jpg", info: { plot: "Sinopse fornecida pela fonte", genre: "Action", releaseDate: "2024-08-12", rating: "7.1" } }],
    categoriasSeries: [{ category_id: "s1", category_name: "Drama" }],
    series: [{ series_id: 202, name: "Série fixture", category_id: "s1", cover: "https://images.example/series.jpg", genre: "Drama", releaseDate: "2023-01-01" }],
  },
);
assert.strictEqual(vodResult.filmes.length, 1);
assert.strictEqual(vodResult.filmes[0].genero, "Action");
assert.strictEqual(vodResult.filmes[0].ano, "2024");
assert.strictEqual(vodResult.filmes[0].nota, "7.1");
assert.strictEqual(vodResult.filmes[0].classificacao, "");
assert.strictEqual(vodResult.filmes[0].url.indexOf("fixture-secret") >= 0, true);
assert.strictEqual(vodResult.series[0].id, "202");
assert.strictEqual(vodResult.series[0].genero, "Drama");
assert.strictEqual(vodResult.series[0].episodios, undefined);
assert.strictEqual(vodIPTV.salvarCatalogoLocal(vodResult), true);
var cacheVod = JSON.stringify(armazenamento);
assert.strictEqual(cacheVod.indexOf("fixture-secret"), -1);
assert.strictEqual(cacheVod.indexOf("iptv.example:8080/movie"), -1);
var vodRestored = criarModulo();
assert.strictEqual(vodRestored.window.DeltaflixIPTV.restaurarCatalogo(), true);
assert.strictEqual(vodRestored.window.DeltaflixIPTV.resultadoAtual().filmes.length, 1);
assert.strictEqual(vodRestored.window.DeltaflixIPTV.resultadoAtual().series.length, 1);
assert.strictEqual(vodRestored.window.DeltaflixIPTV.resultadoAtual().filmes[0].url, undefined);
assert.strictEqual(vodRestored.window.DeltaflixIPTV.resultadoAtual().filmes[0].poster, "https://images.example/movie.jpg");
var perfilEmTeste = { preferencias: {} };
var perfilAtivoEmTeste = { id: "perfil-a" };
vodRestored.window.DeltaflixPerfis = {
  perfilAtivo: function () { return perfilAtivoEmTeste; },
  dadosPerfilAtivo: function () { return perfilEmTeste; },
  salvar: function () {},
};
var botaoFavVod = {
  hasAttribute: function (nome) { return nome === "data-vod-favorito"; },
  getAttribute: function () { return "101"; },
};
vodRestored.listeners.click({ target: botaoFavVod });
assert.strictEqual(JSON.stringify(perfilEmTeste.preferencias.iptvFavoritos), '["filme:101"]');
var favoritosPerfilA = perfilEmTeste.preferencias.iptvFavoritos.slice(0);
perfilEmTeste = { preferencias: {} };
perfilAtivoEmTeste = { id: "perfil-b" };
vodRestored.listeners.click({ target: botaoFavVod });
assert.strictEqual(JSON.stringify(perfilEmTeste.preferencias.iptvFavoritos), '["filme:101"]');
assert.strictEqual(JSON.stringify(favoritosPerfilA), '["filme:101"]');

var filmeEmTeste = vodRestored.window.DeltaflixIPTV.resultadoAtual().filmes[0];
filmeEmTeste.url = "https://media.example/movie.mp4";
var bloquearFilme = false;
var playerIniciado = false;
vodRestored.window.DeltaflixParental = {
  isBlocked: function (item) { return bloquearFilme && String(item && item.id) === "101"; },
  filter: function (items) { return items.filter(function (item) { return !this.isBlocked(item); }, this); },
};
vodRestored.window.DeltaflixPlayer = { iniciar: function () { playerIniciado = true; } };
var botaoDetalheVod = { hasAttribute: function (nome) { return nome === "data-vod-item"; }, getAttribute: function () { return "101"; } };
var botaoReproduzirVod = { hasAttribute: function (nome) { return nome === "data-vod-play"; }, getAttribute: function () { return "101"; } };
vodRestored.listeners.click({ target: botaoDetalheVod });
bloquearFilme = true;
vodRestored.listeners.click({ target: botaoReproduzirVod });
assert.strictEqual(playerIniciado, false, "a stale direct movie-play action cannot bypass parental restrictions");
assert(vodRestored.element("iptv-status").textContent.indexOf("oculto pelas proteções") >= 0);
vodRestored.listeners.click({ target: botaoDetalheVod });
assert.strictEqual(playerIniciado, false, "a direct detail action for a blocked IPTV title does not open it");
assert.strictEqual(JSON.stringify(perfilEmTeste.preferencias.iptvFavoritos), '["filme:101"]', "a blocked IPTV title cannot be favorited through a stale action");
console.log(
  "PASS: KeyManager; IPTV cache; confirmed removal; simulated network failure; Xtream live/VOD/series mapping; metadata and credential-free offline catalog restore.",
);
