/* Sonda de ambiente: verifica Web Crypto e KeyManager no Chrome Headless com file:// e http://.
 * Gera docs/evidencias/ambiente-webcrypto-relatorio.json. Não modifica o app. */
const cp = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { pathToFileURL } = require("url");
const root = path.resolve(__dirname, "..");
const chromePath = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const evidence = path.join(root, "docs", "evidencias");
function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function probe(url) {
  const profile = path.join(os.tmpdir(), "deltaflix-probe-" + Date.now());
  const chrome = cp.spawn(
    chromePath,
    [
      "--headless",
      "--no-sandbox",
      "--allow-file-access-from-files",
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
  const expr =
    "(function(){var hasSubtle=!!(window.crypto&&window.crypto.subtle&&window.crypto.subtle.deriveBits);var hasKm=!!(window.tizen&&window.tizen.keymanager);var secure=window.isSecureContext;var result={hasSubtle:hasSubtle,hasKm:hasKm,isSecureContext:secure,protocol:location.protocol};var done=false;function fin(){done=true;window.__probeResult=result;}if(hasSubtle){var salt=new Uint8Array(16);window.crypto.getRandomValues(salt);var raw=new Uint8Array(6);raw[0]=49;raw[1]=50;raw[2]=51;raw[3]=52;raw[4]=53;raw[5]=54;window.crypto.subtle.importKey('raw',raw,{name:'PBKDF2'},false,['deriveBits']).then(function(k){return window.crypto.subtle.deriveBits({name:'PBKDF2',salt:salt,iterations:1000,hash:'SHA-256'},k,256);}).then(function(bits){result.pbkdf2Works=true;fin();}).catch(function(e){result.pbkdf2Works=false;result.pbkdf2Error=String(e);fin();});setTimeout(function(){if(!done)fin();},3000);}else{result.pbkdf2Works=false;fin();}return new Promise(function(res){var t=setInterval(function(){if(done){clearInterval(t);res(result);}},50);});})()";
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
    const sid = attached.sessionId;
    await send("Page.enable", {}, sid);
    await send("Runtime.enable", {}, sid);
    await send("Page.navigate", { url: url }, sid);
    await wait(1200);
    const response = await send(
      "Runtime.evaluate",
      { expression: expr, returnByValue: true, awaitPromise: true },
      sid,
    );
    if (response.exceptionDetails)
      throw new Error(
        (response.exceptionDetails.exception &&
          response.exceptionDetails.exception.description) ||
          "probe failed",
      );
    return response.result.value;
  } finally {
    try {
      chrome.kill();
    } catch (e) {}
  }
}

(async function () {
  const fileUrl = pathToFileURL(path.join(root, "index.html")).href;
  const results = {
    fileProtocol: null,
    httpProtocol: null,
    generatedAt: new Date().toISOString(),
  };
  try {
    results.fileProtocol = await probe(fileUrl);
  } catch (e) {
    results.fileProtocol = { error: String(e.message || e) };
  }
  try {
    results.httpProtocol = await probe("http://127.0.0.1:8088/index.html");
  } catch (e) {
    results.httpProtocol = { error: String(e.message || e) };
  }
  fs.writeFileSync(
    path.join(evidence, "ambiente-webcrypto-relatorio.json"),
    JSON.stringify(results, null, 2),
    "utf8",
  );
  console.log(JSON.stringify(results, null, 2));
})().catch((e) => {
  console.error(e.stack);
  process.exit(1);
});
