const cp = require("child_process");
const path = require("path");
const os = require("os");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
(async () => {
  const profile = path.join(os.tmpdir(), "dbg-" + Date.now());
  const chrome = cp.spawn(
    chromePath,
    [
      "--headless",
      "--no-sandbox",
      "--disable-gpu",
      "--no-first-run",
      "--remote-debugging-pipe",
      "--window-size=1920,1080",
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
          rej(new Error("timeout " + method));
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
        (r.exceptionDetails.exception &&
          r.exceptionDetails.exception.description) ||
          "fail",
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
    { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false },
    sid,
  );
  await send("Page.navigate", { url: "http://127.0.0.1:8088" }, sid);
  await wait(1500);
  console.log(
    "P0",
    JSON.stringify(
      await ev(
        sid,
        "({perfis:!document.getElementById('tela-perfis').hidden,inicio:!document.getElementById('inicio').hidden})",
      ),
    ),
  );
  console.log(
    "P1",
    JSON.stringify(
      await ev(
        sid,
        "(function(){var b=document.querySelector('#perfis-grid [data-perfil-selecao]');b.click();return {inicio:!document.getElementById('inicio').hidden};})()",
      ),
    ),
  );
  await wait(500);
  console.log(
    "P2",
    JSON.stringify(
      await ev(
        sid,
        "({inicio:!document.getElementById('inicio').hidden,active:document.activeElement.id||document.activeElement.className})",
      ),
    ),
  );
  console.log(
    "P3",
    JSON.stringify(
      await ev(
        sid,
        "(function(){var el=document.getElementById('nav-configuracoes');if(!el)return {el:false};var ev2=document.createEvent('MouseEvents');ev2.initMouseEvent('click',true,true,window,0,0,0,0,0,false,false,false,false,0,null);el.dispatchEvent(ev2);return {el:true,tela:!document.getElementById('tela-configuracoes').hidden,inicio:!document.getElementById('inicio').hidden};})()",
      ),
    ),
  );
  await wait(400);
  console.log(
    "P4",
    JSON.stringify(
      await ev(
        sid,
        "({tela:!document.getElementById('tela-configuracoes').hidden,inicio:!document.getElementById('inicio').hidden,btn:!!document.querySelector(\"#tela-configuracoes [data-action='abrir-parental']\")})",
      ),
    ),
  );
  console.log(
    "P5",
    JSON.stringify(
      await ev(
        sid,
        "(function(){var b=document.querySelector(\"#tela-configuracoes [data-action='abrir-parental']\");if(!b)return {btn:false};b.click();return {btn:true,parental:!document.getElementById('tela-parental').hidden};})()",
      ),
    ),
  );
  await wait(500);
  console.log(
    "P6",
    JSON.stringify(
      await ev(
        sid,
        "({parental:!document.getElementById('tela-parental').hidden,status:document.getElementById('parental-status').textContent,setup:!document.getElementById('parental-setup').hidden,avatars:document.querySelectorAll('.parental-profile-avatar').length})",
      ),
    ),
  );
  chrome.kill();
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
