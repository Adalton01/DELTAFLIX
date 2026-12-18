/* XMLTV parser for Tizen 4 / Chromium M56. */
(function (global) {
  "use strict";
  function lerData(valor) {
    var m = String(valor || "").match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\s*([+-])(\d{2})(\d{2}))?/);
    if (!m) { return null; }
    var utc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
    if (m[7]) {
      var offset = (+m[8] * 60 + +m[9]) * 60000;
      utc += m[7] === "+" ? -offset : offset;
    }
    return new Date(utc);
  }
  function textoNo(el, nome) {
    var n = el.getElementsByTagName(nome)[0];
    return n ? String(n.textContent || "").replace(/^\s+|\s+$/g, "") : "";
  }
  function analisar(xml, canais, agora) {
    xml = String(xml || "");
    if (xml.length > 12582912) { throw new Error("XMLTV excede o limite de memória desta TV"); }
    var doc = new DOMParser().parseFromString(xml, "text/xml");
    if (!doc || doc.getElementsByTagName("parsererror").length || !doc.getElementsByTagName("tv").length) {
      throw new Error("XMLTV inválido");
    }
    var porId = {};
    var i;
    for (i = 0; i < canais.length; i += 1) {
      var cid = canais[i].epgId || canais[i].tvgId || canais[i].id;
      if (cid) { porId[String(cid)] = canais[i]; }
    }
    var current = +((agora || new Date()).getTime());
    var programas = doc.getElementsByTagName("programme");
    var saida = {};
    for (i = 0; i < programas.length; i += 1) {
      var p = programas[i];
      var canal = porId[p.getAttribute("channel")];
      if (!canal) { continue; }
      var inicio = lerData(p.getAttribute("start"));
      var fim = lerData(p.getAttribute("stop"));
      if (!inicio || !fim || fim.getTime() <= current) { continue; }
      var item = { titulo: textoNo(p, "title"), descricao: textoNo(p, "desc"), inicio: inicio, fim: fim };
      var atual = saida[canal.id] || { atual: null, proximo: null };
      if (inicio.getTime() <= current && fim.getTime() > current) { atual.atual = item; }
      else if (inicio.getTime() > current && (!atual.proximo || inicio < atual.proximo.inicio)) { atual.proximo = item; }
      saida[canal.id] = atual;
    }
    return saida;
  }
  global.DeltaflixEPG = { analisar: analisar, lerData: lerData };
})(window);
