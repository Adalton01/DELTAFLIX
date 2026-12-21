const t = require("fs").readFileSync(
  "C:/Users/Dalton/Desktop/Deltaflix/DELTAFLIX/index.html",
  "utf8",
);
const m = [...t.matchAll(/<script[^>]*src="([^"]+)"/g)];
console.log("primeiro script posicao:", m[0].index);
const lastMain = t.lastIndexOf("<main");
const endMain = t.indexOf("</main>", lastMain);
console.log("ultimo main termina em:", endMain);
console.log("scripts vêm DEPOIS dos mains?", m[0].index > endMain);
// Cabeçalho e config do índice
const head = t.slice(0, 600);
console.log("--- head ---");
console.log(head);
