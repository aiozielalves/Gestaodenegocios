// Gestão de Negócios — Edge Function "sync-planilha"
// Recebe os valores do REALIZADO lidos da planilha oficial do cliente (aba de realizado, linha × mês)
// e atualiza historico/{ano}.real da empresa. A planilha é a fonte; o site espelha.
// Quem chama: o script local tools/sync-planilha.py (rotina no computador do consultor).
// Proteção: header x-sync-token = secret SYNC_TOKEN (definido no painel do Supabase).
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const falha = (code: string, message: string, status = 400) => json({ code, message }, status);

function igualSeguro(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return d === 0;
}
const r2 = (v: number) => Math.round(v * 100) / 100;

// Expressão de linhas: "233", "119-171", "10+12-3"
function avaliar(expr: string | number, linhas: Record<string, number[]>): number[] | null {
  const partes = String(expr).replace(/\s/g, "").match(/[+-]?\d+/g);
  if (!partes) return null;
  const out = Array(12).fill(0);
  for (const p of partes) {
    const sinal = p.startsWith("-") ? -1 : 1, row = String(Math.abs(Number(p)));
    const v = linhas[row];
    if (!v) continue; // linha vazia na planilha = 0
    for (let i = 0; i < 12; i++) out[i] += sinal * (Number(v[i]) || 0);
  }
  return out.map(r2);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return falha("method", "Use POST", 405);
  const esperado = Deno.env.get("SYNC_TOKEN") ?? "";
  if (esperado.length < 32) return falha("config", "SYNC_TOKEN não configurado no Supabase.", 500);
  if (!igualSeguro(req.headers.get("x-sync-token") ?? "", esperado)) return falha("not_granted", "Chave de sincronização inválida.", 401);

  let b: { empresa?: string; ano?: number; linhas?: Record<string, number[]>; arquivo?: string; modificadoEm?: string; simular?: boolean; avisos?: string[] };
  try { b = await req.json(); } catch { return falha("invalid_argument", "Corpo inválido"); }
  const ano = Number(b.ano);
  if (!b.empresa || !/^[a-z0-9-]{2,40}$/.test(b.empresa) || !(ano >= 2000 && ano <= 2100) || !b.linhas || typeof b.linhas !== "object") return falha("invalid_argument", "Pedido incompleto");
  const linhas: Record<string, number[]> = {};
  for (const [k, v] of Object.entries(b.linhas).slice(0, 3000)) {
    if (!/^\d{1,5}$/.test(k) || !Array.isArray(v) || v.length !== 12 || v.some((n) => typeof n !== "number" || !Number.isFinite(n))) return falha("invalid_argument", "Linha inválida: " + k);
    linhas[k] = v;
  }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: emp } = await db.from("empresas").select("id, nome").eq("slug", b.empresa).maybeSingle();
  if (!emp) return falha("not_found", "Empresa não encontrada");
  const doc = async (col: string, id: string) => (await db.from("docs").select("data").eq("empresa_id", emp.id).eq("col", col).eq("id", id).maybeSingle()).data?.data ?? null;
  const estrutura = await doc("config", "estrutura");
  if (!estrutura?.contas) return falha("config", "Empresa sem estrutura de contas");
  const hist = (await doc("historico", String(ano))) ?? { real: {}, orc: {} };
  const realAntes: Record<string, number[]> = hist.real ?? {};

  const real: Record<string, number[]> = { ...realAntes };
  const mudancas: { conta: string; mes: number; de: number; para: number }[] = [];
  let contas = 0;
  for (const c of estrutura.contas) {
    const expr = c.linhaSync ?? c.row;
    if (expr == null) continue;
    const novo = avaliar(expr, linhas);
    if (!novo) continue;
    contas++;
    const antes = realAntes[c.id] ?? Array(12).fill(0);
    novo.forEach((v, i) => { if (Math.abs(v - (Number(antes[i]) || 0)) > 0.005) mudancas.push({ conta: c.id, mes: i + 1, de: Number(antes[i]) || 0, para: v }); });
    real[c.id] = novo;
  }

  // Lançamentos importados no site substituem o valor da planilha naquele mês/conta: avisar quando divergirem.
  const { data: lancs } = await db.from("docs").select("data").eq("empresa_id", emp.id).eq("col", "lancamentos");
  const soma: Record<string, number> = {};
  for (const { data: l } of lancs ?? []) if (Number(l.ano) === ano) { const k = l.conta + "|" + l.mes; soma[k] = (soma[k] ?? 0) + (Number(l.valor) || 0); }
  const conflitos = Object.entries(soma).map(([k, v]) => { const [conta, mes] = k.split("|"); const p = real[conta]?.[Number(mes) - 1] ?? null; return { conta, mes: Number(mes), site: r2(v), planilha: p }; })
    .filter((x) => x.planilha === null || Math.abs(x.site - x.planilha) > 0.005);

  const resumo = { empresa: b.empresa, ano, contas, alteracoes: mudancas.length, mudancas: mudancas.slice(0, 200), conflitos, arquivo: b.arquivo ?? null, avisos: (b.avisos ?? []).slice(0, 20) };
  if (b.simular) return json({ simulado: true, ...resumo });

  const agora = new Date().toISOString();
  const novoHist = { ...hist, real, sincronizadoEm: agora, fonteSync: b.arquivo ?? null, planilhaModificadaEm: b.modificadoEm ?? null };
  const { error } = await db.from("docs").upsert({ empresa_id: emp.id, col: "historico", id: String(ano), data: novoHist, atualizado_em: agora, atualizado_por: null });
  if (error) return falha("db", error.message, 500);
  await db.from("docs").upsert({ empresa_id: emp.id, col: "sincronizacoes", id: agora, data: { quando: agora, ...resumo, mudancas: mudancas.slice(0, 50) }, atualizado_por: null });
  return json({ gravado: true, ...resumo });
});
