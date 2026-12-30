/* DELTAFLIX — Backend: proxy de reprodução (Vercel Function).
 * POST { servidor, usuario, senha, caminho }
 * O cliente envia o CAMINHO do stream (ex.: /movie/user/pass/123.mp4 ou
 * /live/user/pass/45.ts), sem credencial no navegador. O backend monta a URL
 * completa com a credencial e faz o streaming dos bytes para o cliente,
 * então a URL com credencial NUNCA chega ao navegador nem aos logs.
 *
 * Limitação honesta: Vercel Functions têm limite de tempo/tamanho de resposta
 * e não são ideais para streaming contínuo de vídeo de alta bitrate. Para
 * produção de streaming recomenda-se um servidor dedicado; aqui o proxy
 * resolve o caso de uso (catálogo + reprodução pontual) sem expor credencial.
 */
"use strict";
var lib = require("./_lib");

function lerCorpo(req) {
  return new Promise(function (resolve, reject) {
    var dados = "";
    req.on("data", function (c) {
      dados += c;
      if (dados.length > 32768) {
        req.destroy();
        reject(new Error("corpo_grande"));
      }
    });
    req.on("end", function () {
      try {
        resolve(dados ? JSON.parse(dados) : {});
      } catch (e) {
        reject(new Error("json_invalido"));
      }
    });
    req.on("error", reject);
  });
}

module.exports = async function (req, res) {
  lib.cors(req, res);
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ erro: "metodo" }));
    return;
  }
  if (!lib.rateLimit(req, res, 60)) {
    return;
  }
  var corpo;
  try {
    corpo = await lerCorpo(req);
  } catch (e) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ erro: "corpo_invalido" }));
    return;
  }
  /* Aceita token de sessão (recomendado) OU credenciais diretas (legado).
   * Com token, as credenciais são resolvidas no servidor — o navegador
   * nunca precisa enviar usuario/senha de novo. */
  var token = corpo.token || req.headers["x-dfx-token"] || "";
  var servidor = corpo.servidor;
  var usuario = corpo.usuario;
  var senha = corpo.senha;
  var caminho = corpo.caminho;
  if (token) {
    var sess = null;
    await new Promise(function (done) {
      lib.obterSessao(token, function (s) {
        sess = s;
        done();
      });
    });
    if (!sess) {
      res.statusCode = 401;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ erro: "sessao_invalida" }));
      return;
    }
    servidor = sess.s;
    usuario = sess.u;
    senha = sess.p;
  }
  if (!servidor || !caminho) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ erro: "campos_faltando" }));
    return;
  }
  var caminhoLimpo = String(caminho).replace(/^\/+/, "");
  if (
    !/^(?:live|movie|series)\/[A-Za-z0-9._%\-\/]+$/.test(caminhoLimpo) ||
    caminhoLimpo.indexOf("..") !== -1 ||
    caminhoLimpo.indexOf("//") !== -1
  ) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ erro: "caminho_invalido" }));
    return;
  }
  var base = String(servidor).replace(/\/+$/g, "");
  var alvo = base + "/" + caminhoLimpo;
  if (!lib.destinoPermitido(alvo)) {
    res.statusCode = 403;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ erro: "host_nao_permitido" }));
    return;
  }
  var urlFinal = alvo;
  if (usuario && senha) {
    urlFinal =
      base +
      "/" +
      caminhoLimpo.replace(
        /^(movie|live|series)\//,
        "$1/" +
          encodeURIComponent(usuario) +
          "/" +
          encodeURIComponent(senha) +
          "/",
      );
  }
  try {
    var https = require("https");
    var http = require("http");
    var alvoUrl = new URL(urlFinal);
    var cliente = alvoUrl.protocol === "https:" ? https : http;
    var upstream = cliente.request(
      alvoUrl,
      { method: "GET", timeout: 30000 },
      function (r) {
        res.statusCode = r.statusCode || 200;
        var ct = r.headers["content-type"];
        if (ct) {
          res.setHeader("Content-Type", ct);
        }
        if (r.headers["content-length"]) {
          res.setHeader("Content-Length", r.headers["content-length"]);
        }
        r.pipe(res);
      },
    );
    upstream.on("timeout", function () {
      upstream.destroy();
      if (!res.headersSent) {
        res.statusCode = 504;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ erro: "timeout" }));
      }
    });
    upstream.on("error", function (e) {
      if (!res.headersSent) {
        res.statusCode = 502;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ erro: "falha_upstream" }));
      }
    });
    req.on("close", function () {
      try {
        upstream.destroy();
      } catch (e) {
        /* ignora */
      }
    });
    upstream.end();
  } catch (e) {
    if (!res.headersSent) {
      res.statusCode = 502;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ erro: "falha_proxy" }));
    }
  }
};
