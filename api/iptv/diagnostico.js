/* DELTAFLIX — Diagnóstico remoto seguro (Vercel Function).
 * POST { senha } — executa auth + get_live_categories + get_live_streams
 * no provedor configurado e retorna APENAS os códigos HTTP e quantidades.
 * A senha é usada em memória e descartada; nunca é logada nem persistida.
 * Este endpoint é temporário para diagnóstico; pode ser removido depois. */
"use strict";
var lib = require("../_lib");
var http = require("http");

module.exports = async function (req, res) {
  lib.cors(req, res);
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.end();
    return;
  }
  if (!lib.rateLimit(req, res, 5)) {
    return;
  }

  var corpo = "";
  req.on("data", function (c) {
    corpo += c;
  });
  await new Promise(function (done) {
    req.on("end", done);
  });
  var dados;
  try {
    dados = JSON.parse(corpo);
  } catch (e) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ erro: "json_invalido" }));
    return;
  }
  var senha = dados.senha;
  var servidor = dados.servidor || "http://assista.xyz";
  var usuario = dados.usuario || "5511998079879";
  if (!senha) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ erro: "senha_ausente" }));
    return;
  }

  var base = servidor.replace(/\/+$/g, "");
  var resultados = {};

  /* 1) Auth */
  try {
    var urlAuth =
      base +
      "/player_api.php?username=" +
      encodeURIComponent(usuario) +
      "&password=" +
      encodeURIComponent(senha);
    var rAuth = await lib.fetchXtream(urlAuth, usuario, senha, 25000);
    var jAuth;
    try {
      jAuth = JSON.parse(rAuth.corpo);
    } catch (e) {
      jAuth = null;
    }
    var authOk =
      jAuth && jAuth.user_info && String(jAuth.user_info.auth) === "1";
    resultados.auth = {
      status: rAuth.status,
      auth: authOk,
      expira: jAuth && jAuth.user_info ? jAuth.user_info.exp_date : null,
    };
  } catch (e) {
    resultados.auth = {
      status: 0,
      erro: lib.mascarar(e.message, usuario, senha),
    };
  }

  /* Se auth falhou, para aqui. */
  if (!resultados.auth.auth) {
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ resultados: resultados, concluido: true }));
    return;
  }

  /* Cria sessão no Redis/memória. */
  var token = lib.criarSessao(servidor, usuario, senha, 3600);
  resultados.sessao_criada = !!token;

  /* 2) get_live_categories */
  try {
    var urlCat =
      base +
      "/player_api.php?username=" +
      encodeURIComponent(usuario) +
      "&password=" +
      encodeURIComponent(senha) +
      "&action=get_live_categories";
    var rCat = await lib.fetchXtream(urlCat, usuario, senha, 25000);
    var parsed = [];
    try {
      parsed = JSON.parse(rCat.corpo);
    } catch (e) {
      parsed = [];
    }
    if (!Array.isArray(parsed))
      parsed = parsed.result || parsed.categories || [];
    resultados.categorias = { status: rCat.status, quantidade: parsed.length };
  } catch (e) {
    resultados.categorias = { status: 0, erro: "falha" };
  }

  /* 3) get_live_streams */
  try {
    var urlStr =
      base +
      "/player_api.php?username=" +
      encodeURIComponent(usuario) +
      "&password=" +
      encodeURIComponent(senha) +
      "&action=get_live_streams";
    var rStr = await lib.fetchXtream(urlStr, usuario, senha, 30000);
    var parsed2 = [];
    try {
      parsed2 = JSON.parse(rStr.corpo);
    } catch (e) {
      parsed2 = [];
    }
    if (!Array.isArray(parsed2))
      parsed2 = parsed2.result || parsed2.streams || [];
    resultados.canais = { status: rStr.status, quantidade: parsed2.length };
  } catch (e) {
    resultados.canais = { status: 0, erro: "falha" };
  }

  /* 4) Teste de sessão Redis: criar e recuperar. */
  var sessaoOk = false;
  if (token) {
    await new Promise(function (done) {
      lib.obterSessao(token, function (s) {
        sessaoOk = !!(s && s.u === usuario);
        done();
      });
    });
  }
  resultados.redis = { sessao_ok: sessaoOk };

  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ resultados: resultados, concluido: true }));
};
