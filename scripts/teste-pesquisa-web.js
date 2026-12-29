"use strict";
/* Teste da pesquisa no navegador: palavras completas, parciais, acentos,
 * maiúsculas/minúsculas e ausência de resultados. */
const cp = require("child_process");
const os = require("os");
const path = require("path");
const http = require("http");
const fs = require("fs");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const WebSocket = require("ws");
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
(async () => {
  const profile = path.join(os.tmpdir(), "crpesq-" + Date.now());
  const chrome = cp.spawn(
    chromePath,
    [
      "--headless",
      "--no-sandbox",
      "--disable-gpu",
      "--no-first-run",
      "--remote-debugging-port=0",
      "--window-size=1920,1080",
      "--user-data-dir=" + profile,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let port = null;
  for (let i = 0; i < 30 && !port; i++) {
    await wait(300);
    try {
      const dev = path.join(profile, "DevToolsActivePort");
      if (fs.existsSync(dev))
        port = parseInt(fs.readFileSync(dev, "utf8").split("\n")[0], 10);
    } catch (e) {}
  }
  if (!port) {
    console.log("BLOQUEADO: DevTools nao abriu");
    chrome.kill();
    process.exit(2);
  }
  function getJson(p) {
    return new Promise((res, rej) => {
      http
        .get({ host: "127.0.0.1", port, path: p }, (r) => {
          let b = "";
          r.on("data", (c) => (b += c));
          r.on("end", () => res(JSON.parse(b)));
        })
        .on("error", rej);
    });
  }
  const wsUrl = (await getJson("/json"))[0].webSocketDebuggerUrl;
  const ws = new WebSocket(wsUrl);
  let nextId = 0;
  const pending = new Map();
  ws.on("message", (d) => {
    const m = JSON.parse(d.toString());
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
    }
  });
  function send(method, params, sessionId) {
    return new Promise((res) => {
      const id = ++nextId;
      pending.set(id, res);
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }
  await new Promise((r) => ws.on("open", r));
  const {
    result: { targetId },
  } = await send("Target.createTarget", {
    url: "http://127.0.0.1:8080/index.html",
  });
  const {
    result: { sessionId },
  } = await send("Target.attachToTarget", { targetId, flatten: true });
  await send("Runtime.enable", {}, sessionId);
  await wait(2500);
  async function evalJs(expr) {
    const r = await send(
      "Runtime.evaluate",
      { expression: expr, returnByValue: true },
      sessionId,
    );
    return r.result && r.result.result ? r.result.result.value : undefined;
  }
  async function pesq(termo) {
    return evalJs(
      `window.DeltaflixPesquisa.pesquisar(${JSON.stringify(termo)}).map(function(x){return x.titulo || x.nome;})`,
    );
  }
  const casos = [
    { t: "ultima", esperado: "A Última Fronteira" },
    { t: "ÚLTIMA", esperado: "A Última Fronteira" },
    { t: "fronteira", esperado: "A Última Fronteira" },
    { t: "ultima fronteira", esperado: "A Última Fronteira" },
    { t: "a última", esperado: "A Última Fronteira" },
    { t: "xyzzyabc", esperado: null },
  ];
  let ok = true;
  for (const caso of casos) {
    const res = await pesq(caso.t);
    const passou =
      caso.esperado === null
        ? res.length === 0
        : res.some((x) => String(x).indexOf(caso.esperado) !== -1);
    console.log(
      (passou ? "OK  " : "FAIL") +
        ' "' +
        caso.t +
        '" -> ' +
        JSON.stringify(res),
    );
    if (!passou) ok = false;
  }
  console.log(
    ok ? "PASS: pesquisa por palavras, acentos e caixa" : "FAIL: pesquisa",
  );
  ws.close();
  chrome.kill();
  process.exit(ok ? 0 : 1);
})().catch((e) => {
  console.log("ERRO:", e.message);
  process.exit(2);
});
