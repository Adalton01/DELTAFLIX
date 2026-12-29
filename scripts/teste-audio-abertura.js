/* Teste REAL do áudio de abertura no Chrome headless com autoplay habilitado.
 * Evidência: recurso Audio decodificado (duration), play() resolvido, tempo
 * avançando. Sem autoplay-flag o teste documenta o bloqueio esperado. */
const cp = require("child_process");
const os = require("os");
const path = require("path");
const http = require("http");
const fs = require("fs");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const WebSocket = require("ws");
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
(async () => {
  const profile = path.join(os.tmpdir(), "craudio-" + Date.now());
  const chrome = cp.spawn(
    chromePath,
    [
      "--headless",
      "--no-sandbox",
      "--disable-gpu",
      "--no-first-run",
      "--autoplay-policy=no-user-gesture-required",
      "--remote-debugging-port=0",
      "--window-size=1280,720",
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
      { expression: expr, returnByValue: true, awaitPromise: true },
      sessionId,
    );
    return r.result && r.result.result ? r.result.result.value : undefined;
  }
  // 1) O arquivo é servido com status/MIME corretos?
  const resp = await evalJs(`(async function () {
    var r = await fetch('assets/audio/delta-intro.wav');
    return { status: r.status, mime: r.headers.get('content-type'), bytes: (await r.arrayBuffer()).byteLength };
  })()`);
  console.log("A1 HTTP audio:", JSON.stringify(resp));
  // 2) O elemento decodifica (duration) e o play resolve sem gesture?
  const play = await evalJs(`(async function () {
    try {
      var a = new Audio('assets/audio/delta-intro.wav');
      var out = { ok: false };
      await new Promise(function (res, rej) {
        a.onloadedmetadata = function () { out.duration = a.duration; out.durFinite = isFinite(a.duration); res(); };
        a.onerror = function () { out.erro = 'decode'; rej(); };
        setTimeout(function () { rej(); }, 4000);
      });
      await a.play();
      out.playOk = true;
      await new Promise(function (r2) { setTimeout(r2, 700); });
      out.currentTime = a.currentTime;
      out.paused = a.paused;
      out.ok = out.playOk && out.currentTime > 0 && out.durFinite;
      a.pause();
      return out;
    } catch (e) { return { ok: false, erro: String(e && e.name || e) }; }
  })()`);
  console.log("A2 play sem gesture:", JSON.stringify(play));
  // 3) A intro do app toca o som (flag de sessão)?
  const intro = await evalJs(`(function () {
    return { somTocado: !!window.__deltaIntroSomTocado, unlockAgendado: !!window.__dfSomUnlock, introHidden: document.getElementById('delta-intro').hidden };
  })()`);
  console.log("A3 estado intro:", JSON.stringify(intro));
  ws.close();
  chrome.kill();
  const ok =
    resp &&
    resp.status === 200 &&
    /audio/.test(resp.mime || "") &&
    play &&
    play.ok &&
    play.duration > 2;
  console.log(
    ok
      ? "PASS: audio servido, decodificado e reproduzido com autoplay liberado"
      : "FAIL: audio",
  );
  process.exit(ok ? 0 : 1);
})().catch((e) => {
  console.log("ERRO:", e.message);
  process.exit(2);
});
