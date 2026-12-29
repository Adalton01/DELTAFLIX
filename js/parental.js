/* DELTAFLIX parental controls; KeyManager persistence + PBKDF2, ES5 syntax. */
(function (global) {
  "use strict";
  var ALIAS = "deltaflix.parental.policy.v1";
  var LS_FALLBACK = "deltaflix.parental.policy.v1";
  var config = null;
  var unlockedUntil = 0;
  var failedAttempts = 0;
  var retryAfter = 0;
  var ITERATIONS = 120000;

  function keymanager() {
    return global.tizen && global.tizen.keymanager && global.tizen.keymanager.getDataAliasList && global.tizen.keymanager.getData && global.tizen.keymanager.saveData;
  }
  function cryptoApi() {
    return global.crypto && global.crypto.subtle && global.crypto.getRandomValues;
  }
  /* Ambiente dev (navegador sem KeyManager) usa localStorage. Na TV
   * (produção) continua usando o KeyManager, sem reduzir a segurança. */
  function storageFallback() {
    return !keymanager() && global.localStorage;
  }
  function aliases() {
    if (!keymanager()) { return []; }
    var all = global.tizen.keymanager.getDataAliasList();
    var result = [];
    for (var i = 0; i < all.length; i += 1) { if (all[i].name === ALIAS) { result.push(all[i]); } }
    return result;
  }
  function load() {
    if (storageFallback()) {
      try {
        var brutoLs = global.localStorage.getItem(LS_FALLBACK);
        config = brutoLs ? JSON.parse(brutoLs) : null;
        if (!config || config.version !== 1 || !config.pinSalt || !config.pinHash || typeof config.globalBlockAdult !== "boolean" || !config.profiles) { config = null; }
      } catch (e2) { config = null; }
      return config;
    }
    if (!keymanager()) { config = null; return null; }
    try {
      var found = aliases();
      config = found.length ? JSON.parse(global.tizen.keymanager.getData({ name: ALIAS })) : null;
      if (!config || config.version !== 1 || !config.pinSalt || !config.pinHash || typeof config.globalBlockAdult !== "boolean" || !config.profiles) { config = null; }
    } catch (e) { config = null; }
    return config;
  }
  function bytesToHex(bytes) {
    var text = "";
    for (var i = 0; i < bytes.length; i += 1) { text += ("0" + bytes[i].toString(16)).slice(-2); }
    return text;
  }
  function hexToBytes(hex) {
    var bytes = new Uint8Array(hex.length / 2);
    for (var i = 0; i < bytes.length; i += 1) { bytes[i] = parseInt(hex.substr(i * 2, 2), 16); }
    return bytes;
  }
  function derive(pin, salt) {
    var raw = new Uint8Array(pin.length);
    for (var i = 0; i < pin.length; i += 1) { raw[i] = pin.charCodeAt(i); }
    return global.crypto.subtle.importKey("raw", raw, { name: "PBKDF2" }, false, ["deriveBits"]).then(function (key) {
      return global.crypto.subtle.deriveBits({ name: "PBKDF2", salt: salt, iterations: ITERATIONS, hash: "SHA-256" }, key, 256);
    }).then(function (bits) { return bytesToHex(new Uint8Array(bits)); });
  }
  function validPin(pin) { return /^\d{6}$/.test(String(pin || "")); }
  function persist(next, callback) {
    if (storageFallback()) {
      try {
        global.localStorage.setItem(LS_FALLBACK, JSON.stringify(next));
        config = next;
        callback(true, "Configuração parental salva (ambiente de desenvolvimento, hash PBKDF2 com sal).");
      } catch (eLs) { callback(false, "Não foi possível salvar a configuração parental neste ambiente."); }
      return;
    }
    if (!keymanager()) { callback(false, "KeyManager do Tizen indisponível. Nenhuma configuração parental foi salva."); return; }
    try {
      global.tizen.keymanager.saveData(ALIAS, JSON.stringify(next), null, function () {
        config = next;
        callback(true, "Configuração parental salva no KeyManager.");
      }, function () { callback(false, "O KeyManager não aceitou a configuração parental."); });
    } catch (e) { callback(false, "Falha ao acessar o KeyManager. A configuração não foi alterada."); }
  }
  function createPin(pin, confirmation, callback) {
    if (load()) { callback(false, "O PIN já existe. Desbloqueie a administração para alterá-lo."); return; }
    if (!cryptoApi()) { callback(false, "Web Crypto não está disponível. Configure o PIN na TV compatível; não foi usado hash alternativo."); return; }
    if (!validPin(pin) || pin !== confirmation) { callback(false, "Digite o mesmo PIN numérico de 6 dígitos nos dois campos."); return; }
    var salt = new Uint8Array(16);
    global.crypto.getRandomValues(salt);
    derive(pin, salt).then(function (hash) {
      persist({ version: 1, pinSalt: bytesToHex(salt), pinHash: hash, iterations: ITERATIONS, globalBlockAdult: false, blockUnratedGlobal: false, profiles: {} }, function (ok, message) {
        unlockedUntil = 0;
        callback(ok, message);
      });
    }).catch(function () { callback(false, "A derivação segura do PIN falhou; nenhuma configuração foi salva."); });
  }
  function equalHex(a, b) {
    if (a.length !== b.length) { return false; }
    var diff = 0;
    for (var i = 0; i < a.length; i += 1) { diff |= a.charCodeAt(i) ^ b.charCodeAt(i); }
    return diff === 0;
  }
  function unlock(pin, callback) {
    var c = load();
    if (!c) { callback(false, "Configure primeiro o PIN administrativo."); return; }
    if (!cryptoApi()) { callback(false, "Web Crypto não está disponível neste ambiente."); return; }
    if (new Date().getTime() < retryAfter) { callback(false, "Aguarde antes de tentar outro PIN."); return; }
    derive(String(pin || ""), hexToBytes(c.pinSalt)).then(function (hash) {
      if (equalHex(hash, c.pinHash)) {
        failedAttempts = 0;
        retryAfter = 0;
        unlockedUntil = new Date().getTime() + 180000;
        callback(true, "Administração desbloqueada por 3 minutos.");
      } else {
        failedAttempts += 1;
        if (failedAttempts >= 5) { failedAttempts = 0; retryAfter = new Date().getTime() + 30000; }
        callback(false, "PIN incorreto.");
      }
    }).catch(function () { callback(false, "Não foi possível verificar o PIN."); });
  }
  function adminUnlocked() { return !!(config && unlockedUntil > new Date().getTime()); }
  function mutate(action, callback) {
    var c = load();
    if (!c || !adminUnlocked()) { callback(false, "Desbloqueie a administração com o PIN para alterar as proteções."); return; }
    var next = JSON.parse(JSON.stringify(c));
    action(next);
    persist(next, callback);
  }
  function setGlobal(enabled, blockUnknown, callback) {
    mutate(function (c) { c.globalBlockAdult = !!enabled; c.blockUnratedGlobal = !!blockUnknown; }, callback);
  }
  function setProfile(profileId, child, maxAge, blockUnknown, callback) {
    if (!profileId) { callback(false, "Selecione um perfil primeiro."); return; }
    mutate(function (c) {
      if (!c.profiles[profileId]) { c.profiles[profileId] = {}; }
      c.profiles[profileId] = { child: !!child, maxAge: Math.max(0, Math.min(18, parseInt(maxAge, 10) || 12)), blockUnknown: !!blockUnknown };
    }, callback);
  }
  function setSettings(globalAdult, globalUnknown, profileId, child, maxAge, blockUnknown, callback) {
    if (!profileId) { callback(false, "Selecione um perfil primeiro."); return; }
    mutate(function (c) {
      c.globalBlockAdult = !!globalAdult;
      c.blockUnratedGlobal = !!globalUnknown;
      c.profiles[profileId] = { child: !!child, maxAge: Math.max(0, Math.min(18, parseInt(maxAge, 10) || 12)), blockUnknown: !!blockUnknown };
    }, callback);
  }
  function rating(item) {
    var value = item && (item.classificacao || item.ratingClassificacao || item.age_rating || item.mpaa_rating);
    if (value === 0 || value === "L" || /^(L|livre|g|all)$/i.test(String(value || "").replace(/^\s+|\s+$/g, ""))) { return 0; }
    var match = String(value || "").match(/(?:^|\D)(10|12|14|16|18)(?:\s*\+|\D|$)/);
    if (match) { return parseInt(match[1], 10); }
    if (/NC-?17|TV-MA|adult|18\s*\+/i.test(String(value || ""))) { return 18; }
    return null;
  }
  function isBlocked(item) {
    var c = config || load();
    if (!c) { return false; }
    var age = rating(item);
    if ((c.globalBlockAdult && age === 18) || (c.blockUnratedGlobal && age === null)) { return true; }
    var active = global.DeltaflixPerfis && global.DeltaflixPerfis.perfilAtivo ? global.DeltaflixPerfis.perfilAtivo() : null;
    var policy = active && c.profiles[active.id];
    if (policy && policy.child) { return age === null ? !!policy.blockUnknown : age > policy.maxAge; }
    return false;
  }
  function filter(items) {
    var result = [];
    for (var i = 0; items && i < items.length; i += 1) { if (!isBlocked(items[i])) { result.push(items[i]); } }
    return result;
  }
  function profilePolicy(profileId) {
    var c = config || load();
    return c && c.profiles[profileId] ? c.profiles[profileId] : { child: false, maxAge: 12, blockUnknown: true };
  }
  function adultStatus(profileId) {
    var c = config || load();
    var policy = c && c.profiles[profileId];
    return c && c.globalBlockAdult || (policy && policy.child && Number(policy.maxAge) < 18) ? "Bloqueado" : "Permitido";
  }
  function state() {
    var c = config || load();
    return { available: !!(cryptoApi() && (keymanager() || storageFallback())), configured: !!c, unlocked: adminUnlocked(), globalBlockAdult: !!(c && c.globalBlockAdult), blockUnratedGlobal: !!(c && c.blockUnratedGlobal) };
  }
  function lock() { unlockedUntil = 0; }
  global.DeltaflixParental = { load: load, state: state, createPin: createPin, unlock: unlock, lock: lock, adminUnlocked: adminUnlocked, setGlobal: setGlobal, setProfile: setProfile, setSettings: setSettings, profilePolicy: profilePolicy, adultStatus: adultStatus, rating: rating, isBlocked: isBlocked, filter: filter };
})(window);
