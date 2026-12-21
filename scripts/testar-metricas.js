/* Reproduz o detector do teste isolado (com a condicao simplificada de scrollsX)
 * sobre o primeiro card, e compara com o algoritmo corrigido. */
const cp = require("child_process");
const os = require("os");
const path = require("path");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
(async () => {
  const profile = path.join(os.tmpdir(), "alg2-" + Date.now());
  const chrome = cp.spawn(
    chromePath,
    ["--headless","--no-sandbox","--disable-gpu","--no-first-run","--remote-debugging-pipe","--window-size=1024,768","--user-data-dir="+profile,"about:blank"],
    { stdio: ["ignore","ignore","pipe","pipe","pipe"] },
  );
  let buffer = Buffer.alloc(0), nextId = 0; const pending = new Map();
  chrome.stdio[4].on("data", (c) => { buffer = Buffer.concat([buffer, c]); let at; while ((at = buffer.indexOf(0)) >= 0) { const raw = buffer.subarray(0, at).toString(); buffer = buffer.subarray(at + 1); if (!raw) continue; let m; try { m = JSON.parse(raw); } catch (e) { continue; } if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result); } } });
  const send = (method, params = {}, s) => { const id = ++nextId; const payload = { id, method, params }; if (s) payload.sessionId = s; return new Promise((res, rej) => { pending.set(id, { resolve: res, reject: rej }); chrome.stdio[3].write(Buffer.concat([Buffer.from(JSON.stringify(payload)), Buffer.from([0])])); setTimeout(() => { if (pending.has(id)) { pending.delete(id); rej(new Error("timeout")); } }, 10000); }); };
  const ev = async (s, e) => { const r = await send("Runtime.evaluate", { expression: e, returnByValue: true, awaitPromise: true, userGesture: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception && r.exceptionDetails.exception.description); return r.result.value; };
  let t; for (let i = 0; i < 30; i++) { try { t = await send("Target.createTarget", { url: "about:blank" }); break; } catch (e) { await wait(200); } }
  const a = await send("Target.attachToTarget", { targetId: t.targetId, flatten: true }); const sid = a.sessionId;
  await send("Page.enable", {}, sid); await send("Runtime.enable", {}, sid);
  await send("Emulation.setDeviceMetricsOverride", { width: 1024, height: 768, deviceScaleFactor: 1, mobile: false }, sid);
  await send("Page.navigate", { url: "http://127.0.0.1:8088" }, sid);
  await wait(1200);
  await ev(sid, "localStorage.setItem('deltaflix.acessibilidade.v1', JSON.stringify({nivel:'maximo'})); true");
  await send("Page.reload", {}, sid); await wait(1500);
  await ev(sid, "document.querySelector('#perfis-grid [data-perfil-selecao]').click(); true"); await wait(700);
  const res = await ev(sid, "(function(){var el=document.querySelector('.poster-card');var r=el.getBoundingClientRect();var sim=[];var p=el.parentElement;while(p&&p!==document.body&&p!==document.documentElement){var ps=getComputedStyle(p);var clipsX=/(hidden|clip)/.test(ps.overflowX);var scrollsX=/(auto|scroll)/.test(ps.overflowX);if(clipsX||scrollsX){var left=p.getBoundingClientRect().left;var right=left+p.clientWidth;sim.push({cls:(typeof p.className==='string'?p.className.split(' ')[0]:''),clipsX:clipsX,scrollsX:scrollsX,area:[Math.round(left),Math.round(right)],card:[Math.round(r.left),Math.round(r.right)],outX:((!scrollsX)&&(clipsX&&(r.left<left-1||r.right>right+1)))});}p=p.parentElement;}return {card:[Math.round(r.left),Math.round(r.right)],passos:sim};})()");
  console.log(JSON.stringify(res, null, 1));
  chrome.kill();
})().catch(e => { console.error(e.stack); process.exit(1); });
