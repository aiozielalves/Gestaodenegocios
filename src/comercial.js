/* ================= Painel comercial: portfólio × canal (engenharia de cardápio) ================= */
const QUAD = {
  est: {n:"Estrela", c:"var(--good)", d:"vende muito e deixa boa margem", a:"Proteger: manter em destaque, qualidade e preço."},
  bur: {n:"Burro de carga", c:"var(--warn)", d:"vende muito, mas deixa pouca margem", a:"Rever ficha técnica e preço, principalmente no iFood."},
  que: {n:"Quebra-cabeça", c:"var(--anota)", d:"boa margem, mas vende pouco", a:"Divulgar no canal próprio, foto e posição melhores no cardápio."},
  cao: {n:"Cão", c:"var(--bad)", d:"vende pouco e deixa pouca margem", a:"Repensar: combo, nova receita ou retirar do cardápio."}
};
function comercialDados(cat){
  const S=LIVE.snap; if(!S||!S.qtd||!S.port) return null;
  // produtos com categoria (linhas-título da aba de quantidades têm custo 0)
  let curCat=null; const port=Object.fromEntries(S.port.map(p=>[p.p,p]));
  const rows=[]; for(const x of S.qtd){ if(!x.c && !port[x.p]){ curCat=x.p; continue; } rows.push({...x, cat:(port[x.p]&&port[x.p].cat)||curCat||"Outros"}); }
  const cats=[...new Set(rows.filter(r=>port[r.p]).map(r=>r.cat))];
  const sel=cats.includes(cat)?cat:cats[0];
  const tot=M.map((_,k)=>rows.reduce((s,r)=>s+(r.q[k]||0),0));
  const meses=M.map((_,k)=>k).filter(k=>tot[k]>0);
  const ult=meses[meses.length-1], P=perGet("comercial",meses), L3=ks=>ks.map(k=>M[k]).join(", ");
  let base, A, B, txt;
  if(P.m==="mes"){ base=[P.k]; A=meses.filter(k=>k<P.k).slice(-3); B=base; txt=A.length?`vendas de ${MF[P.k].toLowerCase()} contra a média de ${L3(A)}`:`vendas de ${MF[P.k].toLowerCase()} (sem meses anteriores para comparar)`; }
  else if(P.m==="3m"){ base=meses.slice(-3); A=meses.slice(-6,-3); B=base; txt=`média de ${L3(base)} contra os 3 meses anteriores`; }
  else { base=meses; A=meses.length>=4?meses.slice(0,3):[]; B=meses.slice(-3); txt=`média mensal de ${meses.length} meses com vendas em ${ANO}${A.length?`; tendência: ${L3(B)} contra ${L3(A)}`:""}`; }
  // peso do iFood nas vendas: receita dos meses do período (fechados) ou do último mês fechado
  let kms=base.filter(k=>closed[k]); if(!kms.length&&lastClosed>=0) kms=[lastClosed]; const km=kms[kms.length-1];
  const kmTxt=kms.length===1?MF[kms[0]].toLowerCase():`${MF[kms[0]].toLowerCase()} a ${MF[kms[kms.length-1]].toLowerCase()}`;
  let wIf=0, ifNome="iFood", propNome="canal próprio";
  if (D.canais && D.canais.length && kms.length){ const rs=D.canais.map(c=>({n:c.ch.nome, r:kms.reduce((t,k)=>t+line(c.linhas,"RECEITA BRUTA").v[k],0)})); const t=rs.reduce((s,x)=>s+x.r,0); const fi=rs.find(x=>/ifood/i.test(x.n)); if(fi&&t){ wIf=fi.r/t; ifNome=fi.n; } const pr=rs.filter(x=>x!==fi).map(x=>x.n); if(pr.length) propNome=pr.join(" / "); }
  const vis=store.get("comVis","pond");
  const avg=(r,ks)=>ks.length?ks.reduce((s,k)=>s+(r.q[k]||0),0)/ks.length:0;
  const itens=rows.filter(r=>r.cat===sel && port[r.p]).map(r=>{ const p=port[r.p], c=p.c||r.c;
    const mcP=p.v-c, mcI=p.rec?p.rec-c:null, mcW=vis==="ifood"?(mcI??mcP):vis==="proprio"?mcP:wIf*(mcI??mcP)+(1-wIf)*mcP;
    const q=avg(r,base), tA=avg(r,A), tB=avg(r,B), qTot=base.reduce((t,k)=>t+(r.q[k]||0),0);
    return {p:r.p, qm:r.q, q, tA, tB, qTot, tr:tA?(tB-tA)/tA:null, serie:meses.map(k=>r.q[k]||0), c, v:p.v, ifr:p.ifr, rec:p.rec, sug:p.sug, def:p.def, mcP, mcI, mcW, cmv:p.v?c/p.v:null, mcTot:q*mcW}; }).filter(x=>x.q>0||x.tA>0);
  const N=itens.length, qT=itens.reduce((s,x)=>s+x.q,0), popLim=qT?0.7*qT/N:0;
  const mcLim=qT?itens.reduce((s,x)=>s+x.q*x.mcW,0)/qT:0;
  for(const x of itens){ const pop=x.q>=popLim, mc=x.mcW>=mcLim; x.k=pop&&mc?"est":pop?"bur":mc?"que":"cao"; }
  return {cats, sel, itens, meses, base, A, B, txt, P, ult, wIf, ifNome, propNome, popLim, mcLim, qT, km, kmTxt, fat:P.m==="ano"?base.length:1, vis};
}
function comSugestoes(X){
  const S=[];
  for(const x of X.itens){
    if(x.def<0 && x.q>=X.popLim*0.5) S.push({ty:"preco", k:"cri", imp:-x.def*x.q*X.wIf, t:`Reajustar ${x.p} no ${X.ifNome}: de R$ ${nf2.format(x.ifr)} para perto de R$ ${nf2.format(x.sug)}.`, d:`Hoje recebe R$ ${nf2.format(-x.def)} a menos por unidade do que precisa para manter a margem.`});
    if(x.k==="bur" && x.cmv>0.33) S.push({k:"ate", imp:0.08*x.c*x.q, t:`Baixar o custo de ${x.p} (CMV ${pc(x.cmv)} no balcão).`, d:`Vende ${nf0.format(x.q)} por mês: 8% a menos no custo da ficha somam isto por mês.`});
    if(x.k==="que" && x.mcP>X.mcLim) S.push({k:"fav", imp:0.15*x.q*x.mcP, t:`Divulgar ${x.p} no ${X.propNome}.`, d:`Deixa R$ ${nf2.format(x.mcP)} por unidade no canal próprio; vender 15% a mais rende isto por mês.`});
    if(x.k==="cao" && x.tr!=null && x.tr<-0.1) S.push({k:"ate", imp:0, t:`Repensar ${x.p}: vendas caíram ${pc(-x.tr,0)} e a margem é baixa.`, d:`Candidato a sair do cardápio ou virar combo.`});
    if(x.k==="est" && x.tr!=null && x.tr<-0.1) S.push({k:"ate", imp:(x.tA-x.tB)*x.mcW, t:`Investigar a queda de ${x.p} (${pc(x.tr,0)}).`, d:`É uma estrela: recuperar o volume anterior devolve esta margem por mês.`});
  }
  S.sort((a,b)=>b.imp-a.imp); const n={}; return S.filter(s=>{ const t=s.ty||s.t.split(" ")[0]; n[t]=(n[t]||0)+1; return n[t]<=4; });
}
const spark=(v,tr,w=90,h=22)=>{ const mx=Math.max(...v,1), mn=Math.min(...v,0); if(v.length<2) return ""; const pts=v.map((y,i)=>`${(i/(v.length-1)*(w-4)+2).toFixed(1)},${(h-2-(y-mn)/(mx-mn||1)*(h-4)).toFixed(1)}`).join(" "); const up=tr==null?v[v.length-1]>=v[Math.max(0,v.length-4)]:tr>=0;
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${up?"var(--good)":"var(--bad)"}" stroke-width="1.6"/></svg>`; };
function matriz(X){
  const W=640,H=330,L=58,R=14,T=14,B=34, it=X.itens; if(!it.length) return "";
  const selP=ui.comProd, selQ=ui.comQuad, foco=x=>(!selP||x.p===selP)&&(!selQ||x.k===selQ);
  const xm=Math.max(...it.map(x=>x.q))*1.08, ymx=Math.max(...it.map(x=>x.mcW))*1.1, ymn0=Math.min(...it.map(x=>x.mcW)), ymn=ymn0-(ymx-ymn0)*0.12;
  const sx=v=>L+v/xm*(W-L-R), sy=v=>T+(1-(v-ymn)/(ymx-ymn))*(H-T-B);
  const mt=Math.max(...it.map(x=>x.mcTot),1);
  const top=new Set(selP?[selP]:selQ?it.filter(x=>x.k===selQ).map(x=>x.p):it.slice().sort((a,b)=>b.q-a.q).slice(0,6).concat(it.filter(x=>x.k==="que").slice(0,2)).map(x=>x.p));
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Matriz de engenharia de cardápio">`;
  s+=`<rect x="${sx(X.popLim)}" y="${T}" width="${W-R-sx(X.popLim)}" height="${sy(X.mcLim)-T}" fill="var(--good-bg)" opacity=".5"/>`;
  s+=`<line x1="${sx(X.popLim)}" x2="${sx(X.popLim)}" y1="${T}" y2="${H-B}" stroke="var(--muted)" stroke-dasharray="4 3"/><line x1="${L}" x2="${W-R}" y1="${sy(X.mcLim)}" y2="${sy(X.mcLim)}" stroke="var(--muted)" stroke-dasharray="4 3"/>`;
  s+=`<text x="${W-R-4}" y="${T+14}" text-anchor="end" class="ql">Estrelas</text><text x="${L+6}" y="${T+14}" class="ql">Quebra-cabeças</text><text x="${W-R-4}" y="${H-B-6}" text-anchor="end" class="ql">Burros de carga</text><text x="${L+6}" y="${H-B-6}" class="ql">Cães</text>`;
  s+=`<text x="${(L+W-R)/2}" y="${H-6}" text-anchor="middle">unidades vendidas por mês →</text><text x="14" y="${(T+H-B)/2}" text-anchor="middle" transform="rotate(-90 14 ${(T+H-B)/2})">${X.vis==="ifood"?"margem no iFood":X.vis==="proprio"?"margem no canal próprio":"margem por unidade"} (R$) →</text>`;
  for(const x of it.slice().sort((a,b)=>b.mcTot-a.mcTot)){ const r=4+10*Math.sqrt(Math.max(0,x.mcTot)/mt);
    const f=foco(x), sel=x.p===selP;
    s+=`<circle class="mb" data-prod="${esc(x.p)}" tabindex="0" role="button" aria-label="${esc(x.p)}, ${QUAD[x.k].n}" cx="${sx(x.q)}" cy="${sy(x.mcW)}" r="${(r+(sel?2:0)).toFixed(1)}" fill="${QUAD[x.k].c}" fill-opacity="${f?.8:.15}" stroke="${sel?"var(--fg)":"var(--surface)"}" stroke-width="${sel?2.5:1.2}"><title>${esc(x.p)} · ${QUAD[x.k].n}\n${nf0.format(x.q)} un/mês · margem R$ ${nf2.format(x.mcW)}/un · R$ ${nf0.format(x.mcTot)}/mês</title></circle>`;
    if(top.has(x.p)){ const nm=esc(x.p.replace(/^Pizza /,"")), dir=sx(x.q)>W*0.78; s+=`<text x="${dir?sx(x.q)-r-3:sx(x.q)+r+3}" y="${sy(x.mcW)+4}" class="dl" ${dir?'text-anchor="end"':""}>${nm}</text>`; } }
  return s+`</svg>`;
}
V.comercial = () => {
  if (!LIVE.snap) return snapVazio("Painel comercial");
  const X=comercialDados(store.get("comCat","Pizzas")); if(!X||!X.itens.length) return head("Painel comercial","") + `<div class="empty">Sem vendas por produto importadas.</div>`;
  const SG=comSugestoes(X), it=X.itens;
  const cnt=k=>it.filter(x=>x.k===k).length;
  const qUlt=it.reduce((s,x)=>s+(x.serie[x.serie.length-1]||0),0), qAnt=it.reduce((s,x)=>s+x.tA,0), qB=it.reduce((s,x)=>s+x.tB,0), qMed=X.qT, qTotal=it.reduce((s,x)=>s+x.qTot,0);
  const mcP=X.qT?it.reduce((s,x)=>s+x.q*x.mcP,0)/X.qT:0, comI=it.filter(x=>x.mcI!=null), qI=comI.reduce((s,x)=>s+x.q,0), mcI=qI?comI.reduce((s,x)=>s+x.q*x.mcI,0)/qI:null;
  const abaixo=it.filter(x=>x.def<0);
  const kpi=(lab,val,sub,k)=>`<div class="panel kpi"><span class="lab">${lab}</span><span class="val">${val}</span><span class="sub">${k?`<span class="pill p-${k}">${k==="fav"?"ok":k==="cri"?"crítico":"atenção"}</span> `:""}${sub}</span></div>`;
  const tr=qAnt?(qB-qAnt)/qAnt:null, pm=X.P.m, perNome=pm==="mes"?`${MF[X.P.k]} ${ANO}`:pm==="3m"?"últimos 3 meses":`ano ${ANO}`;
  const movers=it.filter(x=>x.tr!=null&&x.tA>=X.popLim*0.3).sort((a,b)=>b.tr-a.tr);
  return head(`Painel comercial — ${X.sel} · ${perNome}`, `Portfólio por canal: o que vende, o que dá margem e o que fazer. Base: ${X.txt}.`, `<div class="ctl">${perSel("comercial",X.meses,X.P,[["mes","Mês"],["3m","Últimos 3 meses"],["ano","Ano"]])}<label for="comCat">Categoria</label><select id="comCat">${X.cats.map(c=>`<option ${c===X.sel?"selected":""}>${esc(c)}</option>`).join("")}</select></div>`) +
  `<section class="grid g4">
    ${kpi(pm==="mes"?"Vendas no mês":pm==="ano"?"Vendas no ano":"Vendas por mês", `${nf0.format(pm==="ano"?qTotal:qMed)} un`, (pm==="ano"?`média ${nf0.format(qMed)} un/mês · `:"")+(tr!=null?`<span class="${tr>=0?"pos":"neg"}">${tr>=0?"+":""}${pc(tr)}</span> ${pm==="mes"?"vs média dos meses anteriores":pm==="ano"?"últimos 3 meses vs 3 primeiros":"vs 3 meses anteriores"} · `:"")+`${it.length} itens`, tr==null?null:tr>=-0.03?"fav":tr>=-0.1?"ate":"cri")}
    ${kpi("Margem por unidade", `R$ ${nf2.format(mcP)}`, mcI!=null?`no ${esc(X.propNome)} · no ${esc(X.ifNome)} R$ ${nf2.format(mcI)} (${pc(mcP?(mcI-mcP)/mcP:0,0)})`:"canal próprio", mcI!=null&&mcI<mcP*0.75?"ate":null)}
    ${kpi("Estrelas do portfólio", `${cnt("est")} de ${it.length}`, `${cnt("bur")} burros de carga · ${cnt("que")} quebra-cabeças · ${cnt("cao")} cães`, cnt("est")>=it.length*0.25?"fav":"ate")}
    ${kpi(`Preço abaixo no ${esc(X.ifNome)}`, `${abaixo.length} de ${it.length}`, abaixo.length?`perda estimada ${brlK(abaixo.reduce((s,x)=>s-x.def*x.q*X.wIf,0)*X.fat)}${X.fat>1?" no ano":"/mês"}`:"todos no preço sugerido", abaixo.length>it.length/2?"cri":abaixo.length?"ate":"fav")}
  </section>
  <section class="grid gmain">
    <div class="panel"><div class="mhead"><h2>Matriz do portfólio <small>clique num produto para ver o detalhe</small></h2><div class="ctl"><label for="comVis">Margem</label><select id="comVis">${[["pond","Ponderada pelos canais"],["proprio","Canal próprio"],["ifood","iFood"]].map(([v,n])=>`<option value="${v}" ${X.vis===v?"selected":""}>${n}</option>`).join("")}</select></div></div>
      <div class="qchips">${Object.entries(QUAD).map(([k,q])=>`<button class="qchip" data-quad="${k}" aria-pressed="${ui.comQuad===k}"><span class="dot" style="background:${q.c}"></span>${q.n} ${cnt(k)}</button>`).join("")}</div>
      <div class="chart matriz">${matriz(X)}</div>
      <p class="src">Margem por unidade ponderada pelo peso dos canais em ${X.kmTxt} (${esc(X.ifNome)} ${pc(X.wIf,0)} das vendas): no ${esc(X.ifNome)} usa o valor recebido depois de taxas; no canal próprio, o preço de balcão. Linhas: 70% da popularidade média e margem média ponderada. Tamanho da bolha = margem total no mês. A popularidade é a venda total do produto (a planilha não separa unidades por canal).</p></div>
    <div class="panel">${(()=>{ const x=ui.comProd&&it.find(y=>y.p===ui.comProd); return x?prodCard(x,X):`<h2>O que cada quadrante pede</h2><ul class="quads">${Object.entries(QUAD).filter(([k])=>!ui.comQuad||k===ui.comQuad).map(([k,q])=>`<li><span class="dot" style="background:${q.c}"></span><div><b>${q.n}</b> <span class="dim">${cnt(k)} itens · ${q.d}</span><br>${q.a}<br>${it.filter(x=>x.k===k).sort((a,b)=>b.mcTot-a.mcTot).slice(0,ui.comQuad?99:5).map(x=>`<button class="plink" data-prod="${esc(x.p)}">${esc(x.p)}</button>`).join(" ")||"—"}</div></li>`).join("")}</ul>`; })()}</div>
  </section>
  <section class="panel"><h2>Sugestões <small>em ordem de impacto estimado no resultado do mês</small></h2>
    ${SG.length?`<ol class="prio">${SG.slice(0,8).map(s=>`<li class="pr-${s.k}"><b>${esc(s.t)}</b><span>${esc(s.d)}${s.imp>0?` <b class="pos">≈ ${brlK(s.imp)}/mês</b>`:""}</span><a class="addlink" href="#relatorio" data-prefill="${esc(PAPEL_DRE&&PAPEL_DRE.cmv||"")}">+ criar ação</a></li>`).join("")}</ol>`:`<p class="note">Nenhuma sugestão relevante para esta categoria.</p>`}
  </section>
  <section class="grid g2">
    <div class="panel"><h2>Crescendo</h2>${trTable(movers.slice(0,6))}</div>
    <div class="panel"><h2>Caindo</h2>${trTable(movers.slice(-6).reverse().filter(x=>x.tr<0))}</div>
  </section>
  <details class="panel"><summary><b>Todos os itens de ${esc(X.sel)}</b> <small class="dim">vendas, custo, preço e margem por canal</small></summary><div class="tw"><table><thead><tr><th>Produto</th><th style="text-align:left">Quadrante</th><th>${pm==="mes"?"Unidades":pm==="ano"?"Un no ano":"Un/mês"}</th><th>Tendência</th><th style="text-align:left">Meses</th><th>Custo</th><th>CMV balcão</th><th>Margem própria</th><th>Margem ${esc(X.ifNome)}</th><th>Preço ${esc(X.ifNome)}</th><th>Sugerido</th></tr></thead><tbody>
    ${it.slice().sort((a,b)=>b.mcTot-a.mcTot).map(x=>`<tr><td><button class="plink" data-prod="${esc(x.p)}">${esc(x.p)}</button></td><td style="text-align:left"><span class="pill" style="background:color-mix(in srgb, ${QUAD[x.k].c} 16%, transparent)">${QUAD[x.k].n}</span></td><td>${nf0.format(pm==="ano"?x.qTot:x.q)}</td><td class="${x.tr==null?"dim":x.tr>=0?"pos":"neg"}">${x.tr==null?"—":(x.tr>=0?"+":"")+pc(x.tr,0)}</td><td style="text-align:left">${spark(x.serie,x.tr)}</td><td>${nf2.format(x.c)}</td><td class="${x.cmv>0.35?"neg":""}">${pc(x.cmv)}</td><td>${nf2.format(x.mcP)}</td><td class="${x.mcI!=null&&x.mcI<x.mcP*0.7?"neg":""}">${x.mcI!=null?nf2.format(x.mcI):"—"}</td><td>${x.ifr?nf2.format(x.ifr):"—"}</td><td class="dim">${x.sug?nf2.format(x.sug):"—"}</td></tr>`).join("")}
    </tbody></table></div><p class="src">Fontes: quantidades da aba <code>Entrada - Saipos</code>, custos e preços do <code>Portfólio</code> (análise de CMV). Meses sem vendas importadas ficam fora das médias.</p></details>`;
};
const trTable = arr => arr.length?`<div class="tw"><table><tbody>${arr.map(x=>`<tr><td>${esc(x.p)}</td><td style="text-align:left">${spark(x.serie,x.tr)}</td><td>${nf0.format(x.tA)} → ${nf0.format(x.tB)}</td><td class="${x.tr>=0?"pos":"neg"}">${x.tr>=0?"+":""}${pc(x.tr,0)}</td></tr>`).join("")}</tbody></table></div>`:`<p class="note">Nenhum item.</p>`;

/* ---------- Precificação em três dimensões: margem, volume e concorrência ---------- */
// Concorrência: lida da planilha (aba de pesquisa de preços, quando existir e for sincronizada).
// Formato esperado em LIVE.snap.conc: [{p:"Pizza calabresa", canal:"ifood"|"proprio", conc:"Nome", preco:69.9, data:"2026-12-01"}]
function concPrecos(prod){
  const L=[...((LIVE.snap&&LIVE.snap.conc)||[]), ...(LIVE.conc||[])].filter(c=>c.p===prod && c.preco>0);
  const ult={}; for(const c of L){ const k=(c.conc||"").trim().toLowerCase()+"|"+c.canal; if(!ult[k]||String(c.data||"")>String(ult[k].data||"")) ult[k]=c; }
  const it=Object.values(ult); if(!it.length) return null;
  const med=a=>{ if(!a.length) return null; const v=a.map(c=>c.preco).sort((x,y)=>x-y), m=v.length>>1; return v.length%2?v[m]:(v[m-1]+v[m])/2; };
  const pr=it.filter(c=>c.canal!=="ifood"), fi=it.filter(c=>c.canal==="ifood");
  return {proprio:med(pr), ifood:med(fi), n:it.length, lista:it};
}
const PREC = {
  cap: {est:0.10, bur:0.06, que:0, cao:0},          // reajuste máximo por rodada que o volume aguenta
  tol: {est:0.05, bur:0.00, que:-0.05, cao:-0.05},  // posição tolerada frente à mediana dos concorrentes
  vol: {est:"vende bem e deixa boa margem: aguenta reajuste de até 10% por rodada.",
        bur:"volume alto e sensível a preço: reajuste em degraus de até 6%, acompanhando as vendas.",
        que:"já vende pouco: subir o preço derruba mais o volume. Segurar o preço e divulgar.",
        cao:"vende pouco e deixa pouca margem: rever receita, combo ou retirada antes de mexer no preço."}
};
const p90=v=>{ let r=Math.floor(v)+0.9; if(r<v-0.001) r+=1; return r; };
function precoRec(x,X){
  const alvo=store.get("cmvAlvo",0.30), taxa=(x.ifr&&x.rec)?1-x.rec/x.ifr:null, C=concPrecos(x.p);
  const cap=PREC.cap[x.k]*((x.tr!=null&&x.tr<-0.1)?0.5:1), tol=PREC.tol[x.k];
  const canal=(id,nome,atual,margem,med)=>{
    if(!atual) return null;
    const tetoV=atual*(1+cap), tetoC=med?med*(1+tol):null;
    let alvoP=Math.min(Math.max(margem,atual), tetoV, tetoC??Infinity), rec=Math.max(atual, alvoP);
    if(tetoC!=null && atual>tetoC*1.02 && (x.k==="que"||x.k==="cao")) rec=Math.max(tetoC, x.c/0.5); // acima do mercado e vendendo pouco: aproximar do mercado
    rec=Math.abs(rec-atual)<0.05?atual:(rec>atual?p90(rec):Math.round(rec*10)/10);
    const dims=[
      {d:"Margem", k:margem>atual*1.005?"ate":"fav", v:margem, t:margem>atual*1.005?`pede R$ ${nf2.format(margem)} para ${id==="ifood"?"receber o mesmo que no balcão, depois das taxas":`CMV de ${pc(alvo,0)}`}`:`o preço atual já cobre ${id==="ifood"?"as taxas do marketplace":`o CMV-alvo de ${pc(alvo,0)}`}`},
      {d:"Volume", k:cap>0?"fav":"ate", v:cap>0?tetoV:atual, t:cap>0?`aceita até R$ ${nf2.format(tetoV)} nesta rodada (${QUAD[x.k].n.toLowerCase()}${x.tr!=null&&x.tr<-0.1?", vendas caindo: degrau reduzido":""})`:`segurar o preço: ${QUAD[x.k].n.toLowerCase()}`},
      med?{d:"Concorrência", k:atual<=tetoC?"fav":"ate", v:tetoC, t:`mediana dos concorrentes R$ ${nf2.format(med)} (estamos ${atual>=med?"+":""}${pc(atual/med-1,0)}); teto R$ ${nf2.format(tetoC)}`}
         :{d:"Concorrência", k:null, v:null, t:"aguardando pesquisa de preços dos concorrentes"}
    ];
    return {id, nome, atual, rec, delta:rec-atual, dims};
  };
  const b=canal("proprio", X.propNome, x.v, x.c/alvo, C&&C.proprio);
  const recB=b?Math.max(b.rec,x.v):x.v;
  const i=taxa!=null?canal("ifood", X.ifNome, x.ifr, recB/(1-taxa), C&&C.ifood):null;
  const imp=(b?b.delta*x.q*(1-X.wIf):0)+(i?i.delta*(1-taxa)*x.q*X.wIf:0);
  return {alvo, taxa, cap, canais:[b,i].filter(Boolean), imp, conc:C};
}
const dimChip=d=>`<span class="pill ${d.k?"p-"+d.k:""}" title="${esc(d.t)}">${d.d}</span>`;
function precoBloco(x,X){
  const R=precoRec(x,X);
  return `<div class="precos">${R.canais.map(c=>`<div class="pcan"><div class="pcab"><b>${esc(c.nome)}</b><span>R$ ${nf2.format(c.atual)} → <b class="${c.delta>0?"pos":""}">R$ ${nf2.format(c.rec)}</b>${c.delta?` <small class="dim">(${c.delta>0?"+":""}${pc(c.delta/c.atual,0)})</small>`:` <small class="dim">manter</small>`}</span></div>
    <ul class="dims">${c.dims.map(d=>`<li><span class="dot" style="background:${d.k==="fav"?"var(--good)":d.k==="ate"?"var(--warn)":"var(--line)"}"></span><b>${d.d}:</b> ${esc(d.t)}</li>`).join("")}</ul></div>`).join("")}
    <p class="src">Recomendação = o menor entre o que a margem pede, o que o volume aguenta e o teto da concorrência, nunca abaixo do preço atual (exceto item que vende pouco e está acima do mercado). ${R.imp>0?`Efeito estimado: <b class="pos">≈ ${brlK(R.imp)}/mês</b>, antes de qualquer reação no volume.`:""}</p></div>`;
}
function prodCard(x,X){
  const it=X.itens, tot=it.reduce((s,y)=>s+Math.max(0,y.mcTot),0), rank=it.slice().sort((a,b)=>b.mcTot-a.mcTot).findIndex(y=>y.p===x.p)+1;
  return `<div class="pcard"><div class="pc-top"><button class="btn" id="comVoltar">← Quadrantes</button><select id="comProdSel" aria-label="Produto">${it.slice().sort((a,b)=>a.p.localeCompare(b.p)).map(y=>`<option ${y.p===x.p?"selected":""}>${esc(y.p)}</option>`).join("")}</select></div>
    <h3>${esc(x.p)} <span class="pill" style="background:color-mix(in srgb, ${QUAD[x.k].c} 18%, transparent)">${QUAD[x.k].n}</span></h3>
    <p class="dim">${QUAD[x.k].d}. ${QUAD[x.k].a}</p>
    <div class="chart">${chart({labels:M,h:120,fmt:v=>nf0.format(v),active:X.P.m==="mes"?X.P.k:-1,bars:[{n:"Unidades",c:QUAD[x.k].c,v:M.map((_,k)=>x.qm[k]||null)}]})}</div>
    <div class="mini">
      <div><span>Unidades/mês</span><b>${nf0.format(x.q)}</b><small class="${x.tr==null?"dim":x.tr>=0?"pos":"neg"}">${x.tr==null?"sem comparação":(x.tr>=0?"+":"")+pc(x.tr,0)+" tendência"}</small></div>
      <div><span>CMV balcão</span><b class="${x.cmv>0.35?"neg":""}">${pc(x.cmv)}</b><small class="dim">custo R$ ${nf2.format(x.c)}</small></div>
      <div><span>Margem/un</span><b>R$ ${nf2.format(x.mcP)}</b><small class="dim">${x.mcI!=null?`${esc(X.ifNome)} R$ ${nf2.format(x.mcI)}`:"só canal próprio"}</small></div>
      <div><span>Margem no mês</span><b>${brlK(x.mcTot)}</b><small class="dim">${rank}º de ${it.length} · ${pc(tot?Math.max(0,x.mcTot)/tot:0,0)} da categoria</small></div>
    </div>
    <h4>Preço recomendado</h4>${precoBloco(x,X)}
    <div class="actions"><a class="addlink" href="#produtos" data-concp="${esc(x.p)}">+ registrar preço de concorrente</a><a class="addlink" href="#relatorio" data-prefill="${esc(PAPEL_DRE&&PAPEL_DRE.cmv||"")}">+ criar ação para este produto</a></div></div>`;
}
function bindComercial(){
  const s=document.getElementById("comCat"); if(s) s.onchange=()=>{ store.set("comCat",s.value); ui.comProd=null; ui.comQuad=null; render(); };
  const v=document.getElementById("comVis"); if(v) v.onchange=()=>{ store.set("comVis",v.value); rerenderKeep(); };
  const sel=p=>{ ui.comProd=p; ui.comQuad=null; rerenderKeep(); };
  document.querySelectorAll("#main [data-prod]").forEach(el=>{ el.onclick=()=>sel(el.dataset.prod===ui.comProd?null:el.dataset.prod); el.onkeydown=e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); el.onclick(); } }; });
  document.querySelectorAll("#main [data-quad]").forEach(el=>el.onclick=()=>{ ui.comQuad=ui.comQuad===el.dataset.quad?null:el.dataset.quad; ui.comProd=null; rerenderKeep(); });
  const ps=document.getElementById("comProdSel"); if(ps) ps.onchange=()=>sel(ps.value);
  const bv=document.getElementById("comVoltar"); if(bv) bv.onclick=()=>sel(null);
  document.querySelectorAll("#main [data-concp]").forEach(a=>a.onclick=()=>{ ui.concProd=a.dataset.concp; store.set("cat",store.get("comCat","Pizzas")); ui.goPesquisa=true; });
}
function bindPreco(){
  const a=document.getElementById("cmvAlvo"); if(a) a.onchange=()=>{ const v=+a.value; if(v>=10&&v<=60){ store.set("cmvAlvo",v/100); rerenderKeep(); } };
  const f=document.getElementById("concForm");
  if(f) f.onsubmit=e=>{ e.preventDefault(); const g=id=>f.querySelector("#"+id).value.trim();
    const preco=parseFloat(g("cfPreco").replace(/\./g,"").replace(",",".")), conc=g("cfConc");
    if(!conc||!(preco>0)){ setStatus("Informe o concorrente e um preço válido.", true); return; }
    const d={p:g("cfProd"), conc, canal:g("cfCanal"), preco:Math.round(preco*100)/100, data:g("cfData")||today(), obs:g("cfObs"), criadoEm:Date.now(), criadoPor:LIVE.me};
    write(async()=>{ await LIVE.db.collection("concorrencia").add(d); ui.concProd=d.p; ui.concCanal=d.canal; ui.concConc=conc; rerenderKeep(); }, "Preço registrado.");
  };
  document.querySelectorAll("#main [data-cdel]").forEach(b=>b.onclick=()=>{ const id=b.dataset.cdel;
    if(ui.concDel!==id){ ui.concDel=id; b.textContent="Confirmar exclusão"; b.classList.add("danger"); return; }
    ui.concDel=null; write(()=>LIVE.db.doc("concorrencia/"+id).delete(), "Registro excluído."); });
  const ex=document.getElementById("concCsv");
  if(ex) ex.onclick=async()=>{ const dl=await claude.use("downloads"); if(!dl){ setStatus("Download indisponível nesta visualização.", true); return; }
    const q=v=>`"${String(v??"").replace(/"/g,'""')}"`, L=(LIVE.conc||[]).slice().sort((x,y)=>(x.p+x.data).localeCompare(y.p+y.data));
    const csv="\ufeffProduto;Concorrente;Canal;Preço;Data;Observação\n"+L.map(c=>[c.p,c.conc,c.canal==="ifood"?"iFood":"Canal próprio",String(c.preco).replace(".",","),c.data,c.obs].map(q).join(";")).join("\n");
    try{ await dl.save({filename:`pesquisa-concorrencia-${slugId(CFG.empresa.nome)}-${today()}.csv`, data:csv}); }catch(e){ if(e.code!=="declined") setStatus("Não foi possível baixar ("+e.code+").", true); } };
}
function concSecao(sel){
  const X=comercialDados(sel); const port=(LIVE.snap&&LIVE.snap.port||[]).filter(p=>p.cat===sel); if(!port.length) return "";
  const nomes=new Set(port.map(p=>p.p)), L=(LIVE.conc||[]).filter(c=>nomes.has(c.p)).sort((a,b)=>String(b.data).localeCompare(String(a.data))||a.p.localeCompare(b.p));
  const ro=readOnly(), pp=Object.fromEntries(port.map(p=>[p.p,p])), concs=[...new Set((LIVE.conc||[]).map(c=>c.conc))].sort();
  const nosso=c=>{ const p=pp[c.p]; return p?(c.canal==="ifood"?p.ifr:p.v):null; };
  const prodSel=ui.concProd&&nomes.has(ui.concProd)?ui.concProd:(ui.comProd&&nomes.has(ui.comProd)?ui.comProd:port[0].p);
  return `<section class="panel" id="pesquisa"><h2>Pesquisa de concorrência <small>${esc(sel)} · ${L.length} preços registrados</small></h2>
    ${ro?"":`<form id="concForm" class="cform">
      <label>Produto<select id="cfProd">${port.map(p=>`<option ${p.p===prodSel?"selected":""}>${esc(p.p)}</option>`).join("")}</select></label>
      <label>Concorrente<input id="cfConc" list="cfConcL" required placeholder="nome da pizzaria" value="${esc(ui.concConc||"")}"><datalist id="cfConcL">${concs.map(c=>`<option value="${esc(c)}">`).join("")}</datalist></label>
      <label>Canal<select id="cfCanal"><option value="ifood" ${ui.concCanal!=="proprio"?"selected":""}>iFood</option><option value="proprio" ${ui.concCanal==="proprio"?"selected":""}>Balcão / delivery próprio</option></select></label>
      <label>Preço (R$)<input id="cfPreco" inputmode="decimal" required placeholder="0,00" style="width:90px"></label>
      <label>Data<input id="cfData" type="date" value="${today()}"></label>
      <label class="grow">Observação<input id="cfObs" placeholder="tamanho, borda, promoção…"></label>
      <button class="btn pri" type="submit">Adicionar</button>
    </form>`}
    ${L.length?`<div class="tw"><table><thead><tr><th>Produto</th><th style="text-align:left">Concorrente</th><th style="text-align:left">Canal</th><th>Preço deles</th><th>Nosso preço</th><th>Diferença</th><th>Data</th><th style="text-align:left">Observação</th>${ro?"":"<th></th>"}</tr></thead><tbody>
      ${L.map(c=>{ const n=nosso(c), d=n?n/c.preco-1:null; return `<tr><td>${esc(c.p)}</td><td style="text-align:left">${esc(c.conc)}</td><td style="text-align:left">${c.canal==="ifood"?"iFood":"Canal próprio"}</td><td>${nf2.format(c.preco)}</td><td>${n?nf2.format(n):"—"}</td><td class="${d==null?"dim":d>0.05?"neg":d<-0.05?"pos":""}">${d==null?"—":(d>=0?"+":"")+pc(d,0)}</td><td>${fmtDate(c.data)}</td><td style="text-align:left" class="dim">${esc(c.obs||"")}</td>${ro?"":`<td><button class="linkbtn" data-cdel="${esc(c.id)}">Excluir</button></td>`}</tr>`; }).join("")}
    </tbody></table></div>`:`<p class="note">Nenhum preço registrado ainda para ${esc(sel)}. Cada preço lançado aqui entra na dimensão de concorrência da recomendação (vale o registro mais recente de cada concorrente e canal).</p>`}
    <div class="actions"><button class="btn" id="concCsv" ${(LIVE.conc||[]).length?"":"disabled"}>Baixar pesquisa (CSV)</button><span id="liveStatus" class="status" role="status"></span></div>
    <p class="src">Diferença = nosso preço contra o do concorrente (positivo: estamos mais caros). O CSV leva a pesquisa de todas as categorias, para guardar junto da planilha.</p></section>`;
}
function precoSecao(sel){
  const X=comercialDados(sel); if(!X||!X.itens.length||X.sel!==sel) return "";
  const alvo=store.get("cmvAlvo",0.30), rows=X.itens.map(x=>({x,R:precoRec(x,X)})).sort((a,b)=>b.R.imp-a.R.imp), comC=rows.filter(r=>r.R.conc).length;
  const imp=rows.reduce((s,r)=>s+Math.max(0,r.R.imp),0), sobem=rows.filter(r=>r.R.canais.some(c=>c.delta>0)).length;
  const cel=c=>c?`${nf2.format(c.atual)} → <b class="${c.delta>0?"pos":c.delta<0?"neg":""}">${nf2.format(c.rec)}</b>`:"—";
  return `<section class="panel"><h2>Precificação estratégica <small>${esc(sel)} · margem × volume × concorrência</small></h2>
    <div class="dim3">
      <div><b>1. Margem</b><span>Quanto o preço precisa ser para atingir o CMV-alvo no balcão e receber o mesmo no ${esc(X.ifNome)} depois das taxas.</span><label class="ctl"><span>CMV-alvo</span><input id="cmvAlvo" type="number" min="10" max="60" step="1" value="${Math.round(alvo*100)}" style="width:64px"> %</label></div>
      <div><b>2. Volume</b><span>Quanto reajuste o produto aguenta, pela posição na matriz e pela tendência de vendas. Estrelas até 10%, burros de carga até 6%; quebra-cabeças e cães seguram o preço.</span></div>
      <div><b>3. Concorrência</b><span>${comC?`${comC} de ${rows.length} produtos com pesquisa de preços: a recomendação respeita a mediana do mercado.`:`Ainda sem pesquisa de preços. Lance os preços dos concorrentes em <a href="#pesquisa" class="plink" data-scroll="pesquisa">Pesquisa de concorrência</a>, abaixo; esta dimensão passa a limitar a recomendação.`}</span></div>
    </div>
    <p class="note">${sobem} de ${rows.length} itens com reajuste recomendado · efeito estimado <b class="pos">≈ ${brlK(imp)}/mês</b> (base: ${esc(X.txt)}), antes de reação no volume.</p>
    <div class="tw"><table><thead><tr><th>Produto</th><th style="text-align:left">Quadrante</th><th>${esc(X.propNome)} (R$)</th><th>${esc(X.ifNome)} (R$)</th><th style="text-align:left">Dimensões</th><th>Efeito/mês</th></tr></thead><tbody>
    ${rows.map(({x,R})=>{ const b=R.canais.find(c=>c.id==="proprio"), i=R.canais.find(c=>c.id==="ifood"), ds=(i||b).dims;
      return `<tr><td>${esc(x.p)}</td><td style="text-align:left"><span class="pill" style="background:color-mix(in srgb, ${QUAD[x.k].c} 16%, transparent)">${QUAD[x.k].n}</span></td><td>${cel(b)}</td><td>${cel(i)}</td><td style="text-align:left">${ds.map(dimChip).join(" ")}</td><td class="${R.imp>0?"pos":"dim"}">${R.imp>0?brlK(R.imp):"—"}</td></tr>`; }).join("")}
    </tbody></table></div>
    <p class="src">Passe o mouse sobre cada dimensão para ver o motivo. No Painel comercial, clique no produto da matriz para ver a recomendação detalhada por canal.</p></section>`;
}
