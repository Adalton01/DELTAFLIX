/* Auditoria visual de acessibilidade e responsividade do DELTAFLIX. */
const cp = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");
const root = path.resolve(__dirname, "..");
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE = "http://127.0.0.1:8088";
const evidence = path.join(root, "docs", "evidencias", "acessibilidade");
const niveis = ["padrao", "grande", "muitoGrande", "maximo"];
const configs = [
  { name: "1024x768", w: 1024, h: 768, zoom: 1 },
  { name: "1280x720", w: 1280, h: 720, zoom: 1 },
  { name: "1920x1080", w: 1920, h: 1080, zoom: 1 },
  { name: "1920x1080-zoom125", w: 1920, h: 1080, zoom: 1.25 },
  { name: "2560x1440-zoom085", w: 2560, h: 1440, zoom: 0.85 },
];
const telas = ["inicio", "explorar", "detalhes", "fundos", "pesquisa", "configuracoes", "parental", "iptv"];

function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function withChrome(fn) {
  const profile = path.join(os.tmpdir(), "deltaflix-acessibilidade-" + Date.now());
  const chrome = cp.spawn(chromePath, [
    "--headless", "--no-sandbox", "--disable-gpu", "--no-first-run",
    "--remote-debugging-pipe", "--window-size=1920,1080",
    "--user-data-dir=" + profile, "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"] });
  let buffer = Buffer.alloc(0);
  let nextId = 0;
  const pending = new Map();
  chrome.stdio[4].on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    let at;
    while ((at = buffer.indexOf(0)) >= 0) {
      const raw = buffer.subarray(0, at).toString();
      buffer = buffer.subarray(at + 1);
      if (!raw) continue;
      let msg;
      try { msg = JSON.parse(raw); } catch (_) { continue; }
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
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      chrome.stdio[3].write(Buffer.concat([Buffer.from(JSON.stringify(payload)), Buffer.from([0])]));
      const timeout = setTimeout(() => {
        if (pending.has(id)) { pending.delete(id); reject(new Error("CDP timeout: " + method)); }
      }, 15000);
      const item = pending.get(id);
      const originalResolve = item.resolve;
      const originalReject = item.reject;
      item.resolve = (value) => { clearTimeout(timeout); originalResolve(value); };
      item.reject = (error) => { clearTimeout(timeout); originalReject(error); };
    });
  }
  async function evaluate(session, expression) {
    const response = await send("Runtime.evaluate", {
      expression, returnByValue: true, awaitPromise: true, userGesture: true,
    }, session);
    if (response.exceptionDetails) {
      throw new Error((response.exceptionDetails.exception && response.exceptionDetails.exception.description) || response.exceptionDetails.text);
    }
    return response.result.value;
  }
  async function screenshot(session, name) {
    const shot = await send("Page.captureScreenshot", {
      format: "png", captureBeyondViewport: false, fromSurface: true,
    }, session);
    fs.writeFileSync(path.join(evidence, name), Buffer.from(shot.data, "base64"));
  }
  try {
    let target;
    for (let i = 0; i < 30; i++) {
      try { target = await send("Target.createTarget", { url: "about:blank" }); break; }
      catch (_) { await wait(200); }
    }
    if (!target) throw new Error("NÃ£o foi possÃ­vel criar uma aba do Chrome.");
    const attached = await send("Target.attachToTarget", { targetId: target.targetId, flatten: true });
    await fn({ send, evaluate, screenshot, sid: attached.sessionId });
  } finally {
    try { chrome.kill(); } catch (_) {}
  }
}

