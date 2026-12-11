/* ================= Planejamento orçamentário ================= */
const parseBR = s => { s=String(s??"").trim().replace(/[R$\s]/g,""); if(!s) return null; if(/,\d{1,2}$/.test(s)||/\.\d{3}(,|$)/.test(s)) s=s.replace(/\./g,"").replace(",","."); const v=parseFloat(s); return isFinite(v)?v:null; };
const anosDisponiveis = () => { const y=new Date().getFullYear(); const a=[]; for (let k=ANO_HIST; k<=Math.max(y+1, ANO_HIST+1); k++) a.push(k); return [...new Set([...a, ...Object.keys(LIVE.planos||{}).map(Number), ...Object.keys(LIVE.hist||{}).map(Number)])].filter(Boolean).sort(); };
const ui2 = { grpOpen: store.get("grpOpen", {}), acGrp: store.get("acGrp", {}) };
function anoSel(id="anoSel"){ return `<label for="${id}">Ano</label><select id="${id}">${anosDisponiveis().map(a=>`<option ${a===ANO?"selected":""}>${a}</option>`).join("")}</select>`; }
const planLocked = () => planCfg(ANO).status==="aprovado";
const canEditPlan = () => !readOnly() && !!LIVE.db;

async function savePlanDoc(patch){
  lastLocalWrite=Date.now(); const cur = planCfg(ANO);
  await write(()=>LIVE.db.doc("planos/"+ANO).set({...cur, ...patch, atualizadoEm:Date.now(), atualizadoPor:LIVE.me}), "Premissas salvas.");
}
async function saveContaCfg(id, patch){
  lastLocalWrite=Date.now();
  if (!LIVE.planos[ANO]) await LIVE.db.doc("planos/"+ANO).set({janela:6, cresc:{}, status:"rascunho", criadoEm:Date.now(), criadoPor:LIVE.me});
  const cur = contaCfg(ANO,id), nxt = {...cur, ...patch, atualizadoEm:Date.now(), atualizadoPor:LIVE.me};
  if (nxt.ov){ for (const k of Object.keys(nxt.ov)) if (nxt.ov[k]==null) delete nxt.ov[k]; }
  await write(()=>LIVE.db.doc(`planos/${ANO}/contas/${id}`).set(nxt), "Orçamento salvo.");
}

