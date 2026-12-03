// Gestão de Negócios — Edge Function "ia"
// Lê comprovantes/relatórios (imagens) e gera análises de texto com a API da Anthropic.
// A chave fica só no servidor (secret ANTHROPIC_API_KEY). Só membros da empresa podem chamar.
import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";

const MODEL = Deno.env.get("CLAUDE_MODEL") ?? "claude-opus-5-5";
const LIMITE_MENSAL = Number(Deno.env.get("IA_LIMITE_MENSAL") ?? "500"); // chamadas por empresa por mês
const anthropic = new Anthropic(); // lê ANTHROPIC_API_KEY do ambiente

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const falha = (code: string, message: string, status = 400) => json({ code, message }, status);

type Img = { media_type: string; data: string };
const TIPOS = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return falha("method", "Use POST", 405);

  // Usuário autenticado (token do navegador) e cliente administrativo para contar uso.
  const auth = req.headers.get("Authorization") ?? "";
  const url = Deno.env.get("SUPABASE_URL")!;
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: u } = await asUser.auth.getUser();
  if (!u?.user) return falha("not_granted", "Faça login.", 401);

  let body: { empresa_id?: string; prompt?: string; images?: Img[] };
  try { body = await req.json(); } catch { return falha("invalid_argument", "Corpo inválido"); }
  const { empresa_id, prompt } = body;
  const images = (body.images ?? []).slice(0, 5);
  if (!empresa_id || !prompt || typeof prompt !== "string" || prompt.length > 200_000) return falha("invalid_argument", "Pedido incompleto");
  if (images.some((i) => !TIPOS.has(i.media_type) || typeof i.data !== "string" || i.data.length > 7_000_000)) return falha("image_rejected", "Imagem não aceita");

  // Precisa poder escrever na empresa (leitor não usa IA).
  const { data: pode } = await asUser.rpc("pode_escrever", { emp: empresa_id, colecao: "relatorios" });
  const { data: podeLanc } = await asUser.rpc("pode_escrever", { emp: empresa_id, colecao: "lancamentos" });
  if (!pode && !podeLanc) return falha("not_granted", "Seu papel não usa a IA.", 403);

  // Limite mensal por empresa.
  const mes = new Date().toISOString().slice(0, 7);
  const { data: uso } = await admin.from("ia_uso").select("chamadas").eq("empresa_id", empresa_id).eq("mes", mes).maybeSingle();
  if ((uso?.chamadas ?? 0) >= LIMITE_MENSAL) return falha("limite_mensal", "Limite mensal de IA atingido", 429);
  await admin.from("ia_uso").upsert({ empresa_id, mes, chamadas: (uso?.chamadas ?? 0) + 1 }, { onConflict: "empresa_id,mes" });

  const content: Anthropic.Beta.Messages.BetaContentBlockParam[] = [
    ...images.map((i) => ({ type: "image" as const, source: { type: "base64" as const, media_type: i.media_type as "image/png", data: i.data } })),
    { type: "text" as const, text: prompt },
  ];

  try {
    // Fallback no servidor ligado: se o modelo recusar por política, a própria API tenta outro modelo.
    const resp = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{ role: "user", content }],
    });
    if (resp.stop_reason === "refusal") return falha("refused", "A IA recusou este documento.", 422);
    const text = resp.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
    return json({ text, stop_reason: resp.stop_reason, model: resp.model });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return falha("rate_limited", "Muitas chamadas; tente em instantes.", 429);
    if (e instanceof Anthropic.AuthenticationError) return falha("config", "Chave da API inválida no servidor.", 500);
    if (e instanceof Anthropic.BadRequestError) return falha("invalid_argument", e.message, 400);
    if (e instanceof Anthropic.APIError) return falha("upstream_error", `API ${e.status}`, 502);
    return falha("upstream_error", String(e), 502);
  }
});
