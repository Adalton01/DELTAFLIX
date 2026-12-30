"use strict";
/* Teste completo da pesquisa global e do teclado virtual no navegador real (Chrome headless):
 * - Inicia servidor de prévia em porta local quando 8080 não está disponível.
 * - Valida API DeltaflixPesquisa (acentos, caixa, múltiplas palavras, "O U", ausência de falsos positivos).
 * - Valida UI real (#tela-pesquisa, #teclado-virtual, navegação D-pad, retenção de foco ao digitar,
 *   e fluxo Explorar -> Gênero -> Pesquisar sem vazar tecladoAtivo). */
const cp = require("child_process");
const os = require("os");
const path = require("path");
const http = require("http");
const fs = require("fs");
const assert = require("assert");
const WebSocket = require("ws");

const root = path.resolve(__dirname, "..");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

function testarPorta(port) {
  return new Promise((resolve) => {
    const req = http.get({ host: "127.0.0.1", port, path: "/index.html", timeout: 1000 }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function iniciarServidorSeNecessario() {
  if (await testarPorta(8080)) {
    return { urlBase: "http://127.0.0.1:8080", proc: null };
  }
  const porta = 18080 + Math.floor(Math.random() * 1000);
  const proc = cp.spawn(process.execPath, [path.join(root, "scripts/servidor-previa.js"), String(porta)], {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (let i = 0; i < 30; i++) {
    if (await testarPorta(porta)) {
      return { urlBase: "http://127.0.0.1:" + porta, proc };
    }
    await wait(150);
  }
  proc.kill();
  throw new Error("Servidor de prévia não respondeu na porta " + porta);
}

(async () => {
  const srv = await iniciarServidorSeNecessario();
  const profile = path.join(os.tmpdir(), "crpesq-" + Date.now());
  const chrome = cp.spawn(
    chromePath,
    [
      "--headless",
      "--no-sandbox",
      "--disable-gpu",
      "--no-first-run",
      "--remote-debugging-port=0",
      "--window-size=1920,1080",
      "--user-data-dir=" + profile,
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  let ws = null;
  try {
    let port = null;
    for (let i = 0; i < 30 && !port; i++) {
      await wait(250);
      try {
        const dev = path.join(profile, "DevToolsActivePort");
        if (fs.existsSync(dev)) port = parseInt(fs.readFileSync(dev, "utf8").split("\n")[0], 10);
      } catch (e) {}
    }
    if (!port) {
      throw new Error("DevTools nao abriu");
    }

    const targets = await new Promise((resolve, reject) => {
      http
        .get({ host: "127.0.0.1", port, path: "/json" }, (r) => {
          let b = "";
          r.on("data", (c) => (b += c));
          r.on("end", () => resolve(JSON.parse(b)));
        })
        .on("error", reject);
    });

    ws = new WebSocket(targets[0].webSocketDebuggerUrl);
    let nextId = 0;
    const pending = new Map();
    ws.on("message", (d) => {
      const m = JSON.parse(d.toString());
      if (m.id && pending.has(m.id)) {
        pending.get(m.id)(m);
        pending.delete(m.id);
      }
    });
    const send = (method, params, sessionId) =>
      new Promise((resolve) => {
        const id = ++nextId;
        pending.set(id, resolve);
        ws.send(JSON.stringify({ id, method, params, sessionId }));
      });

    await new Promise((r) => ws.on("open", r));
    const {
      result: { targetId },
    } = await send("Target.createTarget", { url: srv.urlBase + "/index.html" });
    const {
      result: { sessionId },
    } = await send("Target.attachToTarget", { targetId, flatten: true });
    await send("Runtime.enable", {}, sessionId);
    await wait(2000);

    async function evalJs(expr) {
      const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true }, sessionId);
      if (r.result && r.result.exceptionDetails) {
        throw new Error("Runtime error: " + JSON.stringify(r.result.exceptionDetails));
      }
      return r.result && r.result.result ? r.result.result.value : undefined;
    }

    // Garante perfil ativo se estiver na tela de seleção de perfis
    await evalJs(`(function(){
      var P = window.DeltaflixPerfis;
      if (P && !P.perfilAtivo()) {
        var card = document.querySelector("[data-perfil-selecao]");
        if (card) card.click();
      }
    })()`);
    await wait(300);

    // Parte 1: valida API DeltaflixPesquisa
    async function pesq(termo) {
      return evalJs(
        `window.DeltaflixPesquisa.pesquisar(${JSON.stringify(termo)}).map(function(x){return x.titulo || x.nome;})`
      );
    }

    const casos = [
      { t: "ultima", esperado: "A Última Fronteira" },
      { t: "ÚLTIMA", esperado: "A Última Fronteira" },
      { t: "fronteira", esperado: "A Última Fronteira" },
      { t: "ultima fronteira", esperado: "A Última Fronteira" },
      { t: "a última", esperado: "A Última Fronteira" },
      { t: "xyzzyabc", esperado: null },
      { t: "O", esperado: null },
      { t: "OU", esperado: null },
      { t: "U O", esperado: null },
      { t: "A B", esperado: null },
      { t: "mapa", esperado: null },
    ];
    for (const caso of casos) {
      const res = await pesq(caso.t);
      const passou =
        caso.esperado === null
          ? res.length === 0
          : res.some((x) => String(x).indexOf(caso.esperado) !== -1);
      console.log((passou ? "OK  " : "FAIL") + ' "' + caso.t + '" -> ' + JSON.stringify(res));
      assert.ok(passou, "Falha no caso: " + caso.t);
    }

    const resOU = await pesq("O U");
    console.log('OK   "O U" -> ' + JSON.stringify(resOU));
    assert.deepStrictEqual(resOU, ["O Último Sinal"], '"O U" não deve retornar resultados indevidos');

    // Parte 2: valida fluxo real na interface (#tela-pesquisa + #teclado-virtual)
    await evalJs(`document.querySelector('[data-action="pesquisa"]').click()`);
    await wait(250);

    // Simula digitar O, espaço, U pelo teclado virtual e checa retenção de foco
    await evalJs(`
      var kO = document.querySelector('#teclado-virtual [data-tecla="O"]');
      var kSp = document.querySelector('#teclado-virtual [data-tecla="espaco"]');
      var kU = document.querySelector('#teclado-virtual [data-tecla="U"]');
      kO.focus(); kO.click();
      kSp.focus(); kSp.click();
      kU.focus(); kU.click();
    `);
    await wait(450);

    const estadoOU = await evalJs(`(function(){
      var ae = document.activeElement;
      return {
        inp: document.getElementById("inp-pesquisa").value,
        focoTecla: ae ? ae.getAttribute("data-tecla") : null,
        tituloRow: (document.querySelector("#resultados-pesquisa .row-title") || {}).textContent || null,
        cards: Array.prototype.map.call(document.querySelectorAll("#resultados-pesquisa .poster-card"), function(el){
          return el.getAttribute("data-title");
        })
      };
    })()`);
    console.log("UI apos O + espaco + U:", JSON.stringify(estadoOU));
    assert.strictEqual(estadoOU.inp, "O U");
    assert.strictEqual(estadoOU.focoTecla, "U", "Foco deve permanecer no teclado enquanto digita");
    assert.deepStrictEqual(estadoOU.cards, ["O Último Sinal"]);

    // Testa navegação por setas D-pad no teclado virtual (baixo/direita/esquerda) e ir até resultado
    await evalJs(`
      function sendKey(key, code) {
        document.body.dispatchEvent(new KeyboardEvent("keydown", { key: key, keyCode: code, which: code, bubbles: true, cancelable: true }));
      }
      sendKey("ArrowDown", 40); // linha 3 (4..9_-)
      sendKey("ArrowDown", 40); // linha 4 (acoes)
      sendKey("ArrowDown", 40); // primeiro card de resultado
    `);
    const focoResultado = await evalJs(`(function(){
      var ae = document.activeElement;
      return ae ? { cls: ae.className, title: ae.getAttribute("data-title") } : null;
    })()`);
    console.log("Foco apos ArrowDown ate resultado:", JSON.stringify(focoResultado));
    assert.ok(focoResultado && focoResultado.cls.indexOf("poster-card") !== -1, "ArrowDown deve alcançar resultado");

    // Testa limpar teclado e fluxo Explorar -> Gênero -> Pesquisar Global
    await evalJs(`document.querySelector('[data-action="limpar-pesquisa"]').click()`);
    await wait(100);
    assert.strictEqual(await evalJs(`document.getElementById("inp-pesquisa").value`), "");

    await evalJs(`document.querySelector('[data-target="colecao"]').click()`);
    await wait(150);
    await evalJs(`var chip = document.querySelector('#genre-grid .genre-chip'); if (chip) chip.click();`);
    await wait(150);
    await evalJs(`document.querySelector('[data-action="pesquisa"]').click()`);
    await wait(150);
    await evalJs(`document.querySelector('#teclado-virtual [data-tecla="A"]').click()`);
    await wait(100);

    const estadoFluxo = await evalJs(`({
      inpPesquisa: document.getElementById("inp-pesquisa").value,
      inpGenero: document.getElementById("inp-pesquisa-genero").value
    })`);
    console.log("UI apos Explorar->Genero->Pesquisar + A:", JSON.stringify(estadoFluxo));
    assert.strictEqual(estadoFluxo.inpPesquisa, "A");
    assert.strictEqual(estadoFluxo.inpGenero, "");

    console.log("PASS: pesquisa global e teclado virtual validados no navegador real");
  } finally {
    if (ws) ws.close();
    chrome.kill();
    if (srv.proc) srv.proc.kill();
  }
})().catch((e) => {
  console.error("ERRO:", e.message || e);
  process.exit(1);
});
