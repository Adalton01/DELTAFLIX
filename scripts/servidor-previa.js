/* Servidor HTTP local de prévia do DELTAFLIX com live reload.
 * ES5, sem dependências externas. Serve somente a pasta do clone.
 * Uso: node scripts/servidor-previa.js [porta]  (padrão 8080) */
const http = require("http");
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "..");
const PORT = parseInt(process.argv[2], 10) || 8080;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".webp": "image/webp",
};

const clients = [];
function broadcast(event, data) {
  const payload = "data: " + JSON.stringify(data || {}) + "\n\n";
  for (let i = clients.length - 1; i >= 0; i -= 1) {
    try {
      clients[i].write(payload);
    } catch (e) {
      clients.splice(i, 1);
    }
  }
}

const watched = {};
function scan(dir) {
  let list;
  try {
    list = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return;
  }
  for (let i = 0; i < list.length; i += 1) {
    const entry = list[i];
    if (
      entry.name === ".git" ||
      entry.name === "backups" ||
      entry.name === "node_modules" ||
      entry.name === ".deltaflix-build" ||
      entry.name === "docs" ||
      entry.name === "testes" ||
      /* Ferramentas de auditoria/preview não devem recarregar a prévia enquanto
       * são editadas; live reload só acompanha o app em si. */
      entry.name === "scripts"
    ) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      scan(full);
      continue;
    }
    /* Só código do app dispara reload; capturas/evidências não. */
    if (
      [".html", ".css", ".js", ".xml"].indexOf(
        path.extname(full).toLowerCase(),
      ) === -1
    ) {
      continue;
    }
    try {
      watched[full] = fs.statSync(full).mtimeMs;
    } catch (e) {}
  }
}
scan(root);
setInterval(function () {
  let changed = false;
  for (const file in watched) {
    let mtime;
    try {
      mtime = fs.statSync(file).mtimeMs;
    } catch (e) {
      delete watched[file];
      continue;
    }
    if (watched[file] !== mtime) {
      watched[file] = mtime;
      changed = true;
    }
  }
  let list;
  try {
    list = fs.readdirSync(root, { withFileTypes: true });
  } catch (e) {
    list = [];
  }
  for (let i = 0; i < list.length; i += 1) {
    const full = path.join(root, list[i].name);
    if (
      !watched[full] &&
      [".html", ".css", ".js", ".xml"].indexOf(
        path.extname(full).toLowerCase(),
      ) !== -1
    ) {
      scan(root);
      changed = true;
      break;
    }
  }
  if (changed) {
    broadcast("reload", { at: new Date().toISOString() });
  }
}, 700);

const server = http.createServer(function (req, res) {
  const urlPath = decodeURIComponent(req.url.split("?")[0]);
  if (urlPath === "/__reload") {
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    res.write("retry: 1000\n\n");
    clients.push(res);
    req.on("close", function () {
      const i = clients.indexOf(res);
      if (i >= 0) {
        clients.splice(i, 1);
      }
    });
    return;
  }
  let file = path.normalize(
    path.join(root, urlPath === "/" ? "index.html" : urlPath),
  );
  if (file.indexOf(root) !== 0) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  fs.readFile(file, function (err, data) {
    if (err) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const headers = {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "no-store",
    };
    if (ext === ".html") {
      /* Injeta o cliente de live reload só na prévia; o pacote Tizen não passa por aqui. */
      let html = data.toString("utf8");
      html = html.replace(
        "</body>",
        '<script>try{new EventSource("/__reload").onmessage=function(){location.reload();};}catch(e){}</script></body>',
      );
      res.writeHead(200, headers);
      res.end(html);
      return;
    }
    res.writeHead(200, headers);
    res.end(data);
  });
});
server.listen(PORT, process.env.DF_BIND || "127.0.0.1", function () {
  console.log(
    "PREVIA DELTAFLIX: http://" +
      (process.env.DF_BIND || "127.0.0.1") +
      ":" +
      PORT +
      "  (Ctrl+C para encerrar; live reload ativo)",
  );
});
