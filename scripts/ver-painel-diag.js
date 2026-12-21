/* Verifica se o painel de diagnóstico aparece e envia teclas, capturando o texto. */
const cp = require("child_process");
const os = require("os");
const path = require("path");
const fs = require("fs");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
(async () => {
  const profile = path.join(os.tmpdir(), "diagv-" + Date.now());
  const chrome = cp.spawn(
    chromePath,
    [
      "--headless",
      "--no-sandbox",
      "--disable-gpu",
      "--no-first-run",
      "--remote-debugging-pipe",
      "--window-size=1280,800",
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
    { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false },
    sid,
  );
  await send("Page.navigate", { url: "http://127.0.0.1:8088" }, sid);
  await wait(1500);
  const existe = await ev(
    sid,
    "(function(){var p=document.getElementById('diag-painel');if(!p)return {existe:false};var r=p.getBoundingClientRect();return {existe:true,texto:p.textContent,w:Math.round(r.width),h:Math.round(r.height),top:Math.round(r.top),left:Math.round(r.left)};})()",
  );
  await ev(
    sid,
    "document.querySelector('#perfis-grid [data-perfil-selecao]').click(); true",
  );
  await wait(500);
  await send(
    "Input.dispatchKeyEvent",
    {
      type: "keyDown",
      key: "ArrowDown",
      windowsVirtualKeyCode: 40,
      nativeVirtualKeyCode: 40,
    },
    sid,
  );
  await send(
    "Input.dispatchKeyEvent",
    {
      type: "keyUp",
      key: "ArrowDown",
      windowsVirtualKeyCode: 40,
      nativeVirtualKeyCode: 40,
    },
    sid,
  );
  await wait(300);
  const textoApos = await ev(
    sid,
    "document.getElementById('diag-painel')?document.getElementById('diag-painel').textContent:'sem painel'",
  );
  console.log(JSON.stringify({ existe, textoApos }, null, 1));
  chrome.kill();
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
