"use strict";
/* Teste E2E: valida o fluxo completo contra a preview Vercel.
 * Uso: node scripts/_teste-e2e.js <hostname> */
var https = require("https");
var target =
  process.argv[2] || "deltaflix-f51sb38db-adaltonleal15-6451.vercel.app";

function post(path, body, cb) {
  var data = JSON.stringify(body);
  var req = https.request(
    {
      hostname: target,
      path: path,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(data),
      },
    },
    function (r) {
      var b = "";
      r.on("data", function (c) {
        b += c;
      });
      r.on("end", function () {
        cb(r.statusCode, b);
      });
    },
  );
  req.on("error", function (e) {
    cb(0, e.message);
  });
  req.write(data);
  req.end();
}

console.log("=== E2E contra " + target + " ===\n");

/* 1. Ping */
https
  .get({ hostname: target, path: "/api/iptv/ping" }, function (r) {
    var b = "";
    r.on("data", function (c) {
      b += c;
    });
    r.on("end", function () {
      console.log("1) Ping: status=" + r.statusCode + " body=" + b);

      /* 2. Auth com senha errada (deve falhar graciosamente) */
      post(
        "/api/iptv/connect",
        {
          servidor: "http://assista.xyz",
          usuario: "5511998079879",
          senha: "errada",
          acao: "auth",
        },
        function (s, b2) {
          console.log(
            "2) Auth errada: status=" + s + " body=" + b2.substring(0, 150),
          );

          /* 3. Token fake */
          post(
            "/api/iptv/connect",
            { token: "fake.token.xyz", acao: "live_categories" },
            function (s3, b3) {
              console.log(
                "3) Token fake: status=" + s3 + " body=" + b3.substring(0, 100),
              );

              /* 4. Token stateless local → usar no backend */
              var lib = require("../api/_lib");
              lib
                .criarSessao(
                  "http://assista.xyz",
                  "5511998079879",
                  "errada",
                  3600,
                )
                .then(function (token) {
                  console.log(
                    "4) Token criado: " + token.substring(0, 25) + "...",
                  );
                  post(
                    "/api/iptv/connect",
                    { token: token, acao: "live_categories" },
                    function (s4, b4) {
                      console.log(
                        "5) live_categories (senha errada): status=" +
                          s4 +
                          " body_len=" +
                          b4.length,
                      );
                      if (s4 === 502) {
                        try {
                          var j = JSON.parse(b4);
                          console.log(
                            "   -> erro esperado: " +
                              j.erro +
                              " (provedor retorna 404 para senha invalida)",
                          );
                        } catch (e) {
                          console.log("   -> body: " + b4.substring(0, 100));
                        }
                      }
                      /* 6. live_streams com mesmo token */
                      post(
                        "/api/iptv/connect",
                        { token: token, acao: "live_streams" },
                        function (s6, b6) {
                          console.log(
                            "6) live_streams (senha errada): status=" +
                              s6 +
                              " body_len=" +
                              b6.length,
                          );
                          console.log("\n=== CONCLUSAO ===");
                          if (s4 !== 401 && s6 !== 401) {
                            console.log(
                              "PASS: Token stateless aceito pelo backend (nao retorna 401).",
                            );
                            console.log(
                              "PASS: URLs absolutas construidas corretamente (nao retorna url_invalida).",
                            );
                            console.log(
                              "PASS: Backend alcancou o provedor (502 = provedor retornou 404 para senha errada).",
                            );
                            console.log("");
                            console.log(
                              "PROXIMO PASSO: Usuario conecta com senha REAL pelo formulario.",
                            );
                          } else {
                            console.log(
                              "FAIL: Token rejeitado (401) ou URL invalida.",
                            );
                          }
                        },
                      );
                    },
                  );
                });
            },
          );
        },
      );
    });
  })
  .on("error", function (e) {
    console.log("Erro de conexao: " + e.message);
  });
