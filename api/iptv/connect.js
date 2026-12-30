/* DELTAFLIX — Backend: conexão/autenticação Xtream (Vercel Function).
 * POST { servidor, usuario, senha, acao? }
 * Valida a conta e busca os endpoints solicitados. As credenciais são usadas
 * apenas em memória para montar a requisição ao provedor e NUNCA são
 * gravadas, logadas ou retornadas ao cliente.
 *
 * Retorna somente dados de catálogo necessários à exibição (id, nome,
 * categoria, poster, gênero, ano, etc.). URLs de stream NÃO são retornadas
 * aqui — a reprodução passa por /api/stream, que injeta credencial no servidor.
 */
"use strict";
var lib = require("../_lib");

var ACAO_PERMITIDA = {
  auth: "player_api.php?",
  live_categories:
    "player_api.php?username=__U__&password=__P__&action=get_live_categories",
  live_streams:
    "player_api.php?username=__U__&password=__P__&action=get_live_streams",
  vod_categories:
    "player_api.php?username=__U__&password=__P__&action=get_vod_categories",
  vod_streams:
    "player_api.php?username=__U__&password=__P__&action=get_vod_streams",
  series_categories:
    "player_api.php?username=__U__&password=__P__&action=get_series_categories",
  series_list: "player_api.php?username=__U__&password=__P__&action=get_series",
  series_info:
    "player_api.php?username=__U__&password=__P__&action=get_series_info&series_id=__SID__",
  epg: null,
};

function lerCorpo(req) {
  return new Promise(function (resolve, reject) {
    var dados = "";
    var limite = 64 * 1024;
    req.on("data", function (c) {
      dados += c;
      if (dados.length > limite) {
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

function montarUrl(servidorBase, usuario, senha, acao, serieId) {
  var base = String(servidorBase || "").replace(/\/+$/g, "");
  var u = encodeURIComponent(usuario);
  var p = encodeURIComponent(senha);
  var modelo = ACAO_PERMITIDA[acao];
  if (!modelo) {
    return null;
  }
  var url;
  if (acao === "auth") {
    url = base + "/player_api.php?username=" + u + "&password=" + p;
  } else {
    url = base + "/" + modelo
      .replace("__U__", u)
      .replace("__P__", p)
      .replace("__SID__", encodeURIComponent(serieId || ""));
  }
  return url;
}

module.exports = async function (req, res) {
  /* Catch-all: qualquer erro nao tratado vira resposta JSON em vez de crash. */
  try {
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
  if (!lib.rateLimit(req, res, 40)) {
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
  var servidor = corpo.servidor;
  var usuario = corpo.usuario;
  var senha = corpo.senha;
  var acao = corpo.acao || "auth";
  /* Chamadas com token de sessão (após auth): credenciais vêm do servidor. */
  var token = corpo.token || req.headers["x-dfx-token"] || "";
  if (token && acao !== "auth") {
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
  } else if (!servidor || !usuario || !senha) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ erro: "campos_faltando" }));
    return;
  }
  /* Anti-SSRF: valida o destino antes de qualquer requisição. */
  var baseTeste = String(servidor).replace(/\/+$/g, "") + "/player_api.php";
  if (!lib.destinoPermitido(baseTeste)) {
    res.statusCode = 403;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        erro: "host_nao_permitido",
        dica: "Configure DELTAFLIX_IPTV_HOSTS no projeto da Vercel.",
      }),
    );
    return;
  }
  var url = montarUrl(servidor, usuario, senha, acao, corpo.serieId);
  if (!url) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ erro: "acao_invalida" }));
    return;
  }
  try {
    var r = await lib.fetchXtream(url, usuario, senha, 25000);
    var texto = lib.mascarar(r.corpo, usuario, senha);
    var json;
    try {
      json = JSON.parse(texto);
    } catch (eParse) {
      res.statusCode = 502;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ erro: "resposta_invalida", status: r.status }));
      return;
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json");
    /* Para auth, valida e retorna token de sessão (credenciais ficam no servidor). */
    if (acao === "auth") {
      var ui = json.user_info || {};
      var authOk = String(ui.auth) === "1";
      var sessaoToken = "";
      if (authOk) {
        try {
          sessaoToken = await lib.criarSessao(servidor, usuario, senha, 3600);
        } catch (eSess) {
          res.statusCode = 503;
          res.setHeader("Cache-Control", "no-store");
          res.end(
            JSON.stringify({
              erro: "sessao_indisponivel",
              dica: "Persistência compartilhada de sessão não disponível.",
            }),
          );
          return;
        }
      }
      res.setHeader("Cache-Control", "no-store");
      res.end(
        JSON.stringify({
          auth: authOk,
          status: ui.status || "",
          expira: ui.exp_date || null,
          ativo: !!ui.is_active,
          token: sessaoToken || null,
        }),
      );
      return;
    }
    /* Catálogo: repassa o array já mascarado (sem credencial). */
    /* Log técnico seguro (sem credencial): tamanho e status da resposta. */
    console.log(
      "[DELTAFLIX][backend] acao=" + acao +
      " host=" + (function () { try { return new URL(servidor).hostname; } catch (e) { return "?"; } })() +
      " httpStatus=" + r.status +
      " tamanhoCorpo=" + r.corpo.length +
      " parseOk=" + (json !== null),
    );
    res.end(texto);
  } catch (e) {
    var msg = lib.mascarar(e && e.message ? e.message : "erro", usuario, senha);
    res.statusCode = 502;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ erro: "falha_conexao", detalhe: msg }));
  }
  } catch (erroGlobal) {
    /* Catch-all: erro nao tratado vira resposta JSON. */
    console.log("[DELTAFLIX][backend] ERRO FATAL: " + (erroGlobal && erroGlobal.message ? erroGlobal.message : String(erroGlobal)));
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ erro: "erro_interno", detalhe: String(erroGlobal && erroGlobal.message || erroGlobal) }));
    }
  }
};
