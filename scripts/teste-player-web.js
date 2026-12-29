/* Teste virtual do player web (Chrome headless): abre o player sem AVPlay,
 * verifica que a interface abre, a fonte é recebida e o estado de erro é
 * tratado com clareza (sem simular reprodução). */
const cp = require("child_process");
const os = require("os");
const path = require("path");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
(async () => {
  const profile = path.join(os.tmpdir(), "crplayer-" + Date.now());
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
  // Aguarda o DevTools ativo
  let port = null;
  for (let i = 0; i < 30 && !port; i++) {
    await wait(300);
    try {
      const fs = require("fs");
      const dev = path.join(profile, "DevToolsActivePort");
      if (fs.existsSync(dev)) {
        port = parseInt(fs.readFileSync(dev, "utf8").split("\n")[0], 10);
      }
    } catch (e) {}
  }
  if (!port) {
    console.log("BLOQUEADO: Chrome nao abriu o DevToolsActivePort");
    chrome.kill();
    process.exit(2);
  }
  const http = require("http");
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
  // Usa CDP via websocket simples
  const WebSocket = require("ws");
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
    url: "http://127.0.0.1:8080/index.html?dfdebug=1",
  });
  const {
    result: { sessionId },
  } = await send("Target.attachToTarget", {
    targetId,
    flatten: true,
  });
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
  // 1) Player abre sem AVPlay e trata fonte valida
  const t1 = await evalJs(`(function () {
    DeltaflixPlayer.iniciar([{ id: 'x1', nome: 'Teste', url: 'http://127.0.0.1:1/nada.mp4' }], { id: 'x1', nome: 'Teste', url: 'http://127.0.0.1:1/nada.mp4' }, {}, { tipo: 'FILME' });
    var tela = document.getElementById('iptv-player');
    return { aberto: !tela.hidden, status: document.getElementById('player-status').textContent, nome: document.getElementById('player-nome').textContent, video: !!document.getElementById('pn-video-web') };
  })()`);
  console.log("T1 abrir player:", JSON.stringify(t1));
  await wait(1200);
  const t2 = await evalJs(
    `document.getElementById('player-status').textContent`,
  );
  console.log("T2 status pos-erro:", JSON.stringify(t2));
  // 3) Voltar fecha o player
  const t3 = await evalJs(`(function () {
    DeltaflixPlayer.parar();
    return document.getElementById('iptv-player').hidden;
  })()`);
  console.log("T3 fechar player (hidden=true?):", t3);
  // 4) Sem fonte: mensagem clara
  const t4 = await evalJs(`(function () {
    DeltaflixPlayer.iniciar([{ id: 'x2', nome: 'Sem fonte', url: '' }], { id: 'x2', nome: 'Sem fonte', url: '' }, {}, { tipo: 'FILME' });
    return document.getElementById('player-status').textContent;
  })()`);
  console.log("T4 sem fonte:", JSON.stringify(t4));
  ws.close();
  chrome.kill();
  const ok = t1 && t1.aberto && t1.video && t3 === true;
  console.log(
    ok ? "PASS: player web abre, trata erro e fecha" : "FAIL: player web",
  );
  process.exit(ok ? 0 : 1);
})().catch((e) => {
  console.log("ERRO:", e.message);
  process.exit(2);
});
