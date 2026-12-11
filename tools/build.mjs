// Gera web/index.html (app da empresa) e web/admin.html (console) a partir de src/.
import { readFileSync, writeFileSync } from "node:fs";
const rd = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const SUPA = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
const shell = rd("src/shell.html");
const gateCss = rd("src/gate.css");
let body = rd("src/body.html");
for (const [ph, f] of [["/*__ENGINE__*/","engine.js"],["/*__MODULES__*/","modules.js"],["/*__REALIZACAO__*/","realizacao.js"],["/*__SAIPOS__*/","saipos.js"],["/*__RELATORIO__*/","relatorio.js"],["/*__COMERCIAL__*/","comercial.js"],["/*__BALANCO__*/","balanco.js"]]) {
  let src = rd("src/" + f).replace('if (typeof module!=="undefined") module.exports=SAIPOS;', "");
  if (f === "modules.js") src += "\n" + rd("src/setup.js");
  body = body.replace(ph, () => src);
}
const setup = rd("src/setup.js");
const base = setup.slice(0, setup.indexOf("/* ---------- cadastro inicial"));
const consoleBody = rd("src/console.js").replace("/*__SETUPBASE__*/", () => base);
const page = (title, modo, content) => `<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
${shell.replace("__TITLE__", title)}
<style>${gateCss}</style>
<script src="${SUPA}"></script>
<script src="config.js"></script>
<script>window.GN_MODO=${JSON.stringify(modo)};</script>
<script src="js/supa-shim.js"></script>
</head><body>
${content}
</body></html>
`;
writeFileSync(new URL("../web/index.html", import.meta.url), page("Gestão de Negócios", "empresa", body));
writeFileSync(new URL("../web/admin.html", import.meta.url), page("Gestão de Negócios Administração", "plataforma", consoleBody));
console.log("web/index.html e web/admin.html gerados");
