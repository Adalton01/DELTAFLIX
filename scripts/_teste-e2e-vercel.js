"use strict";
var https = require("https");
var host = "deltaflix-m08ib83mf-adaltonleal15-6451.vercel.app";
function post(path, body, cb) {
  var data = JSON.stringify(body);
  var req = https.request(
    {
      hostname: host,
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

console.log("=== TESTE E2E DO FLUXO IPTV NO AMBIENTE VERCEL ===");
console.log("");

/* 1) Auth com senha errada */
post(
  "/api/iptv/connect",
  {
    servidor: "http://assista.xyz",
    usuario: "5511998079879",
    senha: "errada",
    acao: "auth",
  },
  function (s, b) {
    console.log(
      "1) Auth (senha errada): status=" + s + " body=" + b.substring(0, 200),
    );

    /* 2) live_categories sem token */
    post("/api/iptv/connect", { acao: "live_categories" }, function (s2, b2) {
      console.log(
        "2) Sem token: status=" + s2 + " body=" + b2.substring(0, 200),
      );

      /* 3) Token fake */
      post(
        "/api/iptv/connect",
        { token: "fake.token.nao_valido", acao: "live_categories" },
        function (s3, b3) {
          console.log(
            "3) Token fake: status=" + s3 + " body=" + b3.substring(0, 200),
          );

          /* 4) Criar token stateless localmente e usar no backend */
          var lib = require("../api/_lib");
          lib
            .criarSessao("http://assista.xyz", "5511998079879", "errada", 3600)
            .then(function (token) {
              console.log(
                "4) Token stateless criado localmente: " +
                  token.substring(0, 30) +
                  "...",
              );
              post(
                "/api/iptv/connect",
                { token: token, acao: "live_categories" },
                function (s4, b4) {
                  console.log(
                    "5) live_categories com token: status=" +
                      s4 +
                      " body_len=" +
                      b4.length,
                  );
                  if (s4 === 200) {
                    try {
                      var arr = JSON.parse(b4);
                      console.log(
                        "   -> Array com " +
                          (Array.isArray(arr)
                            ? arr.length
                            : "formato inesperado") +
                          " itens",
                      );
                    } catch (e) {
                      console.log(
                        "   -> JSON invalido: " + b4.substring(0, 100),
                      );
                    }
                  }
                  console.log("");
                  console.log("=== CONCLUSAO ===");
                  console.log(
                    "Se o status=200 no passo 5, o token stateless funciona entre instancias.",
                  );
                  console.log(
                    "Se o status=401, a decodificacao falha no ambiente Vercel.",
                  );
                  console.log("Se o status=502, o provedor esta inacessivel.");
                },
              );
            });
        },
      );
    });
  },
);
