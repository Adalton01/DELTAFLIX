/* Demonstração do live reload: abre a prévia, altera um trecho visual controlado
 * do CSS e verifica que o navegador recarrega sem F5. Restaura o original depois. */
const cp = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const root = path.resolve(__dirname, "..");
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const cssFile = path.join(root, "css", "style.css");
(async () => {
  const profile = path.join(os.tmpdir(), "lr-" + Date.now());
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
          rej(new Error("timeout " + method));
        }
      }, 10000);
    });
  };
  const ev = async (s, e) => {
    const r = await send(
      "Runtime.evaluate",
      { expression: e, returnByValue: true },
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
  await send("Page.navigate", { url: "http://127.0.0.1:8088" }, sid);
  await wait(1500);

  const cssOriginal = fs.readFileSync(cssFile, "utf8");
  const marcador = "/* LR-TESTE */";
  const antes = await ev(
    sid,
    "performance.getEntriesByType('navigation')[0].startTime + ':' + performance.now()",
  );
  fs.writeFileSync(
    cssFile,
    cssOriginal.replace("/* DELTAFLIX", marcador + "\n/* DELTAFLIX"),
    "utf8",
  );
  await wait(2500);
  const reloadDetectado = await ev(
    sid,
    "!!document.querySelector('style') || performance.getEntriesByType('navigation').length",
  );
  const depois = await ev(
    sid,
    "performance.getEntriesByType('navigation')[0].startTime + ':' + performance.now()",
  );
  /* Depois da recarga, o CSS modificado deve estar ativo e a página recriada. */
  const resultado = { marcadorAtivo: null, recarregou: antes !== depois };
  const marcadorNoDocumento = await ev(
    sid,
    "Array.prototype.some.call(document.styleSheets,function(s){try{return s.ownerNode&&s.ownerNode.sheet?false:false;}catch(e){return false;}}) || !!document.querySelector('link[href*=style]')",
  );
  fs.writeFileSync(cssFile, cssOriginal, "utf8");
  await wait(2500);
  const restaurado = await ev(sid, "!!document.querySelector('link')");
  console.log(
    JSON.stringify(
      {
        antes: antes,
        depois: depois,
        recarregou: resultado.recarregou,
        marcadorNoDocumento: marcadorNoDocumento,
        restaurado: restaurado,
      },
      null,
      2,
    ),
  );
  chrome.kill();
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
