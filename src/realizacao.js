/* ================= Realização: arquivos do mês -> lançamentos ================= */
const LIBS = { xlsx:"https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js", pdf:"https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js", pdfw:"https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js" };
const _libs={};
const loadScript = src => _libs[src] ||= new Promise((ok,ko)=>{ const s=document.createElement("script"); s.src=src; s.onload=ok; s.onerror=()=>{ delete _libs[src]; ko(new Error("Não foi possível carregar "+src.split("/").pop())); }; document.head.appendChild(s); });
const maskDoc = s => String(s??"").replace(/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/g,"[CPF]").replace(/\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/g,"[CNPJ]");
const IMP = { files:[], lines:[], saipos:null, busy:false, ym:null, caTodos:false };
const MESES_UP = ["JAN","FEV","MAR","ABR","MAI","JUN","JUL","AGO","SET","OUT","NOV","DEZ"];
const slugKey = s => String(s).normalize("NFKD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"").slice(0,120) || "x";
function impYM(){ if (!IMP.ym){ const d=new Date(); let y=d.getFullYear(), m=d.getMonth(); if (d.getDate()<=10){ m-=1; if(m<0){m=11;y--;} } IMP.ym={ano:y, mes:m+1}; } return IMP.ym; }
const lastDay = (a,m) => `${pad2(new Date(a,m,0).getDate())}/${pad2(m)}/${a}`;
const dateYM = s => { const m=String(s||"").match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/); if(!m) return null; let y=m[3]?+m[3]:impYM().ano; if(y<100) y+=2000; return {d:+m[1], mes:+m[2], ano:y}; };

