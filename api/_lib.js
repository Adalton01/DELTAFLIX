/* DELTAFLIX — biblioteca comum do backend (Vercel Functions).
 * Node.js (runtime da Vercel). Não é executada na TV (lá o frontend usa
 * KeyManager + XHR direto). Proteções: validação de origem, allowlist de
 * hosts (anti-SSRF), rate limiting best-effort e mascaramento de credenciais.
 */
"use strict";

/* Hosts permitidos como destino Xtream. Vazio = nenhum permitido até o
 * proprietário configurar DELTAFLIX_IPTV_HOSTS. Nunca age como proxy aberto. */
function hostsPermitidos() {
  var raw = process.env.DELTAFLIX_IPTV_HOSTS || "";
  var lista = raw
    .split(",")
    .map(function (h) {
      return h.trim().toLowerCase();
    })
    .filter(Boolean);
  return lista;
}

/* Origens permitidas (CORS). Default: o próprio deploy. */
function origensPermitidas() {
  var raw = process.env.DELTAFLIX_ORIGENS || "";
  var lista = raw
    .split(",")
    .map(function (o) {
      return o.trim();
    })
    .filter(Boolean);
  if (!lista.length) {
    /* Sem configuração, libera apenas o mesmo-origem (Vercel injeta host). */
    return [];
  }
  return lista;
}

function cors(req, res) {
  var origem = req.headers.origin || "";
  var permitidas = origensPermitidas();
  var liberada =
    !origem ||
    permitidas.some(function (o) {
      return o === "*" || o.toLowerCase() === origem.toLowerCase();
    });
  if (liberada && origem) {
    res.setHeader("Access-Control-Allow-Origin", origem);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Dfx-Token");
  }
}

/* Anti-SSRF: só permite http(s) e host na allowlist (ou qualquer host se a
 * allowlist estiver vazia E DELTAFLIX_IPTV_ABERTO=true explicitamente). */
function destinoPermitido(urlStr) {
  var u;
  try {
    u = new URL(urlStr);
  } catch (e) {
    return false;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    return false;
  }
  /* Bloqueia endpoints locais/privados (SSRF). */
  var host = u.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    /\.internal$/.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2[0-9]|3[01])\./.test(host)
  ) {
    return false;
  }
  var permitidos = hostsPermitidos();
  if (permitidos.length) {
    return permitidos.indexOf(host) !== -1;
  }
  /* Sem allowlist: só aceita se o operador abrir explicitamente. */
  if (process.env.DELTAFLIX_IPTV_ABERTO === "true") {
    return true;
  }
  return false;
}

/* Rate limiting best-effort por IP (memória da instância). */
var janela = {};
function rateLimit(req, res, maxPorMin) {
  var ip =
    req.headers["x-forwarded-for"] ||
    req.socket.remoteAddress ||
    "desconhecido";
  ip = String(ip).split(",")[0].trim();
  var agora = Date.now();
  var chave = ip;
  if (!janela[chave]) {
    janela[chave] = [];
  }
  janela[chave] = janela[chave].filter(function (t) {
    return agora - t < 60000;
  });
  if (janela[chave].length >= (maxPorMin || 30)) {
    res.statusCode = 429;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ erro: "rate_limit" }));
    return false;
  }
  janela[chave].push(agora);
  return true;
}

/* Mascara credenciais em qualquer texto que possa ser logado/erro. */
function mascarar(texto, usuario, senha) {
  var s = String(texto || "");
  if (usuario) {
    s = s.split(encodeURIComponent(usuario)).join("***");
    s = s.split(usuario).join("***");
  }
  if (senha) {
    s = s.split(encodeURIComponent(senha)).join("***");
    s = s.split(senha).join("***");
  }
  return s;
}

/* Requisição GET ao provedor Xtream com timeout e sem vazar credenciais. */
function fetchXtream(url, usuario, senha, timeoutMs) {
  var https = require("https");
  var http = require("http");
  return new Promise(function (resolve, reject) {
    var alvo;
    try {
      alvo = new URL(url);
    } catch (e) {
      reject(new Error("url_invalida"));
      return;
    }
    var cliente = alvo.protocol === "https:" ? https : http;
    var dados = "";
    var req = cliente.request(
      alvo,
      { method: "GET", timeout: timeoutMs || 20000 },
      function (r) {
        r.on("data", function (c) {
          dados += c;
          if (dados.length > 32000000) {
            r.destroy();
          }
        });
        r.on("end", function () {
          resolve({ status: r.statusCode, corpo: dados });
        });
      },
    );
    req.on("timeout", function () {
      req.destroy(new Error("timeout"));
    });
    req.on("error", function (e) {
      reject(e);
    });
    req.end();
  });
}