V.orcamento = () => {
  const {P, meta, W, orcBase} = planYear(ANO), cfg = planCfg(ANO), prev0 = realYear(ANO-1), prev = prev0.closed.some(Boolean) ? prev0 : null;
  const hist = orcBase;
  const st = cfg.status==="aprovado" ? `<span class="pill p-fav">Aprovado${cfg.aprovadoEm?" em "+new Date(cfg.aprovadoEm).toLocaleDateString("pt-BR"):""}</span>` : `<span class="pill p-ate">Rascunho</span>`;
  const sumY = a => a.reduce((s,x)=>s+x,0);
  const D_ = dreFrom(P), get = l => line(D_,l).v;
  const prevD = prev ? dreFrom(prev.R) : null;
  const nPrev = prev ? prev.closed.filter(Boolean).length : 0;
  const kp = (lab, v, pv) => `<div class="panel kpi"><span class="lab">${lab}</span><span class="val">${brlK(v)}</span><span class="sub">${pv!=null?`${ANO-1} realizado (${nPrev} meses) ${brlK(pv)}${pv?` · ${v>=pv?"+":""}${pc((v-pv)/Math.abs(pv))}`:""}`:hist?"orçamento importado da planilha":`sem realizado em ${ANO-1}`}</span></div>`;
  const pvY = l => prevD ? sumY(line(prevD,l).v) : null;
  const winTxt = W.length ? `${M[W[0].i]}/${W[0].y} a ${M[W[W.length-1].i]}/${W[W.length-1].y}` : "—";
  const lock = planLocked() || !canEditPlan();
  let rows="";
  for (const [g,gn] of GRUPOS){
    const cs=B.contas.filter(c=>c.g===g), tot=grpSum(P,g), open=ui2.grpOpen[g]!==false;
    const ptot = prev ? sumY(grpSum(prev.R,g)) : null, ty=sumY(tot);
    rows+=`<tr class="tot grp" data-grp="${g}"><td><button class="tg" data-tg="${g}" aria-expanded="${open}">${open?"▾":"▸"}</button> ${esc(gn)}</td><td></td><td></td>${tot.map(v=>`<td>${brlK(v)}</td>`).join("")}<td>${brlK(ty)}</td><td class="dim">${ptot?pc((ty-ptot)/Math.abs(ptot)):"—"}</td></tr>`;
    if (!open) continue;
    for (const c of cs){
      const m=meta[c.id]||{}, cc=contaCfg(ANO,c.id), ov=cc.ov||{}, der=DERIVED.has(c.id)&&false;
      const mets = hist ? [["planilha","Orçamento importado da planilha"],...METODOS] : METODOS;
      const pctTxt = m.met==="pct" && m.pct!=null ? ` <span class="dim" title="% da receita usado">${pc(m.pct)}</span>` : "";
      const ty2=sumY(P[c.id]), pty = prev ? sumY(prev.R[c.id]) : null;
      rows+=`<tr class="sub" data-conta="${c.id}"><td title="${c.cod?"Código Conta Azul "+c.cod:""}">${esc(c.n)}${cc.nota?` <span class="dim" title="${esc(cc.nota)}">✎</span>`:""}</td>
        <td style="text-align:left">${lock?`<span class="dim">${esc((mets.find(x=>x[0]===m.met)||[])[1]||m.met)}</span>`:`<select class="inl" data-met="${c.id}">${mets.map(([k,t])=>`<option value="${k}" ${m.met===k?"selected":""}>${t}</option>`).join("")}</select>`}${pctTxt}${m.met==="fixo"&&!lock?` <input class="inl num" data-fixo="${c.id}" value="${cc.fixo??""}" placeholder="R$/mês" inputmode="decimal">`:""}${m.met==="pct"&&!lock?` <input class="inl num" data-pct="${c.id}" value="${cc.pct??""}" placeholder="% auto" inputmode="decimal" style="width:62px">`:""}</td>
        <td>${lock?(cc.ajuste?pc(cc.ajuste/100):""):`<input class="inl num" data-aj="${c.id}" value="${cc.ajuste??""}" placeholder="0" inputmode="decimal" style="width:52px" aria-label="Ajuste % ${esc(c.n)}">`}</td>
        ${P[c.id].map((v,i)=>`<td class="cell${ov[i]!=null?" man":""}${lock?"":" ed"}" data-c="${c.id}" data-m="${i}" ${lock?"":`tabindex="0"`} title="${ov[i]!=null?"Valor manual — apague para voltar ao calculado":"Clique para ajustar"}">${brlK(v)}</td>`).join("")}
        <td>${brlK(ty2)}</td><td class="dim">${pty?pc((ty2-pty)/Math.abs(pty)):"—"}</td></tr>`;
    }
  }
  const res = get("(=) LUCRO LÍQUIDO");
  rows+=`<tr class="tot"><td>Resultado (lucro líquido)</td><td></td><td></td>${res.map(v=>`<td class="${v<0?"neg":""}">${brlK(v)}</td>`).join("")}<td class="${sumY(res)<0?"neg":""}">${brlK(sumY(res))}</td><td class="dim">${prevD?pc((sumY(res)-pvY("(=) LUCRO LÍQUIDO"))/Math.abs(pvY("(=) LUCRO LÍQUIDO")||1)):"—"}</td></tr>`;
  return head(`Planejamento orçamentário ${ANO}`, hist ? `Orçamento ${ANO} importado da planilha da empresa. Você pode calibrar conta a conta; o original fica preservado.` : "Projeção por centro de custo e conta a partir do realizado. Escolha o método de cada conta, aplique ajustes em % e corrija qualquer mês clicando na célula.",
    `<div class="ctl">${anoSel()} ${st} ${canEditPlan()?(planLocked()?`<button class="btn" id="btnReabrir">Reabrir para edição</button>`:`<button class="btn pri" id="btnAprovar">Aprovar orçamento</button>`):""}</div>`) +
  `${liveBanner()}<section class="grid g4">${kp("Receita orçada", sumY(get("RECEITA BRUTA")), pvY("RECEITA BRUTA"))}${kp("CMV orçado", sumY(get("(-) Custo da Mercadoria Vendida (CMV)")), pvY("(-) Custo da Mercadoria Vendida (CMV)"))}${kp("Despesas fixas orçadas", sumY(get("(-) DESPESAS FIXAS")), pvY("(-) DESPESAS FIXAS"))}${kp("Lucro líquido orçado", sumY(res), pvY("(=) LUCRO LÍQUIDO"))}</section>
  ${hist?"":`<section class="panel"><h2>Premissas da projeção</h2><div class="ctl" style="gap:16px">
     <label>Janela histórica <select id="pJan" ${lock?"disabled":""}>${[3,6,9,12].map(n=>`<option value="${n}" ${(+cfg.janela||6)===n?"selected":""}>${n} meses</option>`).join("")}</select></label>
     ${CANAIS.length?CANAIS.map(c=>`<label>Crescimento ${esc(c.nome)} <input type="number" data-gch="${c.id}" step="0.1" value="${(cfg.cresc||{})[c.id] ?? (c.id==="ifood"?cfg.cresc_ifood:c.id==="anota"?cfg.cresc_anota:0) ?? 0}" ${lock?"disabled":""}> % ao mês</label>`).join(""):`<label>Crescimento da receita <input type="number" id="pGg" step="0.1" value="${cfg.cresc_geral??0}" ${lock?"disabled":""}> % ao mês</label>`}</div>
     <p class="note">Base usada: ${winTxt} (${W.length} meses realizados). Receitas = média da janela × (1 + crescimento) por mês. CMV, deduções dos canais e impostos = % médio da receita na janela. Demais contas = média da janela. Valores manuais têm prioridade sobre o cálculo.</p></section>`}
  <div class="actions" style="justify-content:space-between"><span class="src">${lock&&canEditPlan()?"Orçamento aprovado: reabra para editar.":canEditPlan()?"Clique numa célula para digitar um valor do mês. Enter salva, Esc cancela, vazio volta ao calculado.":"Somente leitura."}</span><span id="liveStatus" class="status" role="status"></span></div>
  <section class="panel"><div class="tw"><table class="plan"><thead><tr><th>Centro de custo / conta</th><th style="text-align:left">Método</th><th>Ajuste %</th>${M.map(m=>`<th>${m}</th>`).join("")}<th>Total ${ANO}</th><th>vs ${ANO-1}</th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="src">Centros de custo e contas definidos em <a href="#config">Administração</a>. Realizado de base: histórico importado e arquivos conferidos em Realização.</p></section>`;
};
function bindOrcamento(){
  const main=document.getElementById("main");
  const as=document.getElementById("anoSel"); if(as) as.onchange=e=>{ setAno(+e.target.value); };
  main.querySelectorAll("[data-tg]").forEach(b=>b.onclick=()=>{ const g=b.dataset.tg; ui2.grpOpen[g]=ui2.grpOpen[g]===false; store.set("grpOpen",ui2.grpOpen); rerenderKeep(); });
  if (!canEditPlan() || planLocked()){ const rb=document.getElementById("btnReabrir"); if(rb) rb.onclick=()=>savePlanDoc({status:"rascunho"}); return; }
  const ab=document.getElementById("btnAprovar"); if(ab) ab.onclick=()=>{ if(ab.dataset.c!=="1"){ ab.dataset.c="1"; ab.textContent="Confirmar aprovação"; setTimeout(()=>{ab.dataset.c="";ab.textContent="Aprovar orçamento";},4000); return; } savePlanDoc({status:"aprovado", aprovadoEm:Date.now(), aprovadoPor:LIVE.me}); };
  const pj=document.getElementById("pJan"); if(pj) pj.onchange=()=>savePlanDoc({janela:+pj.value});
  main.querySelectorAll("[data-gch]").forEach(i=>i.onchange=()=>savePlanDoc({cresc:{...(planCfg(ANO).cresc||{}), [i.dataset.gch]:parseFloat(i.value)||0}}));
  const gg=document.getElementById("pGg"); if(gg) gg.onchange=()=>savePlanDoc({cresc_geral:parseFloat(gg.value)||0});
  main.querySelectorAll("[data-met]").forEach(s=>s.onchange=()=>saveContaCfg(s.dataset.met,{metodo:s.value}));
  main.querySelectorAll("[data-aj]").forEach(i=>i.onchange=()=>saveContaCfg(i.dataset.aj,{ajuste:parseBR(i.value)}));
  main.querySelectorAll("[data-fixo]").forEach(i=>i.onchange=()=>saveContaCfg(i.dataset.fixo,{fixo:parseBR(i.value)}));
  main.querySelectorAll("[data-pct]").forEach(i=>i.onchange=()=>saveContaCfg(i.dataset.pct,{pct:parseBR(i.value)}));
  const edit = td => {
    if (td.querySelector("input")) return;
    const id=td.dataset.c, m=+td.dataset.m, cur=planYear(ANO).P[id][m], ov=(contaCfg(ANO,id).ov||{});
    td.innerHTML=`<input class="inl num cellin" value="${ov[m]!=null?String(ov[m]).replace(".",","):""}" placeholder="${nf0.format(cur)}" inputmode="decimal" aria-label="Valor de ${esc(contaNome(id))} em ${M[m]}">`;
    const inp=td.querySelector("input"); inp.focus();
    let done=false;
    const fin = save => { if(done) return; done=true;
      if (!save){ rerenderKeep(); return; }
      const v=parseBR(inp.value); const nov={...ov}; if (v==null) delete nov[m]; else nov[m]=v;
      editingCell=null; saveContaCfg(id,{ov:nov}); };
    inp.onkeydown=e=>{ if(e.key==="Enter"){e.preventDefault();fin(true);} else if(e.key==="Escape"){fin(false);} else if(e.key==="Tab"){ fin(true); } };
    inp.onblur=()=>fin(true);
    editingCell={id,m};
  };
  main.querySelectorAll("td.ed").forEach(td=>{ td.onclick=()=>edit(td); td.onkeydown=e=>{ if(e.key==="Enter"){e.preventDefault();edit(td);} }; });
}
let editingCell=null;

