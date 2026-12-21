/* Validação visual: tela inicial (cartazes/fileiras) e tela de configuração IPTV
 * (não deve mostrar conteúdo). Salva capturas em docs/evidencias/correcoes-iptv/. */
const cp = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const root = path.resolve(__dirname, "..");
const evidence = path.join(root, "docs", "evidencias", "correcoes-iptv");
fs.mkdirSync(evidence, { recursive: true });
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
(async () => {
  const profile = path.join(os.tmpdir(), "iptv-val-" + Date.now());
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
          r.exceptionDetails.text,
      );
    return r.result.value;
  };
  async function shot(name) {
    const s = await send(
      "Page.captureScreenshot",
      { format: "png", captureBeyondViewport: false, fromSurface: true },
      sid,
    );
    fs.writeFileSync(path.join(evidence, name), Buffer.from(s.data, "base64"));
  }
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
  await ev(
    sid,
    "document.querySelector('#perfis-grid [data-perfil-selecao]').click(); true",
  );
  await wait(600);

  /* Tela inicial */
  const home = await ev(
    sid,
    "(function(){var rows=document.querySelectorAll('#rows-container .catalog-row');return {fileiras:rows.length, titulos:Array.prototype.map.call(document.querySelectorAll('.row-title'),function(n){return n.textContent.trim();}).slice(0,6), hero:document.getElementById('hero-title').textContent};})()",
  );
  await shot("home-1920.png");

  /* Configuração IPTV: não deve mostrar canais/categorias/cards */
  await ev(
    sid,
    "(function(){var el=document.getElementById('nav-iptv');if(el){el.click();return true;}return false;})()",
  );
  await wait(600);
  const iptv = await ev(
    sid,
    "(function(){var tela=document.getElementById('tela-iptv');var visivel=tela&&!tela.hidden;var canais=document.getElementById('iptv-canais');var cats=document.getElementById('iptv-categorias');var vod=document.getElementById('iptv-catalogo-vod');var importacao=document.getElementById('iptv-importacao-secao');return {telaVisivel:visivel, canaisVazios:!canais||canais.children.length===0, categoriasVazias:!cats||cats.children.length===0, vodVazio:!vod||vod.children.length===0, importacaoOculta:!importacao||importacao.hidden, status:(document.getElementById('iptv-status')||{}).textContent};})()",
  );
  await shot("config-iptv-1920.png");

  console.log(JSON.stringify({ home, iptv }, null, 1));
  chrome.kill();
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
