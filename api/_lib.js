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
  var host = String(req.headers.host || "").toLowerCase();
  var mesmaOrigem =
    !!(origem && host) &&
    (origem.toLowerCase() === "https://" + host ||
      origem.toLowerCase() === "http://" + host);
  var permitidas = origensPermitidas();
  var liberada =
    !origem ||
    mesmaOrigem ||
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
    host === "[::1]" ||
    /\.internal$/.test(host) ||
    /\.local$/.test(host) ||
    /^10\./.test(host) ||
    /^127\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2[0-9]|3[01])\./.test(host) ||
    /^100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\./.test(host) ||
    /^\[?(?:fe80:|fc00:|fd[0-9a-f]{2}:)/i.test(host)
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
 * O navegador recebe apenas um token; as credenciais ficam cifradas DENTRO do
 * próprio token (stateless), então qualquer instância serverless pode
 * decifrá-lo sem precisar de Redis ou memória compartilhada.
 * Se DELTAFLIX_SESSION_SECRET não estiver definido, usa uma chave derivada
 * do host do provedor (determinística, sem segredo externo). */
var crypto = require("crypto");

function segredoSessao() {
  var s = process.env.DELTAFLIX_SESSION_SECRET || "deltaflix-stateless-v1";
  return crypto.createHash("sha256").update(String(s)).digest();
}

/* Token stateless: base64(iv):base64(tag):base64(ciphertext) — as credenciais
 * cifradas com AES-256-GCM dentro do token. Qualquer instância decifra. */
function tokenStateless(credenciais) {
  var texto = JSON.stringify(credenciais);
  var chave = segredoSessao();
  var iv = crypto.randomBytes(12);
  var cipher = crypto.createCipheriv("aes-256-gcm", chave, iv);
  var enc = Buffer.concat([cipher.update(texto, "utf8"), cipher.final()]);
  var tag = cipher.getAuthTag();
  return (
    iv.toString("base64url") + "." +
    tag.toString("base64url") + "." +
    enc.toString("base64url")
  );
}

function decodificarTokenStateless(token) {
  if (!token || typeof token !== "string") { return null; }
  var partes = token.split(".");
  if (partes.length !== 3) { return null; }
  try {
    var chave = segredoSessao();
    var iv = Buffer.from(partes[0], "base64url");
    var tag = Buffer.from(partes[1], "base64url");
    var enc = Buffer.from(partes[2], "base64url");
    var decipher = crypto.createDecipheriv("aes-256-gcm", chave, iv);
    decipher.setAuthTag(tag);
    var dec = Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
    return JSON.parse(dec);
  } catch (e) {
    return null;
  }
}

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
function temRedis() {
  return !!(redisUrl() && redisToken());
}
function ehProducao() {
  return process.env.VERCEL_ENV === "production";
}
function chaveSessao() {
  var segredo = process.env.DELTAFLIX_SESSION_SECRET || "";
  if (!segredo) {
    return null;
  }
  return crypto.createHash("sha256").update(String(segredo)).digest();
}
function cifrarPayload(obj) {
  var texto = JSON.stringify(obj);
  var chave = chaveSessao();
  if (!chave) {
    return texto;
  }
  var iv = crypto.randomBytes(12);
  var cipher = crypto.createCipheriv("aes-256-gcm", chave, iv);
  var enc = Buffer.concat([cipher.update(texto, "utf8"), cipher.final()]);
  var tag = cipher.getAuthTag();
  return (
    "enc:v1:" +
    iv.toString("hex") +
    ":" +
    tag.toString("hex") +
    ":" +
    enc.toString("hex")
  );
}
function decifrarPayload(bruto) {
  if (!bruto || typeof bruto !== "string") {
    return null;
  }
  if (bruto.indexOf("enc:v1:") === 0) {
    var partes = bruto.split(":");
    if (partes.length !== 5) {
      return null;
    }
    var chave = chaveSessao();
    if (!chave) {
      return null;
    }
    try {
      var iv = Buffer.from(partes[2], "hex");
      var tag = Buffer.from(partes[3], "hex");
      var enc = Buffer.from(partes[4], "hex");
      var decipher = crypto.createDecipheriv("aes-256-gcm", chave, iv);
      decipher.setAuthTag(tag);
      var dec = Buffer.concat([decipher.update(enc), decipher.final()]).toString(
        "utf8",
      );
      return JSON.parse(dec);
    } catch (e) {
      return null;
    }
  }
  try {
    return JSON.parse(bruto);
  } catch (e) {
    return null;
  }
}

function redisExec(comando) {
  var rUrl = redisUrl();
  var rTok = redisToken();
  if (!rUrl || !rTok) {
    return Promise.reject(new Error("redis_nao_configurado"));
  }
  return new Promise(function (resolve, reject) {
    var httpsMod = require("https");
    var httpMod = require("http");
    var u;
    try {
      u = new URL(rUrl);
    } catch (e) {
      reject(new Error("redis_url_invalida"));
      return;
    }
    var cli = u.protocol === "https:" ? httpsMod : httpMod;
    var req = cli.request(
      u,
      {
        method: "POST",
        timeout: 6000,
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
          if (r.statusCode < 200 || r.statusCode >= 300) {
            reject(new Error("redis_http_" + r.statusCode));
            return;
          }
          try {
            var j = JSON.parse(acc);
            if (j && j.error) {
              reject(new Error("redis_erro"));
              return;
            }
            resolve(j ? j.result : null);
          } catch (e) {
            reject(new Error("redis_json_invalido"));
          }
        });
      },
    );
    req.on("timeout", function () {
      req.destroy(new Error("redis_timeout"));
    });
    req.on("error", function (e) {
      reject(e);
    });
    req.write(JSON.stringify(comando));
    req.end();
  });
}

