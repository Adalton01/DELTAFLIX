"use strict";
/* DELTAFLIX — Teste Real Automatizado de Conexão IPTV & Redis
 * Servidor: http://assista.xyz
 * Usuário: 5511998079879
 * Senha: via variável de ambiente IPTV_PASSWORD ou argumento.
 */
var lib = require("../api/_lib");
var http = require("http");
var https = require("https");

var servidor = "http://assista.xyz";
var usuario = "5511998079879";
var senha = process.env.IPTV_PASSWORD || process.argv[2] || "";

if (!senha) {
  console.log("ERRO: Senha não informada. Execute: node scripts/testar-conexao-real.js <senha>");
  process.exit(1);
}

function fetchUrl(url) {
  return new Promise(function (resolve, reject) {
    var alvo;
    try {
      alvo = new URL(url);
    } catch (e) {
      reject(e);
      return;
    }
    var cli = alvo.protocol === "https:" ? https : http;
    var req = cli.request(alvo, { method: "GET", timeout: 25000 }, function (r) {
      var acc = "";
      r.on("data", function (c) { acc += c; });
      r.on("end", function () {
        resolve({ status: r.statusCode, body: acc });
      });
    });
    req.on("timeout", function () { req.destroy(new Error("timeout")); });
    req.on("error", reject);
    req.end();
  });
}

async function rodarTesteReal() {
  console.log("=== INICIANDO TESTE REAL IPTV ===");
  console.log("Servidor:", servidor);
  console.log("Usuário:", usuario);

  var base = servidor.replace(/\/+$/, "");
  var authUrl = base + "/player_api.php?username=" + encodeURIComponent(usuario) + "&password=" + encodeURIComponent(senha);

  console.log("1) Testando Autenticação...");
  try {
    var resAuth = await fetchUrl(authUrl);
    console.log("Status HTTP Auth:", resAuth.status);
    var jAuth = JSON.parse(resAuth.body);
    console.log("UserInfo:", jAuth.user_info ? {
      auth: jAuth.user_info.auth,
      status: jAuth.user_info.status,
      username: jAuth.user_info.username,
      exp_date: jAuth.user_info.exp_date
    } : jAuth);

    if (!jAuth.user_info || String(jAuth.user_info.auth) !== "1") {
      console.log("FAIL: Autenticação falhou!");
      process.exit(1);
    }
    console.log("PASS: Autenticação bem-sucedida.");
  } catch (e) {
    console.log("FAIL: Erro na autenticação:", e.message);
    process.exit(1);
  }

  var temRedis2 = !!(process.env.DELTAFLIX_REDIS_URL || process.env.UPSTASH_REDIS_REST_URL);
  console.log("2) Testando Armazenamento de Sessão (redis:", temRedis2 ? "sim" : "não — memória local", ")...");
  try {
    var token = lib.criarSessao(servidor, usuario, senha, 3600);
    console.log("PASS: Sessão criada (token mascarado).");
    
    await new Promise(function (done) {
      lib.obterSessao(token, function (sessao) {
        if (sessao && sessao.u === usuario) {
          console.log("PASS: Sessão recuperada com sucesso do servidor/Redis.");
        } else {
          console.log("WARN: Sessão recuperada retornou vazia ou incorreta.");
        }
        done();
      });
    });
  } catch (e) {
    console.log("WARN: Teste Redis falhou ou Redis não configurado localmente:", e.message);
  }

  console.log("3) Testando Consulta de Categorias de TV ao Vivo (get_live_categories)...");
  var catUrl = base + "/player_api.php?username=" + encodeURIComponent(usuario) + "&password=" + encodeURIComponent(senha) + "&action=get_live_categories";
  try {
    var resCat = await fetchUrl(catUrl);
    console.log("Status HTTP Categorias:", resCat.status);
    var parsedCat = JSON.parse(resCat.body);
    var cats = Array.isArray(parsedCat) ? parsedCat : (parsedCat.result || parsedCat.categories || []);
    console.log("Quantidade de categorias recebidas:", cats.length);
    if (cats.length > 0) {
      console.log("Exemplo de categoria:", cats[0]);
      console.log("PASS: Categorias importadas com sucesso.");
    } else {
      console.log("WARN: Nenhuma categoria retornada ou formato não-array.");
    }
  } catch (e) {
    console.log("FAIL: Erro ao buscar categorias:", e.message);
  }

  console.log("4) Testando Consulta de Canais de TV ao Vivo (get_live_streams)...");
  var chanUrl = base + "/player_api.php?username=" + encodeURIComponent(usuario) + "&password=" + encodeURIComponent(senha) + "&action=get_live_streams";
  try {
    var resChan = await fetchUrl(chanUrl);
    console.log("Status HTTP Canais:", resChan.status);
    var parsedChan = JSON.parse(resChan.body);
    var chans = Array.isArray(parsedChan) ? parsedChan : (parsedChan.result || parsedChan.streams || []);
    console.log("Quantidade de canais recebidos:", chans.length);
    if (chans.length > 0) {
      console.log("Exemplo de canal:", chans[0]);
      console.log("PASS: Canais importados com sucesso.");
    } else {
      console.log("WARN: Nenhum canal retornado ou formato não-array.");
    }
  } catch (e) {
    console.log("FAIL: Erro ao buscar canais:", e.message);
  }

  console.log("=== FIM DOS TESTES REAIS ===");
}

rodarTesteReal().catch(function (err) {
  console.error("ERRO FATAL:", err);
  process.exit(1);
});
