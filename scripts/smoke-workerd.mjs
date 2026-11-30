// Smoke test against the REAL runtime (workerd via `npm start` = wrangler dev
// --local), not vitest. Incident 2026-11-30: on 3d03cf1 the live server
// answered HEAD / but GET / made workerd abort ("memory allocation of 256
// bytes failed") after the runtime bump of PR #19.
//
// Usage (server already started with `npm start -- --port <p>`):
//   node scripts/smoke-workerd.mjs http://127.0.0.1:<p> [rounds]
// GETs /, /?lang via cookie ar, /about, /contact and /api/v1/status `rounds`
// times (default 50), fails on any non-200, any connection error, a request
// slower than 15 s, or when the home page body is not full HTML. Exit 0 = pass.

const base = (process.argv[2] || "http://127.0.0.1:8787").replace(/\/$/, "");
const rounds = Number(process.argv[3] || 50);
const pages = [
  { path: "/", cookie: "" },
  { path: "/", cookie: "usam-locale=ar" },
  { path: "/about", cookie: "" },
  { path: "/contact", cookie: "usam-locale=ar" },
  { path: "/api/v1/status", cookie: "" },
];

let ok = 0;
for (let i = 1; i <= rounds; i++) {
  for (const p of pages) {
    let res;
    try {
      res = await fetch(base + p.path, {
        // A hung runtime must fail the smoke test, not stall it.
        signal: AbortSignal.timeout(15000),
        headers: { "Accept": "text/html", "Accept-Encoding": "gzip, br", "X-Real-IP": `10.99.${i % 250}.1`, ...(p.cookie ? { Cookie: p.cookie } : {}) },
      });
    } catch (e) {
      console.error(`FAIL round ${i} ${p.path}: ${e.cause?.code || e.message} (runtime down?)`);
      process.exit(1);
    }
    let body;
    try {
      body = await res.text();
    } catch (e) {
      console.error(`FAIL round ${i} ${p.path}: body read failed (${e.name}) (runtime crashed mid-response?)`);
      process.exit(1);
    }
    if (res.status !== 200) {
      console.error(`FAIL round ${i} ${p.path}: HTTP ${res.status}`);
      process.exit(1);
    }
    if (p.path === "/" && !body.includes("</html>")) {
      console.error(`FAIL round ${i} /: body cut short (${body.length} bytes)`);
      process.exit(1);
    }
    ok += 1;
  }
}
console.log(`PASS ${ok} requests over ${rounds} rounds against ${base}`);
