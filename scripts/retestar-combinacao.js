/* Re-testa apenas a combinação inicio/maximo/1280x720 (regressão da correção do hero). */
const cp = require("child_process");
const os = require("os");
const path = require("path");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const fs = require("fs");
const evidence = path.resolve(
  __dirname,
  "..",
  "docs",
  "evidencias",
  "acessibilidade",
);
(async () => {
  const profile = path.join(os.tmpdir(), "retest-" + Date.now());
  const chrome = cp.spawn(
    chromePath,
    [
      "--headless",
      "--no-sandbox",
      "--disable-gpu",
      "--no-first-run",
      "--remote-debugging-pipe",
      "--window-size=1280,720",
      "--user-data-dir=" + profile,
      "about:blank",
    ],
    { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"] },
  );
  let buffer = Buffer.alloc(0),
    nextId = 0;
  const pending = new Map();
  chrome.stdio[4].on("data", (c) => {
    buffer = Buffer.concat([buffer, c]);
    let at;
    while ((at = buffer.indexOf(0)) >= 0) {
      const raw = buffer.subarray(0, at).toString();
      buffer = buffer.subarray(at + 1);
      if (!raw) continue;
      let m;
      try {
        m = JSON.parse(raw);
      } catch (e) {
        continue;
      }
      if (m.id && pending.has(m.id)) {
        const p = pending.get(m.id);
        pending.delete(m.id);
        m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
      }
    }
  });
  const send = (method, params = {}, s) => {
    const id = ++nextId;
    const payload = { id, method, params };
    if (s) payload.sessionId = s;
    return new Promise((res, rej) => {
      pending.set(id, { resolve: res, reject: rej });
      chrome.stdio[3].write(
        Buffer.concat([Buffer.from(JSON.stringify(payload)), Buffer.from([0])]),
      );
      setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          rej(new Error("timeout"));
        }
      }, 10000);
    });
  };
  const ev = async (s, e) => {
    const r = await send(
      "Runtime.evaluate",
      {
        expression: e,
        returnByValue: true,
        awaitPromise: true,
        userGesture: true,
      },
      s,
    );
    if (r.exceptionDetails)
      throw new Error(
        r.exceptionDetails.exception &&
          r.exceptionDetails.exception.description,
      );
    return r.result.value;
  };
  let t;
  for (let i = 0; i < 30; i++) {
    try {
      t = await send("Target.createTarget", { url: "about:blank" });
      break;
    } catch (e) {
      await wait(200);
    }
  }
  const a = await send("Target.attachToTarget", {
    targetId: t.targetId,
    flatten: true,
  });
  const sid = a.sessionId;
  await send("Page.enable", {}, sid);
  await send("Runtime.enable", {}, sid);
  await send(
    "Emulation.setDeviceMetricsOverride",
    { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false },
    sid,
  );
  await send("Page.navigate", { url: "http://127.0.0.1:8088" }, sid);
  await wait(1200);
  await ev(
    sid,
    "localStorage.setItem('deltaflix.acessibilidade.v1', JSON.stringify({nivel:'maximo'})); true",
  );
  await send("Page.reload", {}, sid);
  await wait(1400);
  await ev(
    sid,
    "document.querySelector('#perfis-grid [data-perfil-selecao]').click(); true",
  );
  await wait(700);
  const metrica = await ev(
    sid,
    "(function(){function overlap(a,b){var top=Math.max(a.top,b.top);var left=Math.max(a.left,b.left);var right=Math.min(a.right,b.right);var bottom=Math.min(a.bottom,b.bottom);return right>left&&bottom>top;}var nav=document.querySelector('.main-nav');var hero=document.querySelector('.hero h1')||document.querySelector('.hero .hero-kicker')||document.querySelector('.hero-copy');if(!nav||!hero){return {sem:false,nav:!!nav,hero:!!hero};}var n=nav.getBoundingClientRect();var h=hero.getBoundingClientRect();return {sobrepostos:overlap(n,h),nav:[Math.round(n.top),Math.round(n.bottom)],hero:[Math.round(h.top),Math.round(h.bottom)],offset:getComputedStyle(document.querySelector('.hero-copy')).top};})()",
  );
  const shot = await send(
    "Page.captureScreenshot",
    { format: "png", captureBeyondViewport: false, fromSurface: true },
    sid,
  );
  fs.writeFileSync(
    path.join(evidence, "inicio-maximo-1280x720-reteste.png"),
    Buffer.from(shot.data, "base64"),
  );
  console.log(JSON.stringify(metrica, null, 1));
  chrome.kill();
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
