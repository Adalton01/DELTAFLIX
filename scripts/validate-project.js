/* Static checks and local regression tests. This script runs under Node.js. */
"use strict";
var fs = require("fs");
var path = require("path");
var child = require("child_process");
var root = path.resolve(__dirname, "..");
var failures = [];

function walk(dir) {
  var result = [];
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (entry) {
    var full = path.join(dir, entry.name);
    if (entry.isDirectory()) { result = result.concat(walk(full)); }
    else if (/\.js$/i.test(entry.name)) { result.push(full); }
  });
  return result;
}

var appScripts = [path.join(root, "main.js")].concat(walk(path.join(root, "js")));
appScripts.forEach(function (file) {
  child.execFileSync(process.execPath, ["--check", file], { stdio: "inherit" });
  var source = fs.readFileSync(file, "utf8");
  if (/\b(?:let|const|class)\s+[A-Za-z_$]|=>|\?\.|`/.test(source)) {
    failures.push("Possível sintaxe posterior a ES5 em " + path.relative(root, file));
  }
});

var html = fs.readFileSync(path.join(root, "index.html"), "utf8");
var ids = {};
var idMatch;
var idPattern = /\bid=["']([^"']+)["']/g;
while ((idMatch = idPattern.exec(html))) {
  if (ids[idMatch[1]]) { failures.push("ID HTML duplicado: " + idMatch[1]); }
  ids[idMatch[1]] = true;
}
html.replace(/<(?:script|link)[^>]+(?:src|href)=["']([^"']+)["'][^>]*>/gi, function (tag, src) {
  if (/^(?:https?:|data:|\/\/)/i.test(src)) { return tag; }
  if (!fs.existsSync(path.join(root, src.replace(/^\.\//, "")))) {
    failures.push("Recurso HTML ausente: " + src);
  }
  return tag;
});

["id=\"nav-configuracoes\"", "id=\"tela-configuracoes\"", "data-action=\"abrir-parental\"", "id=\"parental-profile-list\""].forEach(function (required) {
  if (html.indexOf(required) === -1) { failures.push("Integração da tela de configurações parentais ausente: " + required); }
});
var navMatch = html.match(/<nav\b[^>]*class=["']main-nav["'][\s\S]*?<\/nav>/i);
var navLabels = [];
if (navMatch) {
  navMatch[0].replace(/<button\b[^>]*>([\s\S]*?)<\/button>/gi, function (tag, label) {
    navLabels.push(label.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim());
    return tag;
  });
}
var expectedNav = ["Início", "Explorar", "Categorias", "Pesquisar", "Fundos", "Minha lista", "Configurações", "Configuração IPTV"];
if (JSON.stringify(navLabels) !== JSON.stringify(expectedNav)) { failures.push("Opções/ordem da barra principal não correspondem à navegação solicitada."); }
if (html.indexOf('id="chip-perfil"') < html.indexOf("</nav>")) { failures.push("O perfil precisa permanecer separado da barra principal."); }
var mainSource = fs.readFileSync(path.join(root, "main.js"), "utf8");
if (mainSource.indexOf("mostrarTela(\"configuracoes\")") === -1 || mainSource.indexOf("data-parental-profile") === -1) {
  failures.push("A navegação ou seleção de perfis parentais não está ligada à interface.");
}

var project = fs.readFileSync(path.join(root, ".tproject"), "utf8");
if (project.indexOf("tv-samsung-4.0") === -1) { failures.push("Plataforma Tizen TV 4.0 não declarada no .tproject"); }
var config = fs.readFileSync(path.join(root, "config.xml"), "utf8");
if (config.indexOf('required_version="4.0"') === -1) { failures.push("Versão mínima Tizen 4.0 ausente em config.xml"); }

[
  ["testes/etapa9_validacao/teste-iptv.js"],
  ["testes/etapa10_validacao/teste-epg.js"],
  ["testes/etapa10_validacao/teste-parental.js"],
  ["testes/etapa10_validacao/teste-fileiras.js"],
  ["testes/etapa10_validacao/teste-persistencia-perfis.js"],
  ["testes/etapa10_validacao/teste-pesquisa.js"]
].forEach(function (test) {
  child.execFileSync(process.execPath, [path.join(root, test[0])], { stdio: "inherit", cwd: root });
});

if (failures.length) {
  failures.forEach(function (failure) { process.stderr.write("FAIL: " + failure + "\n"); });
  process.exitCode = 1;
} else {
  process.stdout.write("PASS: JavaScript checks, HTML resource/ID checks, Tizen 4.0 markers, and local fixtures.\n");
}
