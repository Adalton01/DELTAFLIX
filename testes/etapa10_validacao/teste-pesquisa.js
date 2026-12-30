"use strict";
/* Testes unitários da pesquisa global e filtros (Etapa 10).
 * Executa em Node (vm) sobre js/data.js + js/pesquisa.js, sem depender de servidor. */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "../..");

function carregarPesquisa(extras) {
  const ctx = {
    Math,
    Date,
    JSON,
    Array,
    Object,
    String,
    Number,
    RegExp,
    isFinite,
    parseInt,
    console,
  };
  ctx.window = ctx;
  ctx.global = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, "js/data.js"), "utf8"), ctx);
  if (extras && typeof extras === "function") {
    extras(ctx);
  }
  vm.runInContext(fs.readFileSync(path.join(root, "js/pesquisa.js"), "utf8"), ctx);
  return ctx;
}

const ctx = carregarPesquisa();
const P = ctx.DeltaflixPesquisa;
const titulos = (termo) => Array.from(P.pesquisar(termo).map((x) => x.titulo || x.nome));

// 1. Consultas normais, acentos, caixa e múltiplas palavras
assert.ok(titulos("ultima").includes("A Última Fronteira"));
assert.ok(titulos("ÚLTIMA").includes("A Última Fronteira"));
assert.ok(titulos("fronteira").includes("A Última Fronteira"));
assert.ok(titulos("ultima fronteira").includes("A Última Fronteira"));
assert.ok(titulos("a última").includes("A Última Fronteira"));
assert.deepStrictEqual(titulos("xyzzyabc"), []);

// 2. Consultas curtas / campo "O U" / letras isoladas não geram resultados indevidos
assert.deepStrictEqual(titulos("O"), []);
assert.deepStrictEqual(titulos("U"), []);
assert.deepStrictEqual(titulos("OU"), []);
assert.deepStrictEqual(titulos("O U"), ["O Último Sinal"]);
assert.deepStrictEqual(titulos("O   U"), ["O Último Sinal"]);
assert.deepStrictEqual(titulos("U O"), []);
assert.deepStrictEqual(titulos("A B"), []);
assert.deepStrictEqual(titulos("X Y"), []);
assert.deepStrictEqual(titulos("e ultima"), []);

// 3. Não varre sinopses/descrições gerando falsos positivos
assert.deepStrictEqual(titulos("mapa"), []);
assert.deepStrictEqual(titulos("cidade"), ["Cidade Suspensa"]);

// 4. Integração IPTV: sem duplicação quando filmesIptv/seriesIptv existem e respeito ao parental
const ctxIptv = carregarPesquisa((c) => {
  const filmesRaw = [
    { id: "901", tipo: "filme", nome: "O Universo Paralelo", categoria: "Ficção", genero: "Ficção", classificacao: "12", poster: "https://ex.invalid/1.jpg" },
    { id: "902", tipo: "filme", nome: "Filme Proibido 18", categoria: "Drama", genero: "Drama", classificacao: "18", poster: "https://ex.invalid/2.jpg" },
  ];
  const filmesConvertidos = [
    { id: "iptv-filme-901", iptvId: "901", titulo: "O Universo Paralelo", categoria: "Ficção", generos: ["Ficção"], classificacao: "12", capa: "poster-1", imagem: "https://ex.invalid/1.jpg", tipo: "filme" },
  ];
  c.DeltaflixData.filmesIptv = () => filmesConvertidos;
  c.DeltaflixData.seriesIptv = () => [];
  c.DeltaflixParental = {
    isBlocked: (it) => String(it.classificacao) === "18",
    filter: (arr) => arr.filter((it) => String(it.classificacao) !== "18"),
  };
  c.DeltaflixIPTV = {
    catalogoAtual: () => ({
      canais: [{ id: "ch-1", nome: "Canal Noticias", category: "Noticias", classificacao: "L" }],
      filmes: filmesRaw,
      series: [],
    }),
  };
});

const resUni = Array.from(ctxIptv.DeltaflixPesquisa.pesquisar("O U").map((x) => x.titulo || x.nome));
assert.strictEqual(resUni.filter((t) => t === "O Universo Paralelo").length, 1, "IPTV VOD não pode duplicar");
assert.ok(resUni.includes("O Último Sinal"));
assert.ok(!resUni.includes("Filme Proibido 18"), "Parental deve filtrar");
assert.deepStrictEqual(Array.from(ctxIptv.DeltaflixPesquisa.pesquisar("Filme Proibido").map((x) => x.titulo || x.nome)), []);
assert.deepStrictEqual(Array.from(ctxIptv.DeltaflixPesquisa.pesquisar("Canal Noticias").map((x) => x.titulo || x.nome)), ["Canal Noticias"]);

process.stdout.write("PASS: global search normalization, short/O U queries, no synopsis noise, IPTV dedup and parental filter.\n");
