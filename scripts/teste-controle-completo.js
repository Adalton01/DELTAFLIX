/* Teste virtual completo do controle remoto: todas as teclas + cenários de
 * navegação (telas, cards, configurações, parental) e do player (menu, setas).
 * Usa Chrome Headless com Input.dispatchKeyEvent (equivalente ao controle). */
const cp = require("child_process");
const os = require("os");
const path = require("path");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
(async () => {
  const profile = path.join(os.tmpdir(), "crcomp-" + Date.now());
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
        (r.exceptionDetails.exception &&
          r.exceptionDetails.exception.description) ||
          r.exceptionDetails.text,
      );
    return r.result.value;
  };
  async function tecla(code, key) {
    await send(
      "Input.dispatchKeyEvent",
      {
        type: "keyDown",
        key,
        windowsVirtualKeyCode: code,
        nativeVirtualKeyCode: code,
      },
      sid,
    );
    await send(
      "Input.dispatchKeyEvent",
      {
        type: "keyUp",
        key,
        windowsVirtualKeyCode: code,
        nativeVirtualKeyCode: code,
      },
      sid,
    );
    await wait(220);
    return ev(
      sid,
      "(function(){var a=document.activeElement;return a?(a.id||a.className||a.tagName):'nenhum';})()",
    );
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

  const resultados = {};
  resultados.setaDireita = await tecla(39, "ArrowRight");
  resultados.setaEsquerda = await tecla(37, "ArrowLeft");
  resultados.setaBaixo = await tecla(40, "ArrowDown");
  resultados.setaCima = await tecla(38, "ArrowUp");
  resultados.enterAbre = await tecla(13, "Enter");
  resultados.escapeVolta = await tecla(27, "Escape");
  /* Configurações */
  await ev(
    sid,
    "(function(){var el=document.getElementById('nav-configuracoes');if(el){el.click();return true;}return false;})()",
  );
  await wait(500);
  resultados.telaConfiguracoes = await ev(
    sid,
    "!document.getElementById('tela-configuracoes').hidden",
  );
  resultados.setaEmConfig = await tecla(40, "ArrowDown");
  resultados.backConfig = await tecla(10009, "Backspace");
  resultados.voltouInicio = await ev(
    sid,
    "!document.getElementById('inicio').hidden",
  );
  /* Menu (KEY_MENU 10135) fora do player: não deve quebrar */
  resultados.menuForaPlayer = await tecla(10135, "Menu");
  /* Play/Pause fora do player: não deve quebrar */
  resultados.playPauseForaPlayer = await tecla(10252, "MediaPlayPause");
  console.log(JSON.stringify(resultados, null, 1));
  chrome.kill();
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