function expressionForMetrics(fontLevel, screenName, configName) {
  return `(() => {
    const selectors = 'h1,h2,h3,p,label,button,a,select,option,input,.nav-link,.row-title,.poster-title,.genre-chip,.fundo-cat-chip';
    const visible = (el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return s.display !== 'none' && s.visibility !== 'hidden' &&
        Number(s.opacity) !== 0 && r.width > 0 && r.height > 0;
    };

    const elements = Array.from(document.querySelectorAll(selectors)).filter(visible);
    const clipped = [];
    const outside = [];
    const textRects = [];

    function intersection(a, b) {
      const left = Math.max(a.left, b.left);
      const top = Math.max(a.top, b.top);
      const right = Math.min(a.right, b.right);
      const bottom = Math.min(a.bottom, b.bottom);

      return right > left && bottom > top
        ? { left, top, right, bottom, width: right - left, height: bottom - top }
        : null;
    }

    function visibleRect(el) {
      const r = el.getBoundingClientRect();
      let result = {
        left: r.left, top: r.top, right: r.right, bottom: r.bottom
      };

      let p = el.parentElement;

      while (p && p !== document.body && p !== document.documentElement) {
        const s = getComputedStyle(p);
        const clipsX = /(hidden|clip|auto|scroll)/.test(s.overflowX);
        const clipsY = /(hidden|clip|auto|scroll)/.test(s.overflowY);

        if (clipsX || clipsY) {
          const pr = p.getBoundingClientRect();
          const box = {
            left: pr.left + p.clientLeft,
            top: pr.top + p.clientTop,
            right: pr.left + p.clientLeft + p.clientWidth,
            bottom: pr.top + p.clientTop + p.clientHeight
          };

          const next = {
            left: clipsX ? Math.max(result.left, box.left) : result.left,
            right: clipsX ? Math.min(result.right, box.right) : result.right,
            top: clipsY ? Math.max(result.top, box.top) : result.top,
            bottom: clipsY ? Math.min(result.bottom, box.bottom) : result.bottom
          };

          if (next.right <= next.left || next.bottom <= next.top) return null;
          result = next;
        }

        p = p.parentElement;
      }

      return result;
    }

    for (const el of elements) {
      const name = el.id ? '#' + el.id :
        el.tagName.toLowerCase() +
        (el.className && typeof el.className === 'string'
          ? '.' + el.className.trim().replace(/\s+/g, '.') : '');

      const r = el.getBoundingClientRect();
      const text = (el.innerText || el.value ||
        el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 90);

      if (el.scrollWidth > el.clientWidth + 1 ||
          el.scrollHeight > el.clientHeight + 1) {
        clipped.push({
          element: name,
          text,
          scrollW: el.scrollWidth,
          clientW: el.clientWidth,
          scrollH: el.scrollHeight,
          clientH: el.clientHeight
        });
      }

      let p = el.parentElement;

      while (p && p !== document.body && p !== document.documentElement) {
        const ps = getComputedStyle(p);
        const clipsX = /(hidden|clip)/.test(ps.overflowX);
        const clipsY = /(hidden|clip)/.test(ps.overflowY);
        const scrollsX = /(auto|scroll)/.test(ps.overflowX);
        const scrollsY = /(auto|scroll)/.test(ps.overflowY);

        if (clipsX || clipsY || scrollsX || scrollsY) {
          const pr = p.getBoundingClientRect();
          const left = pr.left + p.clientLeft;
          const top = pr.top + p.clientTop;
          const right = left + p.clientWidth;
          const bottom = top + p.clientHeight;

          const outsideX = !scrollsX &&
            ((clipsX && (r.left < left - 1 || r.right > right + 1)));
          const outsideY = !scrollsY &&
            ((clipsY && (r.top < top - 1 || r.bottom > bottom + 1)));

          if (outsideX || outsideY) {
            outside.push({
              element: name,
              parent: p.id ? '#' + p.id : p.tagName.toLowerCase(),
              text,
              outsideX,
              outsideY
            });
            break;
          }
          /* Se um ancestral rola (carrossel) e o elemento excede a area visivel dele,
           * o overflow e acessivel por rolagem: o conteiner de rolagem e o responsavel.
           * Interrompe a subida para nao marcar falsos positivos contra ancestrais
           * mais externos com overflow:hidden (ex.: app-shell). */
          if ((scrollsX && (r.right > right + 1 || r.left < left - 1)) ||
              (scrollsY && (r.bottom > bottom + 1 || r.top < top - 1))) {
            break;
          }
          /* Overflow acessivel por rolagem em ancestral (carrossel): o contÃªiner
           * de rolagem e o responsavel; interrompe a subida para nao marcar
           * falsos positivos contra ancestrais externos com overflow hidden. */
          if ((scrollsX && (r.right > right + 1 || r.left < left - 1)) ||
              (scrollsY && (r.bottom > bottom + 1 || r.top < top - 1))) {
            break;
          }
        }
        p = p.parentElement;
      }
    }

    const textElements = elements.filter(el =>
      !elements.some(other => other !== el && el.contains(other))
    );

    for (const el of textElements) {
      const name = el.id ? '#' + el.id :
        el.tagName.toLowerCase() +
        (el.className && typeof el.className === 'string'
          ? '.' + el.className.trim().replace(/\s+/g, '.') : '');

      const text = (el.innerText || el.value ||
        el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 90);

      if (!text) continue;

      const range = document.createRange();
      range.selectNodeContents(el);

      const rects = Array.from(range.getClientRects())
        .filter(x => x.width > 1 && x.height > 1)
        .map(x => {
          let current = {
            left: x.left, top: x.top, right: x.right, bottom: x.bottom
          };

          let p = el.parentElement;

          while (p && p !== document.body && p !== document.documentElement) {
            const s = getComputedStyle(p);

            if (/(hidden|clip|auto|scroll)/.test(s.overflowX + s.overflowY)) {
              const pr = p.getBoundingClientRect();
              const box = {
                left: pr.left + p.clientLeft,
                top: pr.top + p.clientTop,
                right: pr.left + p.clientLeft + p.clientWidth,
                bottom: pr.top + p.clientTop + p.clientHeight
              };

              current = intersection(current, box);
              if (!current) break;
            }

            p = p.parentElement;
          }

          return current;
        })
        .filter(Boolean);

      if (rects.length) textRects.push({ el, name, text, rects });
    }

    const overlaps = [];

    for (let i = 0; i < textRects.length; i++) {
      for (let j = i + 1; j < textRects.length; j++) {
        const a = textRects[i];
        const b = textRects[j];

        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;

        let found = false;

        for (const x of a.rects) {
          for (const y of b.rects) {
            const iw = Math.min(x.right, y.right) - Math.max(x.left, y.left);
            const ih = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);

            if (iw > 2 && ih > 2) {
              found = true;
              break;
            }
          }
          if (found) break;
        }

        if (found) {
          overlaps.push({
            a: a.name, b: b.name,
            textA: a.text, textB: b.text
          });
        }
      }
    }

    const root = document.documentElement;

    return {
      tela:${JSON.stringify(screenName)},
      nivel:${JSON.stringify(fontLevel)},
      configuracao:${JSON.stringify(configName)},
      viewport:{width:innerWidth,height:innerHeight},
      documento:{
        scrollWidth:root.scrollWidth,
        clientWidth:root.clientWidth,
        scrollHeight:root.scrollHeight,
        clientHeight:root.clientHeight
      },
      overflowHorizontal:root.scrollWidth > root.clientWidth + 2,
      elementosVisiveis:elements.length,
      textosComOverflow:clipped.slice(0,100),
      elementosForaDeContainer:outside.slice(0,100),
      sobreposicoesDeTexto:overlaps,
      totalOverflow:clipped.length,
      totalForaDeContainer:outside.length,
      totalSobreposicoes:overlaps.length
    };
  })()`;
}

