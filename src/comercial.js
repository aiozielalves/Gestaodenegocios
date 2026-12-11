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
  const avg=(r,ks)=>ks.length?ks.reduce((s,k)=>s+(r.q[k]||0),0)/ks.length:0;
  const itens=rows.filter(r=>r.cat===sel && port[r.p]).map(r=>{ const p=port[r.p], c=p.c||r.c;
    const mcP=p.v-c, mcI=p.rec?p.rec-c:null, mcW=wIf*(mcI??mcP)+(1-wIf)*mcP;
    const q=avg(r,base), tA=avg(r,A), tB=avg(r,B), qTot=base.reduce((t,k)=>t+(r.q[k]||0),0);
    return {p:r.p, q, tA, tB, qTot, tr:tA?(tB-tA)/tA:null, serie:meses.map(k=>r.q[k]||0), c, v:p.v, ifr:p.ifr, rec:p.rec, sug:p.sug, def:p.def, mcP, mcI, mcW, cmv:p.v?c/p.v:null, mcTot:q*mcW}; }).filter(x=>x.q>0||x.tA>0);
  const N=itens.length, qT=itens.reduce((s,x)=>s+x.q,0), popLim=qT?0.7*qT/N:0;
  const mcLim=qT?itens.reduce((s,x)=>s+x.q*x.mcW,0)/qT:0;
  for(const x of itens){ const pop=x.q>=popLim, mc=x.mcW>=mcLim; x.k=pop&&mc?"est":pop?"bur":mc?"que":"cao"; }
  return {cats, sel, itens, meses, base, A, B, txt, P, ult, wIf, ifNome, propNome, popLim, mcLim, qT, km, kmTxt, fat:P.m==="ano"?base.length:1};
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
  const xm=Math.max(...it.map(x=>x.q))*1.08, ymx=Math.max(...it.map(x=>x.mcW))*1.1, ymn0=Math.min(...it.map(x=>x.mcW)), ymn=ymn0-(ymx-ymn0)*0.12;
  const sx=v=>L+v/xm*(W-L-R), sy=v=>T+(1-(v-ymn)/(ymx-ymn))*(H-T-B);
  const mt=Math.max(...it.map(x=>x.mcTot),1);
  const top=new Set(it.slice().sort((a,b)=>b.q-a.q).slice(0,6).concat(it.filter(x=>x.k==="que").slice(0,2)).map(x=>x.p));
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Matriz de engenharia de cardápio">`;
  s+=`<rect x="${sx(X.popLim)}" y="${T}" width="${W-R-sx(X.popLim)}" height="${sy(X.mcLim)-T}" fill="var(--good-bg)" opacity=".5"/>`;
  s+=`<line x1="${sx(X.popLim)}" x2="${sx(X.popLim)}" y1="${T}" y2="${H-B}" stroke="var(--muted)" stroke-dasharray="4 3"/><line x1="${L}" x2="${W-R}" y1="${sy(X.mcLim)}" y2="${sy(X.mcLim)}" stroke="var(--muted)" stroke-dasharray="4 3"/>`;
  s+=`<text x="${W-R-4}" y="${T+14}" text-anchor="end" class="ql">Estrelas</text><text x="${L+6}" y="${T+14}" class="ql">Quebra-cabeças</text><text x="${W-R-4}" y="${H-B-6}" text-anchor="end" class="ql">Burros de carga</text><text x="${L+6}" y="${H-B-6}" class="ql">Cães</text>`;
  s+=`<text x="${(L+W-R)/2}" y="${H-6}" text-anchor="middle">unidades vendidas por mês →</text><text x="14" y="${(T+H-B)/2}" text-anchor="middle" transform="rotate(-90 14 ${(T+H-B)/2})">margem por unidade (R$) →</text>`;
  for(const x of it.slice().sort((a,b)=>b.mcTot-a.mcTot)){ const r=4+10*Math.sqrt(Math.max(0,x.mcTot)/mt);
    s+=`<circle cx="${sx(x.q)}" cy="${sy(x.mcW)}" r="${r.toFixed(1)}" fill="${QUAD[x.k].c}" fill-opacity=".75" stroke="var(--surface)" stroke-width="1.2"><title>${esc(x.p)} · ${QUAD[x.k].n}\n${nf0.format(x.q)} un/mês · margem R$ ${nf2.format(x.mcW)}/un · R$ ${nf0.format(x.mcTot)}/mês</title></circle>`;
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
    <div class="panel"><h2>Matriz do portfólio <small>popularidade × margem por unidade · tamanho = margem total no mês</small></h2><div class="chart matriz">${matriz(X)}</div>
      <p class="src">Margem por unidade ponderada pelo peso dos canais em ${X.kmTxt} (${esc(X.ifNome)} ${pc(X.wIf,0)} das vendas): no ${esc(X.ifNome)} usa o valor recebido depois de taxas; no canal próprio, o preço de balcão. Linhas: 70% da popularidade média e margem média ponderada.</p></div>
    <div class="panel"><h2>O que cada quadrante pede</h2><ul class="quads">${Object.entries(QUAD).map(([k,q])=>`<li><span class="dot" style="background:${q.c}"></span><div><b>${q.n}</b> <span class="dim">${cnt(k)} itens · ${q.d}</span><br>${q.a}<br><span class="dim">${it.filter(x=>x.k===k).sort((a,b)=>b.mcTot-a.mcTot).slice(0,4).map(x=>esc(x.p)).join(", ")||"—"}</span></div></li>`).join("")}</ul></div>
  </section>
  <section class="panel"><h2>Sugestões <small>em ordem de impacto estimado no resultado do mês</small></h2>
    ${SG.length?`<ol class="prio">${SG.slice(0,8).map(s=>`<li class="pr-${s.k}"><b>${esc(s.t)}</b><span>${esc(s.d)}${s.imp>0?` <b class="pos">≈ ${brlK(s.imp)}/mês</b>`:""}</span><a class="addlink" href="#relatorio" data-prefill="${esc(PAPEL_DRE&&PAPEL_DRE.cmv||"")}">+ criar ação</a></li>`).join("")}</ol>`:`<p class="note">Nenhuma sugestão relevante para esta categoria.</p>`}
  </section>
  <section class="grid g2">
    <div class="panel"><h2>Crescendo</h2>${trTable(movers.slice(0,6))}</div>
    <div class="panel"><h2>Caindo</h2>${trTable(movers.slice(-6).reverse().filter(x=>x.tr<0))}</div>
  </section>
  <details class="panel"><summary><b>Todos os itens de ${esc(X.sel)}</b> <small class="dim">vendas, custo, preço e margem por canal</small></summary><div class="tw"><table><thead><tr><th>Produto</th><th style="text-align:left">Quadrante</th><th>${pm==="mes"?"Unidades":pm==="ano"?"Un no ano":"Un/mês"}</th><th>Tendência</th><th style="text-align:left">Meses</th><th>Custo</th><th>CMV balcão</th><th>Margem própria</th><th>Margem ${esc(X.ifNome)}</th><th>Preço ${esc(X.ifNome)}</th><th>Sugerido</th></tr></thead><tbody>
    ${it.slice().sort((a,b)=>b.mcTot-a.mcTot).map(x=>`<tr><td>${esc(x.p)}</td><td style="text-align:left"><span class="pill" style="background:color-mix(in srgb, ${QUAD[x.k].c} 16%, transparent)">${QUAD[x.k].n}</span></td><td>${nf0.format(pm==="ano"?x.qTot:x.q)}</td><td class="${x.tr==null?"dim":x.tr>=0?"pos":"neg"}">${x.tr==null?"—":(x.tr>=0?"+":"")+pc(x.tr,0)}</td><td style="text-align:left">${spark(x.serie,x.tr)}</td><td>${nf2.format(x.c)}</td><td class="${x.cmv>0.35?"neg":""}">${pc(x.cmv)}</td><td>${nf2.format(x.mcP)}</td><td class="${x.mcI!=null&&x.mcI<x.mcP*0.7?"neg":""}">${x.mcI!=null?nf2.format(x.mcI):"—"}</td><td>${x.ifr?nf2.format(x.ifr):"—"}</td><td class="dim">${x.sug?nf2.format(x.sug):"—"}</td></tr>`).join("")}
    </tbody></table></div><p class="src">Fontes: quantidades da aba <code>Entrada - Saipos</code>, custos e preços do <code>Portfólio</code> (análise de CMV). Meses sem vendas importadas ficam fora das médias.</p></details>`;
};
const trTable = arr => arr.length?`<div class="tw"><table><tbody>${arr.map(x=>`<tr><td>${esc(x.p)}</td><td style="text-align:left">${spark(x.serie,x.tr)}</td><td>${nf0.format(x.tA)} → ${nf0.format(x.tB)}</td><td class="${x.tr>=0?"pos":"neg"}">${x.tr>=0?"+":""}${pc(x.tr,0)}</td></tr>`).join("")}</tbody></table></div>`:`<p class="note">Nenhum item.</p>`;
function bindComercial(){ const s=document.getElementById("comCat"); if(s) s.onchange=()=>{ store.set("comCat",s.value); render(); }; }
