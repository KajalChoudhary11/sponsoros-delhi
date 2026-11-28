// Builds public/ for static hosting (Vercel, Netlify, any web server).
// app.html is written as artifact page content (no doctype/head); this wraps it in a full document.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const out = path.join(root, "public");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, "data"), { recursive: true });
const app = fs.readFileSync(path.join(root, "app.html"), "utf8");
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px/1.45 system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style></head><body>${app}</body></html>`;
fs.writeFileSync(path.join(out, "index.html"), html);
fs.copyFileSync(path.join(root, "engine.js"), path.join(out, "engine.js"));
for (const f of ["seed.json", "historical.json"]) fs.copyFileSync(path.join(root, "data", f), path.join(out, "data", f));
console.log("built", out);