(async function main() {
  if (!fs.existsSync(chromePath)) throw new Error("Chrome nÃ£o encontrado em: " + chromePath);

  fs.mkdirSync(evidence, { recursive: true });

  const reportPath = path.join(evidence, "acessibilidade-responsividade-relatorio.json");
  const results = fs.existsSync(reportPath)
    ? JSON.parse(fs.readFileSync(reportPath, "utf8"))
    : {
        generatedAt: new Date().toISOString(),
        base: BASE,
        observacaoEscala: "zoom125/zoom085 usa Emulation.setPageScaleFactor; Ã© escala visual CDP, nÃ£o substitui o zoom nativo do navegador.",
        combinacoes: [],
        erros: []
      };

  if (!Array.isArray(results.combinacoes) || !Array.isArray(results.erros)) {
    throw new Error("RelatÃ³rio anterior possui estrutura invÃ¡lida. Nenhuma execuÃ§Ã£o iniciada.");
  }

  function salvarRelatorio() {
    const temporario = reportPath + ".tmp";
    fs.writeFileSync(temporario, JSON.stringify(results, null, 2), "utf8");
    fs.renameSync(temporario, reportPath);
  }

  function chave(config, nivel, tela) {
    return `${config}|${nivel}|${tela}`;
  }

  function existeMetrica(config, nivel, tela) {
    return results.combinacoes.some(
      item => chave(item.config, item.nivel, item.tela) === chave(config, nivel, tela)
    );
  }

  function existeErro(config, nivel, tela) {
    return results.erros.some(
      item => chave(item.config, item.nivel, item.tela) === chave(config, nivel, tela)
    );
  }

  function registrarErro(config, nivel, tela, erro) {
    results.erros = results.erros.filter(
      item => chave(item.config, item.nivel, item.tela) !== chave(config, nivel, tela)
    );
    results.erros.push({ config, nivel, tela, erro });
    salvarRelatorio();
  }

  salvarRelatorio();

  try {
    await withChrome(async ({ send, evaluate, screenshot, sid }) => {
      await send("Page.enable", {}, sid);
      await send("Runtime.enable", {}, sid);
      await send("Emulation.setDeviceMetricsOverride", {
        width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false
      }, sid);
      await send("Page.navigate", { url: BASE }, sid);
      await wait(1600);

      const firstProfile = await evaluate(
        sid,
        "!!document.querySelector('#perfis-grid [data-perfil-selecao]')"
      );

      if (firstProfile) {
        await evaluate(
          sid,
          "document.querySelector('#perfis-grid [data-perfil-selecao]').click(); true"
        );
        await wait(500);
      }

      for (const config of configs) {
        await send("Emulation.setDeviceMetricsOverride", {
          width: config.w,
          height: config.h,
          deviceScaleFactor: 1,
          mobile: false
        }, sid);

        await send("Emulation.setPageScaleFactor", {
          pageScaleFactor: config.zoom
        }, sid);

        for (const nivel of niveis) {
          const settingsOpened = await evaluate(
            sid,
            "(() => { const b=document.getElementById('nav-configuracoes'); if(!b) return false; b.click(); return !document.getElementById('tela-configuracoes').hidden; })()"
          );

          if (!settingsOpened) {
            throw new Error("NÃ£o abriu ConfiguraÃ§Ãµes para definir fonte: " + config.name + "/" + nivel);
          }

          const setLevel = await evaluate(
            sid,
            `(() => { const s=document.getElementById('accessibility-font-size'); if(!s) return {ok:false,reason:'seletor ausente'}; s.value=${JSON.stringify(nivel)}; s.dispatchEvent(new Event('change',{bubbles:true})); return {ok:true,level:window.DeltaflixAcessibilidade && window.DeltaflixAcessibilidade.obterNivel(),value:s.value}; })()`
          );

          if (!setLevel.ok || setLevel.level !== nivel) {
            throw new Error("Falha ao aplicar nÃ­vel " + nivel + ": " + JSON.stringify(setLevel));
          }

          await wait(180);

          for (const tela of telas) {
            const filename = `${tela}-${nivel}-${config.name}.png`;
            const imagePath = path.join(evidence, filename);
            const metricaExiste = existeMetrica(config.name, nivel, tela);
            const imagemExiste = fs.existsSync(imagePath);

            if (metricaExiste && imagemExiste) {
              continue;
            }

            await evaluate(
              sid,
              "(() => { const b=document.getElementById('nav-home'); if(b) b.click(); return true; })()"
            );
            await wait(120);

            let opened = false;

            if (tela === "inicio") {
              opened = await evaluate(sid, "!document.getElementById('inicio').hidden");
            }

            if (tela === "explorar") {
              opened = await evaluate(sid, "(() => { const b=document.querySelector('.main-nav [data-target=\\\"colecao\\\"]'); if(!b)return false;b.click();return true;})()");
            }

            if (tela === "detalhes") {
              opened = await evaluate(sid, "(() => { const b=document.querySelector('#rows-container .poster-card'); if(!b)return false;b.click();return !document.getElementById('detalhes').hidden;})()");
            }

            if (tela === "fundos") {
              opened = await evaluate(sid, "(() => { const b=document.querySelector('.main-nav [data-action=\\\"fundos\\\"]');if(!b)return false;b.click();return !document.getElementById('tela-fundos').hidden;})()");
            }

            if (tela === "pesquisa") {
              opened = await evaluate(sid, "(() => { const b=document.querySelector('.main-nav [data-action=\\\"pesquisa\\\"]');if(!b)return false;b.click();return !document.getElementById('tela-pesquisa').hidden;})()");
            }

            if (tela === "configuracoes") {
              opened = await evaluate(sid, "(() => { const b=document.getElementById('nav-configuracoes');if(!b)return false;b.click();return !document.getElementById('tela-configuracoes').hidden;})()");
            }

            if (tela === "parental") {
              opened = await evaluate(sid, "(() => { const n=document.getElementById('nav-configuracoes');if(!n)return false;n.click();const b=document.querySelector('#tela-configuracoes [data-action=\\\"abrir-parental\\\"]');if(!b)return false;b.click();return !document.getElementById('tela-parental').hidden;})()");
            }

            if (tela === "iptv") {
              opened = await evaluate(sid, "(() => { const b=document.getElementById('nav-iptv');if(!b)return false;b.click();return !document.getElementById('tela-iptv').hidden;})()");
            }

            if (!opened) {
              registrarErro(
                config.name,
                nivel,
                tela,
                "NÃ£o foi possÃ­vel abrir a tela pelo fluxo de navegaÃ§Ã£o."
              );
              continue;
            }

            const errosAntes = results.erros.length;
            results.erros = results.erros.filter(
              item => chave(item.config, item.nivel, item.tela) !== chave(config.name, nivel, tela)
            );
            if (results.erros.length !== errosAntes) salvarRelatorio();

            await wait(260);

            if (!metricaExiste) {
              const metrics = await evaluate(
                sid,
                expressionForMetrics(nivel, tela, config.name)
              );

              results.combinacoes = results.combinacoes.filter(
                item => chave(item.config, item.nivel, item.tela) !== chave(config.name, nivel, tela)
              );

              results.combinacoes.push(metrics);
              results.erros = results.erros.filter(
                item => chave(item.config, item.nivel, item.tela) !== chave(config.name, nivel, tela)
              );

              salvarRelatorio();
            }

            if (!imagemExiste) {
              await screenshot(sid, filename);
            }
          }
        }
      }
    });
  } catch (error) {
    results.fatalError = {
      ocorridoEm: new Date().toISOString(),
      mensagem: error.message || String(error)
    };
    salvarRelatorio();
    throw error;
  }

  delete results.fatalError;
  results.finishedAt = new Date().toISOString();
  salvarRelatorio();

  const summary = {
    combinacoesCapturadas: results.combinacoes.length,
    capturasEsperadas: configs.length * niveis.length * telas.length,
    imagensExistentes: telas.length * niveis.length * configs.length -
      configs.reduce((total, config) => total + niveis.reduce((subtotal, nivel) =>
        subtotal + telas.filter(tela => !fs.existsSync(path.join(evidence, `${tela}-${nivel}-${config.name}.png`))).length, 0), 0),
    errosDeNavegacao: results.erros.length,
    combinacoesComOverflowHorizontal: results.combinacoes.filter(x => x.overflowHorizontal).length,
    combinacoesComTextosCortados: results.combinacoes.filter(x => x.totalOverflow > 0).length,
    combinacoesComElementosForaDeContainer: results.combinacoes.filter(x => x.totalForaDeContainer > 0).length,
    combinacoesComSobreposicoes: results.combinacoes.filter(x => x.totalSobreposicoes > 0).length,
    relatorio: reportPath,
    evidencias: evidence
  };

  console.log(JSON.stringify(summary, null, 2));
  if (results.erros.length) process.exitCode = 2;
})().catch((error) => {
  console.error(error.stack || error);
  process.exit(1);
});
