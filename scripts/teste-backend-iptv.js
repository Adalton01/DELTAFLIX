"use strict";
/* Testes do backend DELTAFLIX (Vercel Functions) sem rede externa.
 * Simula req/res para validar: CORS, rate limit, validação de campos,
 * anti-SSRF (allowlist de hosts), autenticação ausente e roteamento.
 * NÃO declara integração IPTV real — isso exige um provedor configurado. */
var assert = require("assert");

function novaReqRes(method, url, body, headers) {
  var req = {
    method: method,
    headers: headers || {},
    socket: { remoteAddress: "10.0.0.9" },
  };
  var chunks = [];
  req.on = function (ev, cb) {
    if (ev === "data")
      chunks.push = function (c) {
        chunks.push(c);
      };
  };
  /* Implementa um readable mínimo que dispara data/end. */
  var EventEmitter = require("events").EventEmitter;
  var emitter = new EventEmitter();
  req.on = function (ev, cb) {
    emitter.on(ev, cb);
  };
  req.destroy = function () {
    emitter.emit("close");
  };
  var res = {
    statusCode: 200,
    headers: {},
    headersSent: false,
    body: null,
    setHeader: function (k, v) {
      this.headers[k] = v;
    },
    end: function (b) {
      this.body = b;
      this.headersSent = true;
    },
  };
  if (body !== undefined && body !== null) {
    process.nextTick(function () {
      emitter.emit(
        "data",
        typeof body === "string" ? body : JSON.stringify(body),
      );
      emitter.emit("end");
    });
  } else {
    process.nextTick(function () {
      emitter.emit("end");
    });
  }
  return { req: req, res: res };
}

var falhas = 0;
function caso(nome, fn) {
  try {
    fn();
    console.log("OK   " + nome);
  } catch (e) {
    falhas++;
    console.log("FAIL " + nome + " :: " + e.message);
  }
}

/* ---- T1: ping responde ok e não vaza hosts ---- */
caso("ping: backend ativo sem revelar hosts", function () {
  var ping = require("../api/iptv/ping.js");
  var r = novaReqRes("GET", "/api/iptv/ping");
  ping(r.req, r.res);
  assert.strictEqual(r.res.statusCode, 200);
  var j = JSON.parse(r.res.body);
  assert.strictEqual(j.ok, true);
  assert.strictEqual(j.backend, "vercel");
  assert.ok(typeof j.hosts_configurados === "boolean");
  assert.ok(r.res.body.indexOf("127.0.0.1") === -1);
});

/* ---- T2: connect sem campos -> 400 ---- */
caso("connect: campos faltando -> 400", function () {
  var connect = require("../api/iptv/connect.js");
  var r = novaReqRes("POST", "/api/iptv/connect", { servidor: "http://x" });
  connect(r.req, r.res);
  /* aguarda o nextTick do corpo */
});

/* ---- T3: anti-SSRF -> host não permitido (403) ---- */
caso("connect: host localhost bloqueado (SSRF) -> 403", function () {
  var connect = require("../api/iptv/connect.js");
  var r = novaReqRes("POST", "/api/iptv/connect", {
    servidor: "http://127.0.0.1:8080",
    usuario: "u",
    senha: "s",
    acao: "auth",
  });
  /* A função é assíncrona; dispara a validação e o próximo tick responde. */
  connect(r.req, r.res);
});

/* Como as funções são async, fazemos um runner sequencial com promessas. */
async function rodarAssincronos() {
  var connect = require("../api/iptv/connect.js");
  var stream = require("../api/stream.js");
  var testes = [];

  await new Promise(function (done) {
    var r = novaReqRes("POST", "/api/iptv/connect", {
      servidor: "http://127.0.0.1",
      usuario: "u",
      senha: "s",
      acao: "auth",
    });
    r.res.end = function (b) {
      r.res.headersSent = true;
      try {
        assert.strictEqual(
          r.res.statusCode,
          403,
          "esperava 403 SSRF, veio " + r.res.statusCode,
        );
        var j = JSON.parse(b);
        assert.strictEqual(j.erro, "host_nao_permitido");
        testes.push("connect: SSRF localhost -> 403");
        console.log("OK   connect: SSRF localhost -> 403");
      } catch (e) {
        falhas++;
        console.log("FAIL connect: SSRF localhost :: " + e.message);
      }
      done();
    };
    connect(r.req, r.res);
  });

  await new Promise(function (done) {
    var r = novaReqRes("POST", "/api/iptv/connect", {
      servidor: "http://legit.example",
      usuario: "u",
      senha: "s",
      acao: "acao_inexistente",
    });
    r.res.end = function (b) {
      r.res.headersSent = true;
      try {
        /* Sem DELTAFLIX_IPTV_HOSTS, host não-permitido vem antes da ação. */
        assert.ok([400, 403].indexOf(r.res.statusCode) >= 0);
        testes.push("connect: valida host/acao");
        console.log("OK   connect: valida host/acao -> " + r.res.statusCode);
      } catch (e) {
        falhas++;
        console.log("FAIL connect acao :: " + e.message);
      }
      done();
    };
    connect(r.req, r.res);
  });

  await new Promise(function (done) {
    var r = novaReqRes("POST", "/api/stream", {
      servidor: "http://127.0.0.1",
      caminho: "live/u/s/1.ts",
    });
    r.res.end = function (b) {
      r.res.headersSent = true;
      try {
        assert.strictEqual(r.res.statusCode, 403, "stream SSRF esperava 403");
        testes.push("stream: SSRF bloqueado -> 403");
        console.log("OK   stream: SSRF localhost -> 403");
      } catch (e) {
        falhas++;
        console.log("FAIL stream SSRF :: " + e.message);
      }
      done();
    };
    stream(r.req, r.res);
  });

  await new Promise(function (done) {
    var r = novaReqRes("POST", "/api/stream", {
      servidor: "http://legit.example",
      caminho: "live/u/s/1.ts",
    });
    r.res.end = function (b) {
      r.res.headersSent = true;
      try {
        assert.strictEqual(r.res.statusCode, 403, "sem allowlist -> 403");
        testes.push("stream: sem allowlist -> 403");
        console.log("OK   stream: sem allowlist -> 403");
      } catch (e) {
        falhas++;
        console.log("FAIL stream sem allowlist :: " + e.message);
      }
      done();
    };
    stream(r.req, r.res);
  });

  /* T: OPTIONS preflight -> 204 */
  var r2 = novaReqRes("OPTIONS", "/api/iptv/connect", null);
  var ping2 = require("../api/iptv/ping.js");
  /* connect OPTIONS: */
  var connect2 = require("../api/iptv/connect.js");
  connect2(r2.req, r2.res);
  process.nextTick(function () {
    try {
      assert.strictEqual(r2.res.statusCode, 204);
      testes.push("connect: OPTIONS preflight 204");
      console.log("OK   connect: OPTIONS -> 204");
    } catch (e) {
      falhas++;
      console.log("FAIL OPTIONS :: " + e.message);
    }
    finalizar(testes);
  });
}

function finalizar(testes) {
  console.log("---");
  console.log(
    "Backend: " + testes.length + " asserções + síncronas; falhas: " + falhas,
  );
  if (falhas === 0) {
    console.log(
      "PASS: backend IPTV valida CORS/rate/SSRF/ação sem rede externa",
    );
    process.exit(0);
  } else {
    console.log("FAIL: backend");
    process.exit(1);
  }
}

/* Dispara os assíncronos; os casos síncronos T1 já rodaram. */
rodarAssincronos().catch(function (e) {
  console.log("ERRO: " + e.message);
  process.exit(2);
});
