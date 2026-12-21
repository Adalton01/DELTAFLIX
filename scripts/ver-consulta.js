const fs = require("fs");
const t = fs.readFileSync(
  "C:/Users/Dalton/Desktop/Deltaflix/DELTAFLIX/scripts/preview-acessibilidade-teste-detector.js",
  "utf8",
);
const i = t.indexOf("const scrollsX");
console.log(JSON.stringify(t.slice(i - 300, i + 400)));
