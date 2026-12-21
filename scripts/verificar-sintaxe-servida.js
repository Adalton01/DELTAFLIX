const http = require("http");
http.get("http://127.0.0.1:8088/index.html", (r) => {
  let d = "";
  r.on("data", (c) => (d += c));
  r.on("end", () => {
    const scripts = [...d.matchAll(/<script[^>]*src="([^"]+)"/g)].map(
      (m) => m[1],
    );
    console.log("scripts:", scripts.length);
    let i = 0;
    function check() {
      if (i >= scripts.length) return;
      const s = scripts[i];
      http.get("http://127.0.0.1:8088/" + s.replace("./", ""), (r2) => {
        let dd = "";
        r2.on("data", (c) => (dd += c));
        r2.on("end", () => {
          try {
            new Function(dd);
            console.log("OK  ", s);
          } catch (e) {
            console.log("ERRO", s, e.message);
          }
          i++;
          check();
        });
      });
    }
    check();
  });
});