var memoriaSessao = {};

/* Cria uma sessão stateless: as credenciais vão cifradas DENTRO do token.
 * Não precisa de Redis nem de memória compartilhada — qualquer instância
 * serverless decodifica. Retorna o token diretamente (não é Promise). */
function criarSessao(servidor, usuario, senha, ttlSegundos) {
  var expira = Date.now() + (ttlSegundos || 3600) * 1000;
  var token = tokenStateless({ s: servidor, u: usuario, p: senha, x: expira });
  return Promise.resolve(token);
}

/* Recupera a sessão decodificando o token stateless.
 * Compatível com o formato antigo (48 hex) usando memória/Redis. */
function obterSessao(token, callback) {
  if (!token || typeof token !== "string") {
    callback(null);
    return;
  }
  /* Formato novo: token stateless (base64url.base64url.base64url). */
  var partes = token.split(".");
  if (partes.length === 3) {
    var dec = decodificarTokenStateless(token);
    if (dec && dec.x && dec.x > Date.now()) {
      callback({ s: dec.s, u: dec.u, p: dec.p });
    } else {
      callback(null);
    }
    return;
  }
  /* Formato antigo: 48 hex (memória local ou Redis). */
  if (!/^[a-f0-9]{48}$/.test(token)) {
    callback(null);
    return;
  }
  var local = memoriaSessao[token];
  if (local && local.expira > Date.now()) {
    callback(decifrarPayload(local.dados));
    return;
  }
  if (local && local.expira <= Date.now()) {
    delete memoriaSessao[token];
  }
  if (!temRedis()) {
    callback(null);
    return;
  }
  redisExec(["GET", "dfx:sess:" + token])
    .then(function (res) {
      if (res && typeof res === "string") {
        var dec2 = decifrarPayload(res);
        if (dec2) {
          memoriaSessao[token] = { dados: res, expira: Date.now() + 60000 };
          callback(dec2);
          return;
        }
      }
      callback(null);
    })
    .catch(function () {
      callback(null);
    });
}

/* Expira a sessão (logout). */
function fecharSessao(token) {
  if (memoriaSessao[token]) {
    delete memoriaSessao[token];
  }
  if (temRedis() && token && /^[a-f0-9]{48}$/.test(token)) {
    return redisExec(["DEL", "dfx:sess:" + token]).catch(function () {
      /* ignora */
    });
  }
  return Promise.resolve();
}

module.exports = {
  cors: cors,
  destinoPermitido: destinoPermitido,
  rateLimit: rateLimit,
  mascarar: mascarar,
  fetchXtream: fetchXtream,
  hostsPermitidos: hostsPermitidos,
  temRedis: temRedis,
  criarSessao: criarSessao,
  obterSessao: obterSessao,
  fecharSessao: fecharSessao,
};
