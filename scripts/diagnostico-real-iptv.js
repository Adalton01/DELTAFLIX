"use strict";
/* DELTAFLIX — Diagnóstico Real Automatizado IPTV & Redis
 * Servidor: http://assista.xyz
 * Usuário: 5511998079879
 */
var lib = require("../api/_lib");
var http = require("http");
var https = require("https");

var servidor = "http://assista.xyz";
var usuario = "5511998079879";
/* Senha: prioriza env var IPTV_PASSWORD (definida pelo wrapper PS com
 * Read-Host -AsSecureString, nunca em argumento de linha de comando).
 * Fallback: lê a primeira linha do stdin (pipe). */
var senha = process.env.IPTV_PASSWORD || "";

if (!senha) {
  /* Tenta ler do stdin (não-interativo em testes automatizados). */
  try {
    senha = require("fs").readFileSync("/dev/stdin", "utf8").trim();
  } catch (e) {
    /* No Windows não existe /dev/stdin; tenta stdin síncrono. */
    try {
      var buf = Buffer.alloc(1024);
      var fd = process.stdin.fd;
      var n = require("fs").readSync(fd, buf, 0, 1024);
      if (n > 0) senha = buf.slice(0, n).toString("utf8").replace(/\r?\n$/, "");
    } catch (e2) { /* ignora */ }
  }
}

if (!senha) {
  console.log("ERRO: Senha não informada. Execute via scripts/diagnostico-com-senha.ps1.");
  process.exit(1);
}

function chamarUrl(url) {
  return new Promise(function (resolve) {
    var inicio = Date.now();
    var alvo;
    try {
      alvo = new URL(url);
    } catch (e) {
      resolve({ status: 0, tempo: 0, erro: "url_invalida", corpo: "" });
      return;
    }
    var cli = alvo.protocol === "https:" ? https : http;
    var req = cli.request(alvo, { method: "GET", timeout: 30000 }, function (r) {
      var acc = "";
      r.on("data", function (c) { acc += c; });
      r.on("end", function () {
        resolve({
          status: r.statusCode,
          tempo: Date.now() - inicio,
          contentType: r.headers["content-type"] || "",
          tamanho: acc.length,
          corpo: acc
        });
      });
    });
    req.on("timeout", function () {
      req.destroy(new Error("timeout"));
    });
    req.on("error", function (e) {
      resolve({ status: 0, tempo: Date.now() - inicio, erro: e.message, corpo: "" });
    });
    req.end();
  });
}

async function executarDiagnostico() {
  console.log("==================================================");
  console.log("DELTAFLIX — DIAGNÓSTICO REAL IPTV & REDIS");
  console.log("Servidor:", servidor);
  console.log("Usuário:", usuario);
  console.log("==================================================");

  var base = servidor.replace(/\/+$/, "");

  var urlAuth = base + "/player_api.php?username=" + encodeURIComponent(usuario) + "&password=" + encodeURIComponent(senha);
  console.log("\n[1/7] Testando Autenticação...");
  var rAuth = await chamarUrl(urlAuth);
  console.log("  - Status HTTP:", rAuth.status);
  console.log("  - Tamanho resposta:", rAuth.tamanho, "bytes");

  var authOk = false;
  try {
    var jAuth = JSON.parse(rAuth.corpo);
    var ui = jAuth.user_info || {};
    console.log("  - Auth Status:", ui.auth);
    authOk = String(ui.auth) === "1";
  } catch (e) {
    console.log("  - ERRO parse JSON Auth:", e.message);
  }

  console.log("\n[2/7] Testando Sessão Redis...");
  var temRedis = !!(process.env.DELTAFLIX_REDIS_URL || process.env.UPSTASH_REDIS_REST_URL);
  console.log("  - Redis configurado:", temRedis ? "sim" : "não (memória local)");
  try {
    var token = lib.criarSessao(servidor, usuario, senha, 3600);
    var sessaoRecuperada = await new Promise(function (resolve) {
      lib.obterSessao(token, resolve);
    });
    if (sessaoRecuperada && sessaoRecuperada.u === usuario) {
      console.log("  - Redis: GRAVAÇÃO E RECUPERAÇÃO APROVADAS (OK)");
    } else {
      console.log("  - Redis: Falha na recuperação da sessão.");
    }
  } catch (e) {
    console.log("  - Redis Erro:", e.message);
  }

  var urlCat = base + "/player_api.php?username=" + encodeURIComponent(usuario) + "&password=" + encodeURIComponent(senha) + "&action=get_live_categories";
  console.log("\n[3/7] Consultando get_live_categories...");
  var rCat = await chamarUrl(urlCat);
  console.log("  - Status HTTP:", rCat.status, "| Tamanho:", rCat.tamanho);
  var qtdCat = 0;
  try {
    var parsedCat = JSON.parse(rCat.corpo);
    var arrCat = Array.isArray(parsedCat) ? parsedCat : (parsedCat.result || parsedCat.categories || []);
    qtdCat = arrCat.length;
    console.log("  - Categorias ao vivo recebidas:", qtdCat);
  } catch (e) {
    console.log("  - Erro parse cat:", e.message);
  }

  var urlStreams = base + "/player_api.php?username=" + encodeURIComponent(usuario) + "&password=" + encodeURIComponent(senha) + "&action=get_live_streams";
  console.log("\n[4/7] Consultando get_live_streams...");
  var rStreams = await chamarUrl(urlStreams);
  console.log("  - Status HTTP:", rStreams.status, "| Tamanho:", rStreams.tamanho);
  var qtdCanais = 0;
  try {
    var parsedStreams = JSON.parse(rStreams.corpo);
    var arrStreams = Array.isArray(parsedStreams) ? parsedStreams : (parsedStreams.result || parsedStreams.streams || []);
    qtdCanais = arrStreams.length;
    console.log("  - Canais ao vivo recebidos:", qtdCanais);
  } catch (e) {
    console.log("  - Erro parse canais:", e.message);
  }

  console.log("\n==================================================");
  console.log("RESUMO NUMÉRICO DO DIAGNÓSTICO REAL IPTV:");
  console.log("  - Autenticação:", authOk ? "APROVADA" : "REPROVADA");
  console.log("  - Categorias ao vivo:", qtdCat);
  console.log("  - Canais ao vivo:", qtdCanais);
  console.log("==================================================");
}

executarDiagnostico().catch(function (err) {
  console.error("ERRO NO DIAGNÓSTICO:", err);
  process.exit(1);
});
