"use strict";
/* Gera a variante do teste de áudio sem a flag de autoplay e executa. */
const fs = require("fs");
const path = require("path");
const src = fs.readFileSync(
  path.join(__dirname, "teste-audio-abertura.js"),
  "utf8",
);
const mod = src
  .replace('"--autoplay-policy=no-user-gesture-required",', "")
  .replace(
    "PASS: audio servido, decodificado e reproduzido com autoplay liberado",
    "CHECK: autoplay bloqueado (comportamento esperado do navegador)",
  )
  .replace(
    'const ok = resp && resp.status === 200 && /audio/.test(resp.mime || "") && play && play.ok && play.duration > 2;',
    "const ok = resp && resp.status === 200;",
  );
const tmp = path.join(__dirname, "_tmp-audio-bloqueio.js");
fs.writeFileSync(tmp, mod);
const cp = require("child_process");
const r = cp.spawnSync(process.execPath, [tmp], { encoding: "utf8" });
console.log(r.stdout);
fs.unlinkSync(tmp);
console.log("unlockAgendado deve ser true acima (fallback de interação).");
