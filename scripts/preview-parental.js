/* Prévia da tela parental + responsividade: abre http://127.0.0.1:8088 (servidor local),
 * navega até Configurações → Controle parental, testa PIN incorreto, captura telas em
 * vários tamanhos/zooms e grava docs/evidencias/parental-responsividade-relatorio.json. */
const cp = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");
const root = path.resolve(__dirname, "..");
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const evidence = path.join(root, "docs", "evidencias");
function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
const BASE = "http://127.0.0.1:8088";

async function withChrome(fn) {
  const profile = path.join(os.tmpdir(), "deltaflix-parental-" + Date.now());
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
  chrome.stdio[4].on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    let at;
    while ((at = buffer.indexOf(0)) >= 0) {
      const raw = buffer.subarray(0, at).toString();
      buffer = buffer.subarray(at + 1);
      if (!raw) continue;
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch (e) {
        continue;
      }
      if (msg.id && pending.has(msg.id)) {
        const item = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) item.reject(new Error(msg.error.message));
        else item.resolve(msg.result);
      }
    }
  });
  function send(method, params = {}, sessionId) {
    const id = ++nextId;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((res, rej) => {
      pending.set(id, { resolve: res, reject: rej });
      chrome.stdio[3].write(
        Buffer.concat([Buffer.from(JSON.stringify(payload)), Buffer.from([0])]),
      );
      setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          rej(new Error("CDP timeout " + method));
        }
      }, 10000);
    });
  }
  async function evaluate(session, expression) {
    const response = await send(
      "Runtime.evaluate",
      {
        expression,
        returnByValue: true,
        awaitPromise: true,
        userGesture: true,
      },
      session,
    );
    if (response.exceptionDetails)
      throw new Error(
        (response.exceptionDetails.exception &&
          response.exceptionDetails.exception.description) ||
          response.exceptionDetails.text,
      );
    return response.result.value;
  }
  async function screenshot(session, name) {
    const shot = await send(
      "Page.captureScreenshot",
      { format: "png", captureBeyondViewport: false, fromSurface: true },
      session,
    );
    fs.writeFileSync(
      path.join(evidence, name),
      Buffer.from(shot.data, "base64"),
    );
  }
  async function key(session, code, keyName) {
    await send(
      "Input.dispatchKeyEvent",
      {
        type: "keyDown",
        key: keyName,
        code: keyName,
        windowsVirtualKeyCode: code,
        nativeVirtualKeyCode: code,
      },
      session,
    );
    await send(
      "Input.dispatchKeyEvent",
      {
        type: "keyUp",
        key: keyName,
        code: keyName,
        windowsVirtualKeyCode: code,
        nativeVirtualKeyCode: code,
      },
      session,
    );
  }
  try {
    let target;
    for (let i = 0; i < 30; i++) {
      try {
        target = await send("Target.createTarget", { url: "about:blank" });
        break;
      } catch (e) {
        await wait(200);
      }
    }
    const attached = await send("Target.attachToTarget", {
      targetId: target.targetId,
      flatten: true,
    });
    await fn({
      send,
      evaluate,
      screenshot,
      key,
      sid: attached.sessionId,
      wait,
    });
  } finally {
    try {
      chrome.kill();
    } catch (e) {}
  }
}

