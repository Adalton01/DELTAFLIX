/* DELTAFLIX — Proxy de imagens (Vercel Function).
 * GET /api/image?url=http://assista.xyz/images/poster.jpg
 * O backend faz o fetch server-side (sem CORS/Mixed Content) e retorna
 * os bytes da imagem para o navegador. Restrito ao host do provedor
 * (mesma allowlist de DELTAFLIX_IPTV_HOSTS). */
"use strict";
var lib = require("../_lib");

module.exports = async function (req, res) {
  lib.cors(req, res);
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== "GET") {
    res.statusCode = 405;
    res.end();
    return;
  }

  var urlParam = req.url.split("?")[1] || "";
  var params = new URLSearchParams(urlParam);
  var imageUrl = params.get("url") || "";

  if (!imageUrl) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ erro: "url_ausente" }));
    return;
  }

  /* Anti-SSRF: valida o destino. */
  if (!lib.destinoPermitido(imageUrl)) {
    res.statusCode = 403;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ erro: "host_nao_permitido" }));
    return;
  }

  /* Limita o tamanho (imagens de poster raramente excedem 2MB). */
  var http = require("http");
  var https = require("https");
  var alvo;
  try {
    alvo = new URL(imageUrl);
  } catch (e) {
    res.statusCode = 400;
    res.end(JSON.stringify({ erro: "url_invalida" }));
    return;
  }
  var cli = alvo.protocol === "https:" ? https : http;
  var chunks = [];
  var totalSize = 0;
  var req2 = cli.request(alvo, { method: "GET", timeout: 15000 }, function (r) {
    if (r.statusCode < 200 || r.statusCode >= 300) {
      res.statusCode = 502;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ erro: "upstream_" + r.statusCode }));
      r.destroy();
      return;
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", r.headers["content-type"] || "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=604800");
    r.on("data", function (c) {
      totalSize += c.length;
      if (totalSize > 4000000) {
        /* 4MB max */
        r.destroy();
        res.end();
        return;
      }
      chunks.push(c);
    });
    r.on("end", function () {
      res.end(Buffer.concat(chunks));
    });
  });
  req2.on("timeout", function () {
    req2.destroy();
    if (!res.headersSent) {
      res.statusCode = 504;
      res.end();
    }
  });
  req2.on("error", function () {
    if (!res.headersSent) {
      res.statusCode = 502;
      res.end();
    }
  });
  req2.end();
};
