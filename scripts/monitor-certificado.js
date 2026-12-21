/* Monitora profiles.xml; quando um perfil Samsung (distribuidor nao-publico) surgir,
 * gera automaticamente o WGT definitivo assinado com esse perfil. ES5/Node. */
const cp = require("child_process");
const fs = require("fs");
const path = require("path");
const PROFILES = "C:\\tizen-studio-data\\profile\\profiles.xml";
const TIZEN = "C:\\tizen-studio\\tools\\ide\\bin\\tizen.bat";
const BUILD = path.join(__dirname, "..", ".deltaflix-build");
let last = fs.readFileSync(PROFILES, "utf8");
console.log("MONITOR: aguardando perfil Samsung em", PROFILES);
const timer = setInterval(function () {
  let now;
  try {
    now = fs.readFileSync(PROFILES, "utf8");
  } catch (e) {
    return;
  }
  if (now === last) {
    return;
  }
  last = now;
  const temSamsung =
    /<profile[^>]*name="(?!DeltaflixLocal)[^"]+"[\s\S]*?distribution[^>]*>(?!.*public)/i.test(
      now,
    ) || /samsung/i.test(now.replace("DeltaflixLocal", ""));
  if (!temSamsung) {
    console.log(
      "MONITOR: profiles.xml mudou, mas nenhum perfil Samsung identificado ainda.",
    );
    return;
  }
  const nome = (now.match(/<profile\s+name="([^"]+)"/g) || [])
    .map((s) => s.replace(/<profile\s+name="|"/g, ""))
    .filter((n) => n !== "DeltaflixLocal")
    .pop();
  if (!nome) {
    console.log("MONITOR: perfil Samsung nao identificado.");
    return;
  }
  console.log("MONITOR: perfil Samsung detectado:", nome, "— gerando WGT...");
  cp.exec(
    'powershell -NoProfile -ExecutionPolicy Bypass -File "' +
      path.join(__dirname, "build-tizen.ps1") +
      '" -SkipPackage',
    function (err) {
      if (err) {
        console.error("build falhou:", err.message);
        return;
      }
      cp.exec(
        '"' + TIZEN + '" package -t wgt -s "' + nome + '" -- "' + BUILD + '"',
        function (err2, out) {
          console.log(
            err2
              ? "package falhou: " + (out || err2.message)
              : "package ok: " + String(out).slice(-300),
          );
          if (!err2) {
            const destino = path.join(
              __dirname,
              "..",
              "release",
              "DELTAFLIX-0.3.0-samsung.wgt",
            );
            fs.copyFileSync(path.join(BUILD, "DELTAFLIX.wgt"), destino);
            console.log("MONITOR: WGT Samsung em", destino);
          }
        },
      );
    },
  );
}, 5000);
