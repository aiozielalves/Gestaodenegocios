// Gera o SQL de migração de uma empresa a partir do backup JSON da versão claude.ai.
// Uso: node tools/gerar-seed.mjs <pasta-backup-da-empresa> <slug> "<Nome>" <saida.sql> [pasta-backup-console]
// A saída contém dados do cliente: NÃO versionar (fica fora do repositório ou em seed-local/).
import { readdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
const [dir, slug, nome, saida, consoleDir] = process.argv.slice(2);
if (!dir || !slug || !nome || !saida) { console.error("uso: node tools/gerar-seed.mjs <pasta> <slug> <nome> <saida.sql> [pasta-console]"); process.exit(1); }
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const j = o => "$gnjson$" + JSON.stringify(o) + "$gnjson$::jsonb";
const linhas = [];
const lerCol = (base, col) => { const p = join(base, col); if (!existsSync(p) || !statSync(p).isDirectory()) return [];
  return readdirSync(p).filter(f => f.endsWith(".json")).map(f => { const raw = JSON.parse(readFileSync(join(p, f), "utf8")); return { id: f.slice(0, -5), data: raw.data ?? raw }; }); };
linhas.push(`-- Migração da empresa ${nome} (${slug}) — gerado em ${new Date().toISOString()}`);
linhas.push(`insert into public.empresas (slug, nome) values (${q(slug)}, ${q(nome)}) on conflict (slug) do update set nome = excluded.nome;`);
let n = 0;
for (const col of readdirSync(dir).filter(c => statSync(join(dir, c)).isDirectory())) {
  for (const d of lerCol(dir, col)) {
    linhas.push(`insert into public.docs (empresa_id, col, id, data) select id, ${q(col)}, ${q(d.id)}, ${j(d.data)} from public.empresas where slug = ${q(slug)} on conflict (empresa_id, col, id) do update set data = excluded.data, atualizado_em = now();`);
    n++;
  }
}
if (consoleDir) {
  for (const d of lerCol(consoleDir, "clientes")) {
    const data = { ...d.data }; delete data.link;
    linhas.push(`insert into public.docs (empresa_id, col, id, data) select p.id, 'clientes', ${q(d.id)}, ${j(data)} || jsonb_build_object('empresa_id', e.id::text, 'slug', e.slug) from public.empresas p, public.empresas e where p.slug = 'plataforma' and e.slug = ${q(slug)} on conflict (empresa_id, col, id) do update set data = excluded.data;`);
    n++;
  }
}
writeFileSync(saida, linhas.join("\n") + "\n");
console.log(`${n} documentos → ${saida}`);