/* ---------- Sessão de credenciais no servidor ----------
 * O navegador recebe apenas um token aleatório; as credenciais ficam só no
 * servidor. Compatível com múltiplas instâncias serverless via Redis
 * (Upstash/Vercel KV). Sem Redis configurado, usa memória local (best-effort
 * por instância) — funciona para 1 instância, mas não garante entre replicas. */
var crypto = require("crypto");

function redisUrl() {
  return (
    process.env.DELTAFLIX_REDIS_URL || process.env.UPSTASH_REDIS_REST_URL || ""
  );
}
function redisToken() {
  return (
    process.env.DELTAFLIX_REDIS_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    ""
  );
}

/* Armazena credenciais por token. Retorna o token. */
function criarSessao(servidor, usuario, senha, ttlSegundos) {
  var token = crypto.randomBytes(24).toString("hex");
  var ttl = ttlSegundos || 3600;
  var payload = JSON.stringify({ s: servidor, u: usuario, p: senha });
  var rUrl = redisUrl();
  var rTok = redisToken();
  if (rUrl && rTok) {
    /* Upstash Redis REST: SET chave valor EX ttl (pipeline simples). */
    var httpsMod = require("https");
    try {
      var u = new URL(rUrl);
      var body = JSON.stringify([
        "SET",
        "dfx:sess:" + token,
        payload,
        "EX",
        String(ttl),
      ]);
      var req = httpsMod.request(
        u,
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + rTok,
            "Content-Type": "application/json",
          },
        },
        function () {
          /* fire-and-forget */
        },
      );
      req.on("error", function () {
        /* fallback silencioso */
      });
      req.write(body);
      req.end();
    } catch (e) {
      /* ignora, usa memoria */
    }
  }
  /* Cópia em memória para a instância atual (sempre disponível). */
  memoriaSessao[token] = { dados: payload, expira: Date.now() + ttl * 1000 };
  return token;
}

var memoriaSessao = {};

/* Recupera a sessão (memória local primeiro; depois Redis se configurado). */
function obterSessao(token, callback) {
  if (!token || typeof token !== "string" || !/^[a-f0-9]{48}$/.test(token)) {
    callback(null);
    return;
  }
  var local = memoriaSessao[token];
  if (local && local.expira > Date.now()) {
    callback(JSON.parse(local.dados));
    return;
  }
  var rUrl = redisUrl();
  var rTok = redisToken();
  if (!rUrl || !rTok) {
    callback(null);
    return;
  }
  var httpsMod = require("https");
  try {
    var u = new URL(rUrl);
    var req = httpsMod.request(
      u,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + rTok,
          "Content-Type": "application/json",
        },
      },
      function (r) {
        var acc = "";
        r.on("data", function (c) {
          acc += c;
        });
        r.on("end", function () {
          try {
            var j = JSON.parse(acc);
            if (j && j.result && typeof j.result === "string") {
              memoriaSessao[token] = {
                dados: j.result,
                expira: Date.now() + 60000,
              };
              callback(JSON.parse(j.result));
            } else {
              callback(null);
            }
          } catch (e) {
            callback(null);
          }
        });
      },
    );
    req.on("error", function () {
      callback(null);
    });
    req.write(JSON.stringify(["GET", "dfx:sess:" + token]));
    req.end();
  } catch (e) {
    callback(null);
  }
}

/* Expira a sessão (logout). */
function fecharSessao(token) {
  if (memoriaSessao[token]) {
    delete memoriaSessao[token];
  }
  var rUrl = redisUrl();
  var rTok = redisToken();
  if (rUrl && rTok && token) {
    var httpsMod = require("https");
    try {
      var u = new URL(rUrl);
      var req = httpsMod.request(
        u,
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + rTok,
            "Content-Type": "application/json",
          },
        },
        function () {
          /* ignora */
        },
      );
      req.on("error", function () {
        /* ignora */
      });
      req.write(JSON.stringify(["DEL", "dfx:sess:" + token]));
      req.end();
    } catch (e) {
      /* ignora */
    }
  }
}

module.exports = {
  cors: cors,
  destinoPermitido: destinoPermitido,
  rateLimit: rateLimit,
  mascarar: mascarar,
  fetchXtream: fetchXtream,
  hostsPermitidos: hostsPermitidos,
  criarSessao: criarSessao,
  obterSessao: obterSessao,
  fecharSessao: fecharSessao,
};