/* ================= Acompanhamento (orçado × realizado por centro de custo e conta) ================= */
function acompDados(){
  const {R, closed: cl, imp} = realYear(ANO), {P} = planYear(ANO);
  const ytd = (a,i) => a.slice(0,i+1).reduce((s,x,k)=>s+(cl[k]?x:0),0);
  let rows="", alertas=[];
  for (const [g,gn] of GRUPOS){
    const rev=grupoPapel(g)==="receita", open=ui2.acGrp[g]===true;
    const gr=grpSum(R,g), gp=grpSum(P,g); const f=farol(rev?"RECEITA":"(-) x",gr[mes],gp[mes],rev), fa=farol(rev?"RECEITA":"(-) x",ytd(gr,mes),ytd(gp,mes),rev);
    const anoP=gp.reduce((s,x)=>s+x,0), uso=anoP?ytd(gr,mes)/anoP:0;
    rows+=`<tr class="tot grp"><td><button class="tg" data-atg="${g}" aria-expanded="${open}">${open?"▾":"▸"}</button> ${esc(gn)}</td><td>${brl(gp[mes])}</td><td>${brl(gr[mes])}</td><td class="${f.k==="cri"||f.k==="ate"?"neg":f.k==="fav"?"pos":""}">${brl(f.dv)}</td><td>${pill(f)}</td><td>${brl(ytd(gp,mes))}</td><td>${brl(ytd(gr,mes))}</td><td>${pill(fa)}</td><td style="text-align:left"><div class="bar" title="${pc(uso)} do orçamento anual"><span style="width:${Math.min(100,uso*100).toFixed(1)}%;${uso>1&&!rev?"background:var(--bad)":""}"></span></div></td><td>${G2DRE[g]&&CATS.includes(G2DRE[g])&&(f.k==="cri"||f.k==="ate")?`<a class="addlink" href="#relatorio" data-prefill="${esc(G2DRE[g])}">+ ação</a>`:""}</td></tr>`;
    for (const c of B.contas.filter(c=>c.g===g)){
      const r=R[c.id], p=P[c.id]; const fc=farol(rev?"RECEITA":"(-) x",r[mes],p[mes],rev);
      if ((fc.k==="cri") && Math.abs(fc.dv)>=Math.max(P_MIN(),1000)) alertas.push({c, f:fc, g});
      if (!open) continue;
      const fca=farol(rev?"RECEITA":"(-) x",ytd(r,mes),ytd(p,mes),rev);
      rows+=`<tr class="sub"><td>${esc(c.n)}${imp[c.id][mes]?` <span class="chip" title="Valor vindo de arquivo importado">importado</span>`:""}</td><td class="dim">${brl(p[mes])}</td><td>${brl(r[mes])}</td><td class="${fc.k==="cri"||fc.k==="ate"?"neg":fc.k==="fav"?"pos":""}">${brl(fc.dv)}</td><td>${pill(fc)}</td><td class="dim">${brl(ytd(p,mes))}</td><td>${brl(ytd(r,mes))}</td><td>${pill(fca)}</td><td></td><td></td></tr>`;
    }
  }
  alertas.sort((a,b)=>a.f.eff-b.f.eff);
  return {rows, alertas, R};
}
V.acompanhamento = () => {
  const {R, closed: cl} = realYear(ANO);
  if (!cl.some(Boolean)) return head(`Orçado × realizado ${ANO}`, "Acompanhamento do orçamento por centro de custo e conta.", `<div class="ctl">${anoSel()}</div>`) +
    `<div class="empty">Ainda não há mês realizado em ${ANO}. Envie os arquivos do primeiro mês em <a href="#realizacao">Realização</a>.</div>`;
  return head(`Orçado × realizado — ${MF[mes]} ${ANO}`, "Cada centro de custo e conta contra o orçamento do mês e do acumulado do ano. Abra um centro de custo para ver as contas.", mesSel()) + acompBody();
};
function acompBody(){
  const {rows, alertas, R} = acompDados();
  return `${alertas.length?`<section class="panel"><h2>Contas com desvio crítico <small>${MF[mes]}</small></h2><div class="tw"><table><thead><tr><th>Conta</th><th style="text-align:left">Centro de custo</th><th>Orçado</th><th>Realizado</th><th>Efeito no resultado</th></tr></thead><tbody>${alertas.slice(0,8).map(a=>`<tr><td>${esc(a.c.n)}</td><td style="text-align:left;font-family:var(--f-body)">${esc(GN[a.g])}</td><td class="dim">${brl(a.f.dv>0&&a.g!=="rec"?P_(a.c.id):P_(a.c.id))}</td><td>${brl(R[a.c.id][mes])}</td><td class="neg">${brl(a.f.eff)}</td></tr>`).join("")}</tbody></table></div></section>`:""}
  <section class="panel"><h2>Orçado × realizado <small>por centro de custo · abra um centro de custo para ver as contas</small></h2><div class="tw"><table><thead><tr><th>Centro de custo / conta</th><th>Orçado ${M[mes]}</th><th>Realizado ${M[mes]}</th><th>Desvio</th><th>Farol</th><th>Orçado acum.</th><th>Realizado acum.</th><th>Farol acum.</th><th style="text-align:left">Uso do orçamento anual</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
  <p class="src">Orçado: módulo Planejamento (${planCfg(ANO).status==="aprovado"?"aprovado":"rascunho"}). Realizado: histórico importado e arquivos conferidos. Farol com os limites definidos em DRE.</p></section>`;
}
const P_MIN = () => P.min;
const P_ = id => planYear(ANO).P[id][mes];
function bindAcomp(){
  const main=document.getElementById("main");
  const as=document.getElementById("anoSel"); if(as) as.onchange=e=>setAno(+e.target.value);
  main.querySelectorAll("[data-atg]").forEach(b=>b.onclick=()=>{ const g=b.dataset.atg; ui2.acGrp[g]=!ui2.acGrp[g]; store.set("acGrp",ui2.acGrp); rerenderKeep(); });
}
