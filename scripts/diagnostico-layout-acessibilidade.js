const cp = require("child_process");

const chrome = cp.spawn(
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  [
    "--headless", "--no-sandbox", "--disable-gpu", "--no-first-run",
    "--remote-debugging-pipe",
    "--user-data-dir=" + require("path").join(require("os").tmpdir(), "deltaflix-layout-diagnostico"),
    "about:blank"
  ],
  { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"] }
);

let buffer = Buffer.alloc(0);
let id = 0;
const pending = new Map();

chrome.stdio[4].on("data", chunk => {
  buffer = Buffer.concat([buffer, chunk]);
  let pos;
  while ((pos = buffer.indexOf(0)) >= 0) {
    const raw = buffer.subarray(0, pos).toString();
    buffer = buffer.subarray(pos + 1);
    if (!raw) continue;
    let msg;
    try { msg = JSON.parse(raw); } catch { continue; }
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? p.reject(new Error(msg.error.message)) : p.resolve(msg.result);
    }
  }
});

function send(method, params = {}, sessionId) {
  const requestId = ++id;
  const payload = { id: requestId, method, params };
  if (sessionId) payload.sessionId = sessionId;
  return new Promise((resolve, reject) => {
    pending.set(requestId, { resolve, reject });
    chrome.stdio[3].write(Buffer.concat([
      Buffer.from(JSON.stringify(payload)), Buffer.from([0])
    ]));
    setTimeout(() => {
      if (pending.has(requestId)) {
        pending.delete(requestId);
        reject(new Error("Tempo esgotado: " + method));
      }
    }, 15000);
  });
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function evaluate(session, expression) {
  const r = await send("Runtime.evaluate", {
    expression, returnByValue: true, awaitPromise: true
  }, session);
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
}

(async () => {
  try {
    await send("Target.createTarget", { url: "about:blank" });
    const targets = await send("Target.getTargets");
    const target = targets.targetInfos.find(t => t.type === "page");
    const attached = await send("Target.attachToTarget", {
      targetId: target.targetId, flatten: true
    });
    const sid = attached.sessionId;

    await send("Page.enable", {}, sid);
    await send("Runtime.enable", {}, sid);
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1024, height: 768, deviceScaleFactor: 1, mobile: false
    }, sid);
    await send("Page.navigate", { url: "http://127.0.0.1:8088" }, sid);
    await wait(1800);

    const profile = await evaluate(sid,
      "!!document.querySelector('#perfis-grid [data-perfil-selecao]')"
    );
    if (profile) {
      await evaluate(sid,
        "document.querySelector('#perfis-grid [data-perfil-selecao]').click(); true"
      );
      await wait(500);
    }

    await evaluate(sid, `
      (() => {
        const b = document.getElementById('nav-configuracoes');
        if (b) b.click();
        const s = document.getElementById('accessibility-font-size');
        if (s) {
          s.value = 'maximo';
          s.dispatchEvent(new Event('change', { bubbles: true }));
        }
        const h = document.getElementById('nav-home');
        if (h) h.click();
        return true;
      })()
    `);
    await wait(500);

    const data = await evaluate(sid, `
      (() => {
        const selectors = [
          '.hero', '.hero-copy', '#hero-title', '.hero-description',
          '.hero-meta', '.hero-actions', '.action-primary',
          '.action-secondary', '.collection-section', '.section-heading',
          '#collection-title', '.poster-row-wrap', '.poster-row',
          '.poster-card', '.poster-row-arrow-right'
        ];

        return selectors.map(selector => {
          const elements = [...document.querySelectorAll(selector)]
            .filter(el => {
              const r = el.getBoundingClientRect();
              return r.width > 0 && r.height > 0 &&
                getComputedStyle(el).display !== 'none';
            });

          return {
            selector,
            items: elements.slice(0, 12).map(el => {
              const r = el.getBoundingClientRect();
              const s = getComputedStyle(el);
              return {
                id: el.id,
                className: typeof el.className === 'string' ? el.className : '',
                text: (el.innerText || '').trim().replace(/\\s+/g, ' ').slice(0, 65),
                x: Math.round(r.x * 10) / 10,
                y: Math.round(r.y * 10) / 10,
                right: Math.round(r.right * 10) / 10,
                bottom: Math.round(r.bottom * 10) / 10,
                width: Math.round(r.width * 10) / 10,
                height: Math.round(r.height * 10) / 10,
                fontSize: s.fontSize,
                lineHeight: s.lineHeight,
                overflowX: s.overflowX,
                overflowY: s.overflowY
              };
            })
          };
        });
      })()
    `);

    console.log(JSON.stringify(data, null, 2));
  } catch (error) {
    console.error(error.stack || error);
    process.exitCode = 1;
  } finally {
    try { chrome.kill(); } catch {}
  }
})();
