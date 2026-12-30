/* DELTAFLIX — Health check do backend IPTV (Vercel Function).
 * GET /api/iptv/ping — informa se o backend está ativo e se há hosts
 * configurados (sem revelar os hosts). Usado pelo frontend para decidir
 * se roteia pelo backend (hospedado) ou pelo KeyManager (TV). */
"use strict";
var lib = require("../_lib");

module.exports = function (req, res) {
  lib.cors(req, res);
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(
    JSON.stringify({
      ok: true,
      backend: "vercel",
      hosts_configurados: lib.hostsPermitidos().length > 0,
      aberto: process.env.DELTAFLIX_IPTV_ABERTO === "true",
      sessao_compartilhada: lib.temRedis(),
    }),
  );
};