/* --- leitores determinísticos --- */
function sugerirConta(cat){
  const n=slugKey(cat); if (!n) return "";
  const cs=LANC_CONTAS.map(c=>[c.id, slugKey(c.n)]);
  let hit=cs.find(([,x])=>x===n) || cs.find(([,x])=>x.length>3 && (n.includes(x)||x.includes(n)));
  if (!hit){ const w=n.split("_").filter(t=>t.length>3); let best=null,bs=0; for (const [id,x] of cs){ const sc=w.filter(t=>x.includes(t)).length; if (sc>bs){bs=sc;best=id;} } if (bs>0) return best; }
  return hit?hit[0]:"";
}
function decodeText(buf){ let t=new TextDecoder("utf-8").decode(buf); if (t.includes(String.fromCharCode(0xFFFD))) t=new TextDecoder("windows-1252").decode(buf); return t; }
function parseContaAzul(text, fname){
  const rows=text.split(/\r?\n/).map(l=>l.split(";")); const {ano,mes}=impYM();
  const hdr=rows.findIndex(r=>String(r[0]).trim().toUpperCase()==="CATEGORIAS"); if (hdr<0) return null;
  const H=rows[hdr].map(c=>String(c).trim().toUpperCase());
  const meses=[]; H.forEach((c,i)=>{ const m=c.match(/^([A-Z]{3})\/(\d{4})$/); if(m && H.indexOf(c)!==i){ meses.push({mes:MESES_UP.indexOf(m[1])+1, ano:+m[2], col:i}); } });
  const alvo = IMP.caTodos ? meses : meses.filter(x=>x.ano===ano&&x.mes===mes);
  if (!alvo.length) throw new Error(`O arquivo não tem a coluna ${MESES_UP[mes-1]}/${ano}. Confira o mês de competência.`);
  const out=[]; let sec="";
  for (const r of rows.slice(hdr+1)){
    const cat=String(r[0]||"").trim(); if(!cat) continue;
    if (/^Total de Recebimentos/i.test(cat)){ sec="rec"; continue; } if (/^Total de Pagamentos/i.test(cat)){ sec="pag"; continue; } if (/^Total de Transfer/i.test(cat)||/^Saldo/i.test(cat)){ sec="x"; continue; }
    if (sec!=="pag") continue;
    let conta = (LIVE.maps[slugKey(cat)]||{}).conta || B.ca[cat];
    const cod = String(r[1]||"").trim(); if (!conta && /^\d+$/.test(cod)) { const c=B.contas.find(x=>String(x.cod)===cod); if (c) conta=c.id; }
    if (!conta && /^\d+\.\d+/.test(cat)) continue;
    if (conta==="ignorar") continue;
    let sug=false; if (!conta){ conta=sugerirConta(cat); sug=!!conta; }
    for (const m of alvo){ const v=Math.abs(parseBR(r[m.col])||0); if (!v) continue;
      out.push({data:lastDay(m.ano,m.mes), desc:"Conta Azul · "+cat, valor:r2(v), conta:conta||"", forma:"conta_azul", origem:fname, cat, conf:conta&&!sug?"alta":"baixa", ano:m.ano, mes:m.mes}); }
  }
  return {tipo:"Fluxo de caixa Conta Azul", lines:out, resumo: IMP.caTodos ? `${alvo.length} meses do arquivo` : ""};
}
async function readXlsx(file){
  await loadScript(LIBS.xlsx);
  const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});
  const sheets=wb.SheetNames.map(n=>({n, rows:XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,raw:true,defval:null})}));
  const first=sheets[0];
  if (CFG.estrutura.conectores && CFG.estrutura.conectores.saipos && SAIPOS.isSaipos(first.rows)){
    const {out,unk}=SAIPOS.convert(SAIPOS.parse(first.rows));
    let teo=0, semCusto=[]; for (const [k,q] of Object.entries(out)){ const c=B.cost[k]; if (c==null){ if(q) semCusto.push(k); continue; } teo+=q*c; }
    return {tipo:"Itens vendidos Saipos", lines:[], saipos:{qtd:Object.fromEntries(Object.entries(out).map(([k,v])=>[k,r2(v)])), teorico:r2(teo), itens:r2(Object.values(out).reduce((s,x)=>s+x,0)), unk:Object.keys(unk).slice(0,20), semCusto}};
  }
  const lanc=sheets.find(s=>/lan[cç]amentos/i.test(s.n));
  if (lanc && Object.keys(ROW2CONTA).length && String(lanc.rows[0]?.[0]||"").match(/linha/i)){
    const lines=[]; for (const r of lanc.rows.slice(1)){ if(!r||r[4]==null) continue; const conta=ROW2CONTA[+r[0]]||""; const d=r[2] instanceof Date? `${pad2(r[2].getDate())}/${pad2(r[2].getMonth()+1)}/${r[2].getFullYear()}` : String(r[2]||""); lines.push({data:d, desc:maskDoc(r[3]||r[1]||""), valor:r2(+r[4]), conta, forma:String(r[5]||"auditoria"), origem:file.name, conf:conta?"alta":"baixa"}); }
    return {tipo:"Planilha de auditoria de despesas", lines};
  }
  for (const s of sheets){
    const h=s.rows.findIndex(r=>r&&r.some(c=>/status/i.test(String(c)))&&r.some(c=>/valor total/i.test(String(c))));
    if (h>=0){ const H=s.rows[h].map(c=>String(c||"").toLowerCase()); const iS=H.findIndex(c=>c.includes("status")), iV=H.findIndex(c=>c.includes("valor total"));
      let tot=0,n=0; for (const r of s.rows.slice(h+1)){ if(r&&/finaliz/i.test(String(r[iS]))){ tot+=(typeof r[iV]==="number"?r[iV]:parseBR(r[iV])||0); n++; } }
      const {ano,mes}=impYM(); const cx=(CFG.estrutura.conectores||{}).pedidosXls||""; return {tipo:"Receita", lines:[{data:lastDay(ano,mes), desc:`Pedidos finalizados (${n})`, valor:r2(tot), conta:CONTA[cx]?cx:"", forma:"relatorio", origem:file.name, conf:CONTA[cx]?"alta":"baixa"}]}; }
  }
  throw new Error("Planilha não reconhecida. Formatos aceitos: itens vendidos do Saipos (se ativado), relatório de pedidos com coluna Status e Valor total, ou planilha de auditoria de despesas.");
}
/* --- leitura por IA (PDF, PNG, JPG) --- */
async function pdfToImages(file){
  await loadScript(LIBS.pdfw); await loadScript(LIBS.pdf);
  const lib=window.pdfjsLib; const doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer()), isEvalSupported:false}).promise;
  const out=[]; for (let p=1;p<=Math.min(doc.numPages,4);p++){ const pg=await doc.getPage(p); const vp=pg.getViewport({scale:1}); const sc=Math.min(2,1600/vp.width); const v=pg.getViewport({scale:sc});
    const cv=document.createElement("canvas"); cv.width=v.width; cv.height=v.height; await pg.render({canvasContext:cv.getContext("2d"),viewport:v}).promise; out.push(await new Promise(r=>cv.toBlob(r,"image/jpeg",0.85))); }
  return out;
}
async function shrink(blob, lim){
  const maxB = lim && lim.maxBytes || 3.5e6;
  if (blob.size<=maxB && /png|jpe?g|webp|gif/.test(blob.type)) return blob;
  const bmp=await createImageBitmap(blob); const sc=Math.min(1,1800/Math.max(bmp.width,bmp.height)); const cv=document.createElement("canvas"); cv.width=bmp.width*sc; cv.height=bmp.height*sc; cv.getContext("2d").drawImage(bmp,0,0,cv.width,cv.height);
  return await new Promise(r=>cv.toBlob(r,"image/jpeg",0.82));
}
function aiPrompt(fname){
  const {ano,mes}=impYM(), emp=CFG.empresa||{};
  const lista=LANC_CONTAS.map(c=>`${c.id} — ${c.n} (${GN[c.g]||""})`).join("\n");
  const docs=[...new Set([...(CFG.estrutura.checklist||[]).flatMap(c=>c.tipos), "Receita", "Comprovante de despesa"])].filter(t=>!/Conta Azul|Saipos|auditoria/i.test(t));
  return `Você faz o fechamento financeiro mensal da empresa ${emp.nome||""}${emp.segmento?` (${emp.segmento})`:""}. Competência: ${MF[mes-1]} de ${ano} (regime de caixa para despesas).
Arquivo: "${fname}". Leia a(s) imagem(ns) do documento e responda SOMENTE com um JSON:
{"documento":"um destes: ${docs.join(" | ")} | Outro","resumo":"uma frase","lancamentos":[{"data":"dd/mm/aaaa","descricao":"texto curto","valor":0.0,"conta":"id da conta","forma":"pix|boleto|guia|folha|tabela|nf|fatura|relatorio|outro","confianca":"alta|media|baixa"}],"alertas":["texto curto"]}
Regras gerais:
- Valores sempre POSITIVOS. Receitas e deduções de canal com data do último dia do mês (${lastDay(ano,mes)}).
- Despesa: um lançamento por pagamento ou linha. Pix: data e valor do comprovante. Boleto sem comprovante: data de vencimento. NF com duplicatas: cada parcela é um lançamento. Tabela de pagamentos: uma linha por pagamento, conferindo a soma com o total. Vale o valor efetivamente pago e o que está no documento, não no nome do arquivo.
- Documento de outro mês: mantenha a data real e inclua um alerta.
- Privacidade: NUNCA escreva CPF, CNPJ ou nome de pessoa física; use "colaborador (nome não gravado)", "entregador (nome não gravado)".
Regras desta empresa:
${(CFG.regras&&CFG.regras.texto)||REGRAS_PADRAO}
Contas válidas (use exatamente o id):
${lista}`;
}
async function readWithAI(file){
  const sample = await claude.use("sample");
  if (!sample) throw new Error("A leitura por IA não está disponível agora.");
  const lim = await sample.limits().catch(()=>null);
  if (!lim || !lim.images) throw new Error("Esta visualização não permite enviar imagens para leitura.");
  let imgs = /pdf$/i.test(file.name)||file.type==="application/pdf" ? await pdfToImages(file) : [file];
  imgs = await Promise.all(imgs.slice(0, lim.images.maxCount||4).map(b=>shrink(b, lim.images)));
  let j;
  try { j = await sample.json(aiPrompt(file.name), {images:imgs, modelTier:"default"}); }
  catch(e){ throw new Error(e.code==="not_granted"?"Leitura por IA não autorizada para o seu usuário.":e.code==="rate_limited"?"Muitas leituras ao mesmo tempo. Aguarde um minuto e envie de novo.":e.code==="limite_mensal"?"A empresa atingiu o limite mensal de leituras por IA. Fale com o administrador.":"A IA não conseguiu ler o arquivo ("+(e.code||"erro")+")."); }
  const {ano,mes}=impYM(), dl=lastDay(ano,mes), lines=[]; const f=x=>Math.abs(+x||0);
  for (const l of (j.lancamentos||[])){ if(!f(l.valor)) continue; const ok=LANC_CONTAS.some(c=>c.id===l.conta); lines.push({data:String(l.data||dl), desc:maskDoc(l.descricao||file.name), valor:r2(f(l.valor)), conta:ok?l.conta:"", forma:l.forma||"outro", origem:file.name, conf:ok?(l.confianca||"media"):"baixa", src:"ai"}); }
  return {tipo:String(j.documento||"Documento").slice(0,60), lines, resumo:maskDoc(j.resumo||""), alertas:(j.alertas||[]).map(maskDoc)};
}
async function processFile(entry){
  const file=entry.file; entry.st="lendo"; renderImport();
  try{
    let r;
    if (/\.csv$/i.test(file.name)){ r=parseContaAzul(decodeText(await file.arrayBuffer()), file.name); if(!r) throw new Error("CSV não reconhecido. Use o relatório de fluxo de caixa do Conta Azul."); }
    else if (/\.(xlsx|xls)$/i.test(file.name)) r=await readXlsx(file);
    else if (/\.(pdf|png|jpe?g|webp)$/i.test(file.name)) { entry.st="ia"; renderImport(); r=await readWithAI(file); }
    else throw new Error("Tipo de arquivo não aceito.");
    entry.st="ok"; entry.tipo=r.tipo; entry.resumo=r.resumo||""; entry.alertas=r.alertas||[];
    if (r.saipos){ IMP.saipos={...r.saipos, arquivo:file.name}; entry.resumo=`${nf0.format(r.saipos.itens)} itens · CMV teórico ${brl(r.saipos.teorico)}`; if(r.saipos.unk.length) entry.alertas.push("Itens sem linha no cardápio: "+r.saipos.unk.slice(0,5).join(", ")); }
    entry.n=r.lines.length; entry.total=r2(r.lines.reduce((s,l)=>s+l.valor,0));
    r.lines.forEach(l=>IMP.lines.push({...l, key:Math.random().toString(36).slice(2), inc:true}));
  }catch(e){ entry.st="erro"; entry.err=e.message||String(e); }
  flagLines(); renderImport();
}
function flagLines(){
  const {ano,mes}=impYM(); const seen={};
  for (const l of IMP.lines){
    l.alert=[]; const d=dateYM(l.data); const la=l.ano||ano, lm=l.mes||mes;
    const ex=(LIVE.lanc||[]).filter(x=>+x.ano===la&&+x.mes===lm);
    if (d && (d.mes!==lm || d.ano!==la)) l.alert.push("fora do mês");
    const k=`${l.conta}|${l.valor.toFixed(2)}|${l.data}`;
    if (ex.some(x=>x.conta===l.conta && Math.abs(x.valor-l.valor)<0.01 && x.data===l.data)) l.alert.push("já lançado");
    if (seen[k] && seen[k]!==l.origem) l.alert.push("repetido em outro arquivo"); else if (seen[k]) l.alert.push("valor repetido no arquivo");
    seen[k]=seen[k]||l.origem;
    if (!l.conta) l.alert.push("escolha a conta");
    if (l.touched!==true) l.inc = !l.alert.some(a=>a==="já lançado"||a==="repetido em outro arquivo"||(a==="fora do mês"&&l.src==="ai"));
  }
}
const fileInput = () => `<input type="file" id="impInput" multiple accept=".csv,.xlsx,.xls,.pdf,.png,.jpg,.jpeg,.webp" hidden>`;
V.realizacao = () => {
  const {ano,mes}=impYM(); const ym=ymKey(ano,mes);
  const imps=(LIVE.imps||[]).filter(i=>(+i.ano===ano&&+i.mes===mes)||(i.meses||[]).includes(ano+"-"+mes)).sort((a,b)=>(b.criadoEm||0)-(a.criadoEm||0));
  const nL=(LIVE.lanc||[]).filter(l=>+l.ano===ano&&+l.mes===mes).length;
  const have = tipos => tipos.some(t => imps.some(i=>(i.arquivos||[]).some(a=>a.tipo===t)) || IMP.files.some(f=>f.tipo===t&&f.st==="ok") || (t==="Itens vendidos Saipos" && (!!LIVE.saipos[ym]||!!IMP.saipos)));
  const years=anosDisponiveis();
  const CA=(CFG.estrutura.conectores||{}).contaAzul!==false;
  return head("Realização", "Envie os arquivos do mês como a empresa já recebe: relatórios de faturamento, extratos do sistema financeiro e comprovantes. A plataforma lê, classifica por conta e, depois da sua conferência, atualiza orçado × realizado, DRE e farol.",
    `<div class="ctl"><label for="impMes">Competência</label><select id="impMes">${years.flatMap(y=>M.map((m,i)=>`<option value="${y}-${i+1}" ${y===ano&&i+1===mes?"selected":""}>${MF[i]} ${y}</option>`)).join("")}</select></div>`) +
  `${liveBanner()}<section class="grid gmain">
    <div class="panel"><h2>1 · Arquivos de ${MF[mes-1]} ${ano}</h2>
      <label class="drop" id="drop" for="impInput" tabindex="0"><b>Arraste os arquivos aqui</b><span>ou clique para escolher · CSV, XLSX, PDF, PNG, JPG</span></label>${fileInput()}
      ${CA?`<label class="chk"><input type="checkbox" id="caTodos" ${IMP.caTodos?"checked":""}> CSV do Conta Azul: importar todos os meses do arquivo (carga de histórico)</label>`:""}
      <div id="impFiles"></div>
    </div>
    <div class="panel"><h2>Checklist do mês</h2><ul class="check">
      ${(CFG.estrutura.checklist||[]).map(c=>`<li><span class="dot ${have(c.tipos)?"ok":"no"}"></span> <b>${esc(c.nome)}</b> <span class="dim">${esc(c.desc||"")}</span></li>`).join("")}
    </ul><p class="note">${nL?`${nL} lançamentos já gravados neste mês.`:"Nenhum lançamento gravado neste mês."} PDFs e imagens são lidos pela IA da plataforma; planilhas e CSV são lidos direto no navegador.</p></div>
  </section>
  <section class="panel" id="impReview"></section>
  <section class="panel"><h2>Importações gravadas <small>${MF[mes-1]} ${ano}</small></h2><div id="impHist">${imps.length?`<div class="tw"><table><thead><tr><th>Quando</th><th style="text-align:left">Arquivos</th><th>Lançamentos</th><th>Total</th><th></th></tr></thead><tbody>${imps.map(i=>`<tr><td>${new Date(i.criadoEm||0).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})}</td><td class="wrap">${(i.arquivos||[]).map(a=>esc(a.nome)).join(", ")}${(i.meses||[]).length>1?` <span class="chip">${i.meses.length} meses</span>`:""}</td><td>${nf0.format(i.n||0)}</td><td>${brl(i.total||0)}</td><td>${readOnly()?"":`<button class="btn sm dan" data-undo="${esc(i.id)}">${ui.confirm===i.id?"Confirmar: apagar lançamentos":"Desfazer"}</button>`}</td></tr>`).join("")}</tbody></table></div>`:`<p class="note">Nenhuma importação neste mês.</p>`}</div></section>
  <section class="panel"><h2>Status do realizado por mês <small>${ano}</small></h2>${statusTable(ano)}</section>`;
};
function statusTable(ano){
  const {R,closed,imp}=realYear(ano); const D_=dreFrom(R); const g=l=>line(D_,l).v;
  const nl=M.map((_,i)=>(LIVE.lanc||[]).filter(l=>+l.ano===ano&&+l.mes===i+1).length);
  const H=(LIVE.hist[ano]&&LIVE.hist[ano].real)||{}; const temH=i=>B.contas.some(c=>H[c.id]&&H[c.id][i]);
  const fonte=i=> nl[i]||LIVE.saipos[ymKey(ano,i+1)] ? (temH(i)?"histórico + arquivos":"arquivos") : (temH(i)?"histórico":"—");
  return `<div class="tw"><table><thead><tr><th>Mês</th><th>Receita</th><th>CMV</th><th>Despesas fixas</th><th>Lucro líquido</th><th>Lançamentos</th><th style="text-align:left">Fonte</th></tr></thead><tbody>${M.map((m,i)=>`<tr><td>${MF[i]}</td><td>${closed[i]?brl(g("RECEITA BRUTA")[i]):"—"}</td><td>${closed[i]||nl[i]?brl(g("(-) Custo da Mercadoria Vendida (CMV)")[i]):"—"}</td><td>${closed[i]||nl[i]?brl(g("(-) DESPESAS FIXAS")[i]):"—"}</td><td class="${g("(=) LUCRO LÍQUIDO")[i]<0?"neg":""}">${closed[i]?brl(g("(=) LUCRO LÍQUIDO")[i]):"—"}</td><td>${nl[i]||""}</td><td style="text-align:left" class="dim">${fonte(i)}</td></tr>`).join("")}</tbody></table></div>`;
}
function renderImport(){
  const fl=document.getElementById("impFiles"); if(!fl) return;
  const lab={fila:"Na fila",lendo:"Lendo…",ia:"Lendo com IA…",ok:"Lido",erro:"Erro"};
  fl.innerHTML = IMP.files.length ? `<ul class="files">${IMP.files.map((f,i)=>`<li class="st-${f.st}"><div><b>${esc(f.file.name)}</b> <span class="dim">${esc(f.tipo||"")}</span>${f.resumo?`<div class="dim">${esc(f.resumo)}</div>`:""}${(f.alertas||[]).map(a=>`<div class="warn">${esc(a)}</div>`).join("")}${f.err?`<div class="warn">${esc(f.err)}</div>`:""}</div><div class="actions"><span class="pill p-${f.st==="ok"?"fav":f.st==="erro"?"cri":"med"}">${lab[f.st]}</span>${f.st==="ok"?`<span class="dim">${f.n} lanç. · ${brl(f.total)}</span>`:""}${f.st!=="lendo"&&f.st!=="ia"?`<button class="btn sm" data-rmf="${i}">Remover</button>`:""}</div></li>`).join("")}</ul>` : "";
  fl.querySelectorAll("[data-rmf]").forEach(b=>b.onclick=()=>{ const f=IMP.files[+b.dataset.rmf]; IMP.lines=IMP.lines.filter(l=>l.origem!==f.file.name); if (IMP.saipos&&IMP.saipos.arquivo===f.file.name) IMP.saipos=null; IMP.files.splice(+b.dataset.rmf,1); renderImport(); });
  renderReview();
}
function visiveis(){
  if (!IMP.caTodos) return IMP.lines;
  const seen=new Set(), out=[];
  for (const l of IMP.lines){ if (!l.cat){ out.push(l); continue; } if (seen.has(l.cat)) continue; seen.add(l.cat);
    const all=IMP.lines.filter(x=>x.cat===l.cat); out.push({...l, desc:l.desc+` · ${all.length} meses`, valor:r2(all.reduce((t,x)=>t+x.valor,0)), _grp:true}); }
  return out;
}
function renderReview(){
  const box=document.getElementById("impReview"); if(!box) return;
  if (!IMP.lines.length && !IMP.saipos){ box.innerHTML=`<h2>2 · Conferência</h2><p class="note">Os lançamentos lidos aparecem aqui para você conferir a conta, o valor e a data antes de gravar.</p>`; return; }
  const {ano,mes}=impYM(); const inc=IMP.lines.filter(l=>l.inc), tot=r2(inc.reduce((s,l)=>s+l.valor,0)), pend=inc.filter(l=>!l.conta).length;
  const byG={}; for (const l of inc){ const g=l.conta==="compras"?"cmv":(CONTA[l.conta]||{}).g||"?"; byG[g]=(byG[g]||0)+l.valor; }
  const busy=IMP.files.some(f=>f.st==="lendo"||f.st==="ia");
  const opts = sel => `<option value="">— escolha —</option>`+GRUPOS.map(([g,gn])=>`<optgroup label="${esc(gn)}">${LANC_CONTAS.filter(c=>c.g===g).map(c=>`<option value="${c.id}" ${c.id===sel?"selected":""}>${esc(c.n)}</option>`).join("")}</optgroup>`).join("");
  box.innerHTML = `<h2>2 · Conferência <small>${inc.length} de ${IMP.lines.length} lançamentos selecionados · ${brl(tot)}</small></h2>
   ${IMP.saipos?`<p class="note">Saipos: ${nf0.format(IMP.saipos.itens)} itens vendidos → CMV por ficha técnica de ${brl(IMP.saipos.teorico)}, rateado entre iFood e Anota Aí pela receita do mês. Estoque de insumo adicional = compras pagas − CMV de ficha.</p>`:""}
   <div class="chips" style="margin-bottom:4px">${Object.entries(byG).map(([g,v])=>`<span class="chip">${esc(GN[g]||"Sem conta")}: ${brl(v)}</span>`).join("")}</div>
   <div class="tw"><table class="rev"><thead><tr><th><input type="checkbox" id="revAll" ${inc.length===IMP.lines.length?"checked":""} aria-label="Selecionar todos"></th><th style="text-align:left">Data</th><th style="text-align:left">Descrição</th><th style="text-align:left">Conta</th><th>Valor</th><th style="text-align:left">Alertas</th></tr></thead><tbody>
   ${visiveis().map(l=>`<tr class="${l.inc?"":"off"}"><td><input type="checkbox" data-inc="${l.key}" ${l.inc?"checked":""} aria-label="Incluir"></td><td style="text-align:left">${l._grp?`<span class="dim">vários</span>`:`<input class="inl" data-dt="${l.key}" value="${esc(l.data)}" style="width:92px">`}</td><td class="wrap" title="Origem: ${esc(l.origem)}">${esc(l.desc)}${l.conf==="baixa"?` <span class="pill p-ate">conferir</span>`:""}</td><td style="text-align:left">${l.conta&&l.conf!=="baixa"&&!l.editConta?`<button class="linkbtn" data-chg="${l.key}" title="Trocar conta">${esc(contaNome(l.conta))}</button>`:`<select class="inl" data-ct="${l.key}" style="max-width:240px">${opts(l.conta)}</select>`}</td><td>${l._grp?nf2.format(l.valor):`<input class="inl num" data-vl="${l.key}" value="${nf2.format(l.valor)}" style="width:96px">`}</td><td style="text-align:left">${l.alert.map(a=>`<span class="pill p-${a==="escolha a conta"?"cri":a==="valor repetido no arquivo"?"med":"ate"}">${a}</span>`).join(" ")}</td></tr>`).join("")}
   </tbody></table></div>
   <div class="actions"><button class="btn pri" id="impGo" ${busy||pend||(!inc.length&&!IMP.saipos)||readOnly()?"disabled":""}>Gravar no realizado de ${MF[mes-1]} ${ano}</button><button class="btn" id="impClear">Limpar lote</button><span class="status" id="liveStatus" role="status">${busy?"Aguardando a leitura de todos os arquivos.":pend?`${pend} lançamento(s) sem conta.`:""}</span></div>`;
  const find=k=>IMP.lines.find(l=>l.key===k);
  box.querySelectorAll("[data-inc]").forEach(c=>c.onchange=()=>{ const l=find(c.dataset.inc); (IMP.caTodos&&l.cat?IMP.lines.filter(x=>x.cat===l.cat):[l]).forEach(x=>{ x.inc=c.checked; x.touched=true; }); renderReview(); });
  const all=document.getElementById("revAll"); if(all) all.onchange=()=>{ IMP.lines.forEach(l=>{l.inc=all.checked;l.touched=true;}); renderReview(); };
  box.querySelectorAll("[data-chg]").forEach(b=>b.onclick=()=>{ const l=find(b.dataset.chg); (l.cat?IMP.lines.filter(x=>x.cat===l.cat):[l]).forEach(x=>x.editConta=true); renderReview(); const s=box.querySelector(`[data-ct="${l.key}"]`); if(s) s.focus(); });
  box.querySelectorAll("[data-ct]").forEach(s=>s.onchange=()=>{ const l=find(s.dataset.ct); const alvo = l.cat ? IMP.lines.filter(x=>x.cat===l.cat) : [l]; alvo.forEach(x=>{ x.conta=s.value; x.learn=!!x.cat; x.conf="alta"; x.editConta=false; }); flagLines(); renderReview(); });
  box.querySelectorAll("[data-vl]").forEach(i=>i.onchange=()=>{ const l=find(i.dataset.vl); const v=parseBR(i.value); if(v!=null) l.valor=r2(v); flagLines(); renderReview(); });
  box.querySelectorAll("[data-dt]").forEach(i=>i.onchange=()=>{ const l=find(i.dataset.dt); l.data=i.value.trim(); flagLines(); renderReview(); });
  document.getElementById("impClear").onclick=()=>{ IMP.files=[]; IMP.lines=[]; IMP.saipos=null; renderImport(); };
  document.getElementById("impGo").onclick=commitImport;
}
async function commitImport(){
  const btn=document.getElementById("impGo"); btn.disabled=true;
  const {ano,mes}=impYM(); const inc=IMP.lines.filter(l=>l.inc&&l.conta);
  const arquivos=IMP.files.filter(f=>f.st==="ok").map(f=>({nome:f.file.name, tipo:f.tipo, n:f.n||0, total:f.total||0}));
  try{
    setStatus("Gravando importação…");
    lastLocalWrite=Date.now();
    const meses=[...new Set(inc.map(l=>(l.ano||ano)+"-"+(l.mes||mes)))];
    const ref=await LIVE.db.collection("importacoes").add({ano, mes, meses, arquivos, n:inc.length, total:r2(inc.reduce((s,l)=>s+l.valor,0)), saipos:!!IMP.saipos, criadoEm:Date.now(), criadoPor:LIVE.me});
    let k=0; for (const l of inc){ k++; if(k%10===0) setStatus(`Gravando lançamentos ${k}/${inc.length}…`);
      await LIVE.db.collection("lancamentos").add({ano:l.ano||ano, mes:l.mes||mes, conta:l.conta, valor:l.valor, data:l.data, desc:maskDoc(l.desc).slice(0,300), forma:l.forma||"", origem:l.origem, importacao:ref.id, criadoEm:Date.now(), criadoPor:LIVE.me}); }
    if (IMP.saipos) await LIVE.db.doc("saipos/"+ymKey(ano,mes)).set({...IMP.saipos, importacao:ref.id, criadoEm:Date.now()});
    for (const l of IMP.lines.filter(l=>l.learn&&l.cat&&l.conta)) await LIVE.db.doc("mapeamentos/"+slugKey(l.cat)).set({categoria:l.cat, conta:l.conta});
    IMP.files=[]; IMP.lines=[]; IMP.saipos=null;
    setStatus(`Importação gravada: ${inc.length} lançamentos. Orçado × realizado, DRE e farol já foram atualizados.`);
    rerenderKeep();
  }catch(e){ setStatus(e&&e.code==="not_granted"?"Você tem acesso só de leitura.":"Falha ao gravar ("+(e&&e.code||e.message)+"). Parte dos lançamentos pode ter sido gravada: confira em Importações gravadas.", true); btn.disabled=false; }
}
async function undoImport(id){
  try{ const ls=(LIVE.lanc||[]).filter(l=>l.importacao===id); let k=0;
    for (const l of ls){ k++; if(k%10===0) setStatus(`Apagando ${k}/${ls.length}…`); await LIVE.db.doc("lancamentos/"+l.id).delete(); }
    for (const [ym,s] of Object.entries(LIVE.saipos)) if (s.importacao===id) await LIVE.db.doc("saipos/"+ym).delete();
    await LIVE.db.doc("importacoes/"+id).delete(); setStatus("Importação desfeita."); }
  catch(e){ setStatus("Não foi possível desfazer ("+(e&&e.code||"erro")+").", true); }
}
function bindRealizacao(){
  const ct=document.getElementById("caTodos"); if(ct) ct.onchange=()=>{ IMP.caTodos=ct.checked; };
  const sel=document.getElementById("impMes"); if(sel) sel.onchange=()=>{ const [a,m]=sel.value.split("-").map(Number); if (IMP.lines.length||IMP.files.length){ IMP.files=[]; IMP.lines=[]; IMP.saipos=null; } IMP.ym={ano:a,mes:m}; rerenderKeep(); };
  const inp=document.getElementById("impInput"), drop=document.getElementById("drop");
  const add = files => { if (readOnly()) { setStatus("Você tem acesso só de leitura.", true); return; } for (const f of files){ if (IMP.files.some(x=>x.file.name===f.name&&x.file.size===f.size)) continue; const e={file:f, st:"fila"}; IMP.files.push(e); queue.push(e); } renderImport(); pump(); };
  if (inp) inp.onchange=()=>{ add([...inp.files]); inp.value=""; };
  if (drop){ drop.ondragover=e=>{e.preventDefault(); drop.classList.add("over");}; drop.ondragleave=()=>drop.classList.remove("over"); drop.ondrop=e=>{ e.preventDefault(); drop.classList.remove("over"); add([...e.dataTransfer.files]); }; drop.onkeydown=e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); inp.click(); } }; }
  document.querySelectorAll("[data-undo]").forEach(b=>b.onclick=()=>{ const id=b.dataset.undo; if(ui.confirm!==id){ ui.confirm=id; rerenderKeep(); setTimeout(()=>{ if(ui.confirm===id){ ui.confirm=null; rerenderKeep(); } },4000); return; } ui.confirm=null; undoImport(id); });
  renderImport();
}
const queue=[]; let running=0;
function pump(){ while (running<2 && queue.length){ const e=queue.shift(); running++; processFile(e).finally(()=>{ running--; pump(); }); } }