(async function () {
  const results = {
    generatedAt: new Date().toISOString(),
    base: BASE,
    parental: {},
    responsividade: [],
  };
  await withChrome(async ({ send, evaluate, screenshot, key, sid, wait }) => {
    await send("Page.enable", {}, sid);
    await send("Runtime.enable", {}, sid);
    await send(
      "Emulation.setDeviceMetricsOverride",
      { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false },
      sid,
    );
    await send("Page.navigate", { url: BASE }, sid);
    await wait(1400);
    await evaluate(
      sid,
      "document.querySelector('#perfis-grid [data-perfil-selecao]').click(); true",
    );
    await wait(500);

    /* Navega até Controle parental: menu → Configurações → botão Controle parental. */
    const configAberta = await evaluate(
      sid,
      "(function(){var el=document.getElementById('nav-configuracoes');el.click();return !document.getElementById('tela-configuracoes').hidden;})()",
    );
    await wait(500);
    if (!configAberta) {
      throw new Error("Nao conseguiu abrir Configuracoes pelo menu");
    }
    const parentalAberta = await evaluate(
      sid,
      "(function(){document.querySelector(\"#tela-configuracoes [data-action='abrir-parental']\").click();return !document.getElementById('tela-parental').hidden;})()",
    );
    await wait(600);
    if (!parentalAberta) {
      throw new Error("Nao conseguiu abrir a tela parental");
    }

    /* Estado no Chrome: diagnóstico deve explicar KeyManager ausente fora da TV. */
    results.parental.chromeEstado = await evaluate(
      sid,
      "(function(){var s=document.getElementById('parental-status');var setup=!document.getElementById('parental-setup').hidden;var list=document.getElementById('parental-profile-list');return {status:s?s.textContent:null,setupVisivel:setup,avatares:list?list.querySelectorAll('.parental-profile-avatar').length:-1,nomes:Array.prototype.map.call(list?list.querySelectorAll('.parental-profile-name'):[],function(n){return n.textContent;}),estados:Array.prototype.map.call(list?list.querySelectorAll('.parental-profile-state'):[],function(n){return n.textContent;})};})()",
    );
    await screenshot(sid, "parental-chrome-diagnostico-1920x1080.png");

    /* Tentativa real de configurar PIN no Chrome deve falhar com mensagem segura. */
    await evaluate(
      sid,
      "document.getElementById('parental-pin-new').value='135790';document.getElementById('parental-pin-confirm').value='135790';true",
    );
    await evaluate(
      sid,
      "document.querySelector(\"[data-action='parental-create-pin']\").click(); true",
    );
    await wait(900);
    results.parental.chromeTentativaPin = await evaluate(
      sid,
      "document.getElementById('parental-status').textContent",
    );
    await screenshot(sid, "parental-chrome-pin-recusado-1920x1080.png");

    /* Responsividade: várias janelas e zooms, checagem de overflow horizontal e cortes. */
    const configs = [
      { name: "1024x768", w: 1024, h: 768, zoom: 1 },
      { name: "1280x720", w: 1280, h: 720, zoom: 1 },
      { name: "1920x1080", w: 1920, h: 1080, zoom: 1 },
      { name: "1920x1080-zoom125", w: 1920, h: 1080, zoom: 1.25 },
      { name: "2560x1440-zoom085", w: 2560, h: 1440, zoom: 0.85 },
    ];
    for (const c of configs) {
      await send(
        "Emulation.setDeviceMetricsOverride",
        { width: c.w, height: c.h, deviceScaleFactor: 1, mobile: false },
        sid,
      );
      await send(
        "Emulation.setPageScaleFactor",
        { pageScaleFactor: c.zoom },
        sid,
      );
      await evaluate(
        sid,
        "document.getElementById('tela-parental').hidden=true;document.getElementById('inicio').hidden=false;true",
      );
      await wait(350);
      const overflow = await evaluate(
        sid,
        "(function(){var d=document.documentElement;var bad=[];var cards=document.querySelectorAll('#rows-container .poster-card');var sample=Array.prototype.slice.call(cards,0,20);for(var i=0;i<sample.length;i++){var r=sample[i].getBoundingClientRect();if(r.width<10||r.height<10){bad.push(sample[i].getAttribute('data-title'));}}return {scrollW:d.scrollWidth,clientW:d.clientWidth,scrollH:d.scrollHeight,clientH:d.clientHeight,cardsQuebrados:bad.slice(0,5),logoSobreMenu:(function(){var brand=document.querySelector('.brand-name');var primeiro=document.querySelector('.main-nav .nav-link');if(!brand||!primeiro){return false;}var b=brand.getBoundingClientRect();var p=primeiro.getBoundingClientRect();var mesmaLinha=b.top<p.bottom-2&&p.top<b.bottom-2;return mesmaLinha&&b.right>p.left+1;})()};})()",
      );
      await screenshot(sid, "responsivo-inicio-" + c.name + ".png");
      await evaluate(
        sid,
        "document.getElementById('inicio').hidden=true;document.getElementById('tela-parental').hidden=false;true",
      );
      await wait(350);
      const parental = await evaluate(
        sid,
        "(function(){var bad=[];var els=document.querySelectorAll('#tela-parental .parental-profile-row, #tela-parental .action-button, #tela-parental label');for(var i=0;i<els.length;i++){var r=els[i].getBoundingClientRect();if(r.width<10&&r.height>0){bad.push(els[i].className);} }var st=document.getElementById('parental-status');var r2=st.getBoundingClientRect();return {statusVisivel:r2.height>0,statusLargura:r2.width,statusTexto:st.textContent.slice(0,80),elementosQuebrados:bad.slice(0,5),scrollW:document.documentElement.scrollWidth,clientW:document.documentElement.clientWidth};})()",
      );
      await screenshot(sid, "responsivo-parental-" + c.name + ".png");
      results.responsividade.push({
        config: c,
        inicio: overflow,
        parental: parental,
      });
    }
  });
  fs.writeFileSync(
    path.join(evidence, "parental-responsividade-relatorio.json"),
    JSON.stringify(results, null, 2),
    "utf8",
  );
  console.log(JSON.stringify(results, null, 2));
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
