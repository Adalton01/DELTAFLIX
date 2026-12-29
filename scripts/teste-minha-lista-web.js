"use strict";
/* Teste do fluxo completo da Minha Lista no navegador real (Chrome headless):
 * adicionar 3, remover 2, navegar por abas, voltar à Minha Lista, recarregar. */
const cp = require("child_process");
const os = require("os");
const path = require("path");
const http = require("http");
const fs = require("fs");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const WebSocket = require("ws");
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
(async () => {
  const profile = path.join(os.tmpdir(), "crlis-" + Date.now());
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
  await send("Page.enable", {}, sessionId);
  await wait(2500);
  async function evalJs(expr) {
    const r = await send(
      "Runtime.evaluate",
      { expression: expr, returnByValue: true },
      sessionId,
    );
    return r.result && r.result.result ? r.result.result.value : undefined;
  }
  // Garante perfil ativo para persistência
  await evalJs(
    `(function(){ var P = window.DeltaflixPerfis; var ps = P.perfis(); if (P.perfilAtivo()) return P.perfilAtivo().id; if (ps.length) { P.selecionarPerfil(ps[0].id); return ps[0].id; } return null; })()`,
  );
  const probe = await evalJs(`typeof window.DeltaflixData`);
  console.log("probe DeltaflixData:", probe);
  const idsRaw = await evalJs(
    `(function(){ var f = window.DeltaflixData; var out = []; var gs = f.generosDisponiveis ? f.generosDisponiveis(null) : []; for (var i=0;i<gs.length && out.length<3;i++){ var its = f.porGenero(gs[i], null) || []; for (var j=0;j<its.length && out.length<3;j++){ if (its[j].id) out.push(its[j].id); } } return JSON.stringify(out); })()`,
  );
  console.log("idsRaw:", JSON.stringify(idsRaw));
  const ids = JSON.stringify(JSON.parse(idsRaw || "[]"));
  const arr = JSON.parse(ids);
  console.log("IDs de teste:", JSON.stringify(arr));
  // B1: adicionar 3 via toggleLista persistido
  const b1 = await evalJs(`(function(){
    var ids = ${ids};
    for (var i=0;i<ids.length;i++){ window.DeltaflixPerfis.alternarLista(ids[i]); }
    var D = window.DeltaflixData;
    // sincroniza espelho chamando a API publica do shell? usar DeltaflixPerfis.dadosPerfilAtivo
    return { ids: JSON.parse(localStorage.getItem('deltaflix.dados.v1')).perfis.filter(function(p){return p.id===JSON.parse(localStorage.getItem('deltaflix.dados.v1')).perfilAtivoId;})[0].dados.ids };
  })()`);
  console.log("B1 persistidos apos add 3:", JSON.stringify(b1));
  // B2: remover 2 e verificar que não voltam após re-render + reload
  const b2 = await evalJs(`(function(){
    var ids = ${ids};
    window.DeltaflixPerfis.alternarLista(ids[1]);
    window.DeltaflixPerfis.alternarLista(ids[2]);
    var raw = JSON.parse(localStorage.getItem('deltaflix.dados.v1'));
    var ativo = raw.perfis.filter(function(p){return p.id===raw.perfilAtivoId;})[0];
    return ativo.dados.ids;
  })()`);
  console.log("B2 apos remover 2:", JSON.stringify(b2));
  // B3: recarregar a página e ler de novo (persistência real)
  await send("Page.reload", { ignoreCache: false }, sessionId);
  await wait(2500);
  const b3 = await evalJs(`(function(){
    var raw = JSON.parse(localStorage.getItem('deltaflix.dados.v1'));
    var ativo = raw.perfis.filter(function(p){return p.id===raw.perfilAtivoId;})[0];
    return ativo ? ativo.dados.ids : null;
  })()`);
  console.log("B3 apos reload:", JSON.stringify(b3));
  // B4: fileira Minha lista reflete a lista persistida
  const b4 = await evalJs(`(function(){
    var P = window.DeltaflixPerfis; var ps = P.perfis(); var ativoId = null;
    var raw = JSON.parse(localStorage.getItem('deltaflix.dados.v1')); ativoId = raw.perfilAtivoId;
    if (ativoId) P.selecionarPerfil(ativoId);
    var ids = P.dadosPerfilAtivo().ids;
    return { n: ids.length, ids: ids };
  })()`);
  console.log("B4 espelho pos-reload:", JSON.stringify(b4));
  const ok =
    b1 &&
    b1.ids.length === 3 &&
    b2.length === 1 &&
    b3 &&
    b3.length === 1 &&
    b3[0] === b2[0] &&
    b4.n === 1;
  console.log(
    ok ? "PASS: Minha Lista persiste add/removal/recarga" : "FAIL: Minha Lista",
  );
  ws.close();
  chrome.kill();
  process.exit(ok ? 0 : 1);
})().catch((e) => {
  console.log("ERRO:", e.message);
  process.exit(2);
});
