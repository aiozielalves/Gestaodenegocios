/* ================= Painel de gestão (diagnóstico conclusivo do mês) ================= */
function diagnostico(){
  const {R, closed:cl} = realYear(ANO), {P:Pl} = planYear(ANO);
  const dR=dreFrom(R), dP=dreFrom(Pl), g=(d,l)=>line(d,l).v;
  const i=mes, ytd=a=>a.slice(0,i+1).reduce((s,x,k)=>s+(cl[k]?x:0),0);
  const rb=g(dR,"RECEITA BRUTA")[i], rbP=g(dP,"RECEITA BRUTA")[i];
  const lb=g(dR,"LUCRO BRUTO")[i], cmv=g(dR,"(-) Custo da Mercadoria Vendida (CMV)")[i], df=g(dR,"(-) DESPESAS FIXAS")[i], dfP=g(dP,"(-) DESPESAS FIXAS")[i];
  const lo=g(dR,"(=) LUCRO OPERACIONAL")[i], fin=g(dR,"(-) Despesas Financeiras")[i], ll=g(dR,"(=) LUCRO LÍQUIDO")[i], llP=g(dP,"(=) LUCRO LÍQUIDO")[i];
  const mc=rb?lb/rb:0, cmvp=rb?cmv/rb:0, finp=rb?fin/rb:0, lop=rb?lo/rb:0;
  const pe = mc>0 ? (df+fin)/mc : null, ms = pe!=null&&rb ? (rb-pe)/rb : null;
  const prev = []; for (let k=i-1;k>=0&&prev.length<6;k--) if (cl[k]) prev.push(k);
  const avg=(arr)=>prev.length?prev.reduce((s,k)=>s+arr[k],0)/prev.length:null;
  const rbs=g(dR,"RECEITA BRUTA"), cmvH=avg(g(dR,"(-) Custo da Mercadoria Vendida (CMV)").map((x,k)=>rbs[k]?x/rbs[k]:0)), mcH=avg(g(dR,"LUCRO BRUTO").map((x,k)=>rbs[k]?x/rbs[k]:0)), rbH=avg(rbs);
  const ch=D.canais.map(c=>({n:c.ch.nome, cor:c.ch.cor, r:line(c.linhas,"RECEITA BRUTA").v[i], lb:line(c.linhas,"LUCRO BRUTO").v[i]})).filter(c=>c.r>0);
  const tch=ch.reduce((t,c)=>t+c.r,0), maior=ch.slice().sort((a,b)=>b.r-a.r)[0];
  const dep = maior&&tch ? maior.r/tch : null;
  const desv=[]; for (const c of B.contas){ const rev=grupoPapel(c.g)==="receita"; const f=farol(rev?"RECEITA":"(-) x",R[c.id][i],Pl[c.id][i],rev); if (f.k==="cri"||f.k==="ate") desv.push({c,f,g:c.g}); }
  desv.sort((a,b)=>a.f.eff-b.f.eff);
  const pend=(LIVE.pend||[]).filter(p=>p.status!=="resolvida"), ac=(LIVE.acoes||[]).filter(a=>a.status!=="resolvida"), late=[...pend,...ac].filter(isLate);
  const semAcao = desv.filter(d=>d.f.k==="cri" && G2DRE[d.g] && !ac.some(a=>a.categoria===G2DRE[d.g])).slice(0,3);
  const ytdLL=ytd(g(dR,"(=) LUCRO LÍQUIDO")), ytdLLP=ytd(g(dP,"(=) LUCRO LÍQUIDO")), ytdRB=ytd(rbs), ytdRBP=ytd(g(dP,"RECEITA BRUTA"));
  // placar
  const st=(ok,warn)=>ok?"fav":warn?"ate":"cri";
  const placar=[
    {n:"Receita", v:brlK(rb), d:rbP?`${rb>=rbP?"+":""}${pc((rb-rbP)/rbP)} vs orçado`:"sem orçamento", k:rbP?st(rb>=rbP*0.97, rb>=rbP*0.9):"med"},
    {n:"Margem de contribuição", v:pc(mc), d:`meta ${pc(P.mc)}${mcH!=null?` · média ${pc(mcH)}`:""}`, k:st(mc>=P.mc, mc>=P.mc-0.05)},
    {n:"CMV", v:pc(cmvp), d:cmvH!=null?`${cmvp>cmvH?"+":""}${nf1.format((cmvp-cmvH)*100)} p.p. vs média`:"da receita", k:cmvH!=null?st(cmvp<=cmvH+0.01, cmvp<=cmvH+0.03):"med"},
    {n:"Despesas fixas", v:brlK(df), d:dfP?`${df<=dfP?"":"+"}${pc((df-dfP)/dfP)} vs orçado`:"", k:dfP?st(df<=dfP*1.03, df<=dfP*1.1):"med"},
    {n:"Ponto de equilíbrio", v:pe!=null?brlK(pe):"—", d:ms!=null?`margem de segurança ${pc(ms)}`:"margem de contribuição negativa", k:ms!=null?st(ms>=0.15, ms>=0.05):"cri"},
    {n:"Lucro líquido", v:brlK(ll), d:rb?`${pc(ll/rb)} da receita · orçado ${brlK(llP)}`:"", k:st(ll>=Math.max(0,llP), ll>=0)},
    {n:"Peso financeiro", v:pc(finp), d:"juros e parcelas sobre a receita", k:st(finp<=0.05, finp<=0.1)},
    ...(dep!=null&&ch.length>1?[{n:"Dependência de canal", v:pc(dep,0), d:`${maior.n} é o maior canal`, k:st(dep<=0.5, dep<=0.7)}]:[])
  ];
  const score=Math.round(placar.reduce((s,x)=>s+(x.k==="fav"?100:x.k==="ate"||x.k==="med"?55:10),0)/placar.length);
  // conclusões
  const C=[];
  if (ll<0) C.push({k:"cri", t:`O mês fechou com prejuízo de ${brl(-ll)}.`, a:`A receita precisa chegar a ${pe!=null?brl(pe):"—"} para cobrir as despesas fixas e financeiras com a margem atual, ou a margem precisa subir.`, cat:PAPEL_DRE.receita});
  if (mc<P.mc) C.push({k:mc<P.mc-0.05?"cri":"ate", t:`Margem de contribuição de ${pc(mc)}, abaixo da meta de ${pc(P.mc)}.`, a:cmvH!=null&&cmvp>cmvH+0.01?`O CMV subiu ${nf1.format((cmvp-cmvH)*100)} p.p. sobre a média recente: revisar compras, fichas técnicas e desperdício antes de mexer em preço.`:`Revisar preços e o custo dos canais (taxas, comissões, promoções).`, cat:PAPEL_DRE.cmv});
  if (finp>0.08) C.push({k:finp>0.12?"cri":"ate", t:`Juros e parcelas consomem ${pc(finp)} da receita.`, a:`Renegociar prazo e taxa da dívida libera caixa sem cortar operação.`, cat:PAPEL_DRE.financeira});
  if (dfP && df>dfP*1.05) C.push({k:"ate", t:`Despesas fixas ${pc((df-dfP)/dfP)} acima do orçado.`, a:`Atacar as contas que mais desviaram: ${desv.filter(d=>grupoPapel(d.g)==="fixa").slice(0,3).map(d=>d.c.n).join(", ")||"ver Orçado × realizado"}.`, cat:(desv.find(d=>grupoPapel(d.g)==="fixa")&&G2DRE[desv.find(d=>grupoPapel(d.g)==="fixa").g])||CATS[0]});
  if (rbP && rb<rbP*0.95) C.push({k:rb<rbP*0.9?"cri":"ate", t:`Receita ${pc((rbP-rb)/rbP)} abaixo do orçado.`, a:ch.length>1?`Ver qual canal caiu e reforçar o canal de maior margem (${ch.slice().sort((a,b)=>(b.lb/b.r)-(a.lb/a.r))[0].n}).`:`Investigar volume, ticket médio e dias de operação.`, cat:PAPEL_DRE.receita});
  if (dep!=null && dep>0.6 && ch.length>1) C.push({k:"ate", t:`${pc(dep,0)} da receita depende de ${maior.n}.`, a:`Fortalecer canais próprios reduz risco e custo de marketplace.`, cat:PAPEL_DRE.receita});
  if (ms!=null && ms<0.1 && ll>=0) C.push({k:"ate", t:`Margem de segurança de só ${pc(ms)}.`, a:`Uma queda pequena de vendas leva ao prejuízo: segurar despesas fixas novas até a margem melhorar.`, cat:CATS[0]});
  if (semAcao.length) C.push({k:"ate", t:`${semAcao.length} desvio(s) crítico(s) sem plano de ação.`, a:`Criar ação para: ${semAcao.map(d=>d.c.n).join(", ")}.`, cat:G2DRE[semAcao[0].g]});
  if (late.length) C.push({k:"ate", t:`${late.length} pendência(s) ou ação(ões) com prazo vencido.`, a:`Cobrar responsáveis na próxima reunião de gestão.`});
  if (!C.length) C.push({k:"fav", t:"Mês dentro do planejado.", a:"Manter a rotina: fechar o próximo mês em até 5 dias e revisar o orçamento no trimestre."});
  const ordem={cri:0,ate:1,med:2,fav:3}; C.sort((a,b)=>ordem[a.k]-ordem[b.k]);
  const veredito = ll<0 ? `Prejuízo de ${brl(-ll)} em ${MF[i].toLowerCase()}` : `Lucro de ${brl(ll)} (${pc(rb?ll/rb:0)} da receita) em ${MF[i].toLowerCase()}`;
  const vsOrc = llP ? (ll>=llP?`acima do orçado em ${brl(ll-llP)}`:`abaixo do orçado em ${brl(llP-ll)}`) : "";
  return {i, rb, rbP, mc, cmvp, df, ll, llP, pe, ms, finp, dep, ch, tch, placar, score, C, desv, pend, ac, late, veredito, vsOrc, ytdLL, ytdLLP, ytdRB, ytdRBP, prev, rbs, g, dR};
}
V.relatorio = () => {
  if (lastClosed<0) return semRealizado("Painel de gestão");
  const X=diagnostico(), L=leitura(X), O=orcExec(X.i);
  const sc = X.score>=70?"fav":X.score>=45?"ate":"cri";
  const maxE=Math.max(1,...O.map(o=>Math.abs(o.f.eff)));
  return head(`Painel de gestão — ${MF[mes]} ${ANO}`, "", `<div class="ctl">${mesSel()}<button class="btn" id="relBaixar">Baixar relatório</button></div>`) +
  `<section class="panel verdict"><div class="vhead"><div class="vbody"><span class="lab">Conclusão do mês</span><h2 class="vtitle">${esc(X.veredito)}${X.vsOrc?`, ${esc(X.vsOrc)}`:""}.</h2>
     <ul class="insights">${L.map(l=>`<li class="in-${l.k}"><b>${esc(l.t)}</b> ${esc(l.d)}</li>`).join("")}</ul></div>
     <div class="score p-${sc}" title="Índice de saúde: média do placar abaixo"><b>${X.score}</b><span>saúde</span></div></div></section>
  <section class="grid g4">${X.placar.map(p=>`<div class="panel kpi"><span class="lab">${esc(p.n)}</span><span class="val">${p.v}</span><span class="sub"><span class="pill p-${p.k}">${p.k==="fav"?"ok":p.k==="cri"?"crítico":"atenção"}</span> ${esc(p.d)}</span></div>`).join("")}</section>
  <section class="panel"><h2>Resultado mês a mês <small>lucro líquido realizado × orçado em ${ANO} · clique num mês para analisá-lo</small></h2>
    <div class="chart reschart">${resChart(X)}</div>
    ${legend([["Lucro","var(--good)"],["Prejuízo","var(--bad)"],["Orçado","var(--muted)"]])}
  </section>
  <section class="grid g2">
    <div class="panel"><h2>Prioridades <small>em ordem de impacto</small></h2>
      <ol class="prio">${X.C.slice(0,5).map(c=>`<li class="pr-${c.k}"><b>${esc(c.t)}</b><span>${esc(c.a)}</span>${c.cat&&CATS.includes(c.cat)&&c.k!=="fav"?`<a class="addlink" href="#acoes" data-prefill="${esc(c.cat)}">+ criar ação</a>`:""}</li>`).join("")}</ol>
    </div>
    <div class="panel"><h2>Orçado × realizado <small>efeito de cada centro de custo no resultado de ${MF[X.i].toLowerCase()}</small></h2>
      <div class="oexec">${O.map(o=>{ const w=(Math.abs(o.f.eff)/maxE*50).toFixed(1), pos=o.f.eff>=0;
        return `<div class="orow"><span class="on">${esc(o.n)}</span><span class="ob" title="Orçado ${brl(o.p)} · realizado ${brl(o.r)}"><i class="${pos?"up":"dn"} k-${o.f.k}" style="width:${w}%"></i></span><span class="ov ${pos?"pos":o.f.k==="cri"||o.f.k==="ate"?"neg":""}">${pos?"+":"−"}${brlK(Math.abs(o.f.eff)).replace("−","")}</span><span class="ou" title="${pc(o.uso)} do orçamento anual já realizado"><span class="bar"><span style="width:${Math.min(100,o.uso*100).toFixed(1)}%;${o.uso>1&&!o.rev?"background:var(--bad)":""}"></span></span></span></div>`; }).join("")}
        <div class="orow ohead"><span></span><span class="ob lbl"><em>pior que o orçado</em><em>melhor</em></span><span></span><span class="ou lbl">uso do orçamento do ano</span></div>
      </div>
      <a class="addlink" href="#acompanhamento">Abrir Orçado × realizado completo →</a>
    </div>
  </section>`;
};
/* Gráfico do resultado: uma barra por mês (verde lucro, vermelho prejuízo), traço do orçado, mês em análise destacado; clique troca o mês. */
function resChart(X){
  const ll=line(X.dR,"(=) LUCRO LÍQUIDO").v, llP=line(dreFrom(planYear(ANO).P),"(=) LUCRO LÍQUIDO").v;
  const W=720,h=210,Lm=64,Rm=12,T=14,B=26,ih=h-T-B,iw=W-Lm-Rm,gw=iw/12,bw=Math.min(30,gw-14);
  const vals=[...ll.filter((v,k)=>closed[k]),...llP]; const sc=nice(Math.max(0,...vals),Math.min(0,...vals));
  const y=v=>T+ih-(v-sc.lo)/(sc.hi-sc.lo)*ih;
  const af=v=>{ const a=Math.abs(v),sg=v<0?"−":""; return a>=1e6?sg+nf1.format(a/1e6)+" mi":a>=1e3?sg+nf0.format(a/1e3)+" mil":sg+nf0.format(a); };
  let s=`<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="Lucro líquido por mês">`;
  for(let v=sc.lo;v<=sc.hi+1e-9;v+=sc.step) s+=`<line x1="${Lm}" x2="${W-Rm}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="${v===0?1.4:1}" ${v===0?"":'stroke-dasharray="2 3"'}/><text x="${Lm-8}" y="${y(v)+4}" text-anchor="end">${af(v)}</text>`;
  for(let k=0;k<12;k++){ const cx=Lm+gw*k+gw/2, on=closed[k], sel=k===X.i;
    s+=`<g class="rbar${on?" on":""}" ${on?`data-rmes="${k}" tabindex="0" role="button" aria-label="${MF[k]}: ${brl(ll[k])}"`:""}>`;
    s+=`<rect x="${Lm+gw*k+2}" y="${T}" width="${gw-4}" height="${ih}" fill="${sel?"var(--accent-soft)":"transparent"}" opacity=".7"/>`;
    if(llP[k]) s+=`<line x1="${cx-bw/2-4}" x2="${cx+bw/2+4}" y1="${y(llP[k])}" y2="${y(llP[k])}" stroke="var(--muted)" stroke-width="2" stroke-dasharray="4 3"/>`;
    if(on){ const y0=y(0),y1=y(ll[k]); s+=`<rect x="${cx-bw/2}" y="${Math.min(y0,y1)}" width="${bw}" height="${Math.max(1.5,Math.abs(y1-y0))}" rx="3" fill="${ll[k]>=0?"var(--good)":"var(--bad)"}"/>`;
      const yp=llP[k]?y(llP[k]):null, top=Math.min(y0,y1), bot=Math.max(y0,y1); const ty=ll[k]>=0?(yp!=null&&yp<=top+2&&yp>top-16?yp-6:top-5):(yp!=null&&yp>=bot-2&&yp<bot+16?yp+13:bot+12); s+=`<text x="${cx}" y="${ty}" text-anchor="middle" class="rv${sel?" sel":""}">${af(ll[k])}</text>`; }
    else if(k<=lastClosed) s+=`<text x="${cx}" y="${y(0)-6}" text-anchor="middle" class="rv nd">sem dados</text>`;
    s+=`<title>${MF[k]}: ${on?`lucro ${brl(ll[k])}`:"sem realizado"}${llP[k]?` · orçado ${brl(llP[k])}`:""}</title>`;
    s+=`<text x="${cx}" y="${h-8}" text-anchor="middle" ${sel?'font-weight="700"':""}>${M[k]}</text></g>`; }
  return s+"</svg>";
}
/* Leitura estratégica: junta em frases curtas o que as outras telas mostram (resultado, causas, margem, canais, folga, preços). */
function leitura(X){
  const out=[], i=X.i, cl=closed;
  const falt=M.map((m,k)=>k).filter(k=>k<=i&&!cl[k]);
  out.push({k:X.ytdLL>=X.ytdLLP?"fav":"ate", t:"No ano:", d:`resultado ${brlK(X.ytdLL)} contra ${brlK(X.ytdLLP)} orçados e receita ${brlK(X.ytdRB)} (${X.ytdRBP?(X.ytdRB>=X.ytdRBP?"+":"")+pc((X.ytdRB-X.ytdRBP)/X.ytdRBP):"sem orçamento"}).${falt.length?` Atenção: ${falt.map(k=>MF[k].toLowerCase()).join(", ")} sem realizado, fora do acumulado.`:""}`});
  const O=orcExec(i).filter(o=>Math.abs(o.f.eff)>=P.min);
  const ganhos=O.filter(o=>o.f.eff>0).sort((a,b)=>b.f.eff-a.f.eff).slice(0,2), perdas=O.filter(o=>o.f.eff<0).sort((a,b)=>a.f.eff-b.f.eff).slice(0,2);
  if (ganhos.length||perdas.length) out.push({k:perdas.length&&(!ganhos.length||-perdas[0].f.eff>ganhos[0].f.eff)?"ate":"fav", t:"O que explica o mês:", d:[ganhos.length?`a favor, ${ganhos.map(o=>`${o.n} +${brlK(o.f.eff)}`).join(" e ")}`:"", perdas.length?`contra, ${perdas.map(o=>`${o.n} −${brlK(-o.f.eff).replace("−","")}`).join(" e ")}`:""].filter(Boolean).join("; ")+" frente ao orçado."});
  const mcH=X.prev.length?X.prev.reduce((s,k)=>s+(X.rbs[k]?line(X.dR,"LUCRO BRUTO").v[k]/X.rbs[k]:0),0)/X.prev.length:null;
  out.push({k:X.mc>=P.mc?"fav":X.mc>=P.mc-0.05?"ate":"cri", t:"Margem:", d:`cada R$ 100 vendidos deixam R$ ${nf1.format(X.mc*100)} para pagar a estrutura (meta R$ ${nf1.format(P.mc*100)}${mcH!=null?`, média recente R$ ${nf1.format(mcH*100)}`:""}). CMV em ${pc(X.cmvp)} da receita.`});
  if (X.ch.length>1){
    const mcC=c=>c.r?c.lb/c.r:0, big=X.ch.slice().sort((a,b)=>b.r-a.r)[0], best=X.ch.slice().sort((a,b)=>mcC(b)-mcC(a))[0];
    if (best!==big && mcC(best)>mcC(big)) out.push({k:"ate", t:"Canais:", d:`${big.n} traz ${pc(X.tch?big.r/X.tch:0,0)} da receita com margem de ${pc(mcC(big))}; ${best.n} deixa ${pc(mcC(best))}. Levar 10% das vendas do ${big.n} para o ${best.n} soma cerca de ${brlK(0.1*big.r*(mcC(best)-mcC(big)))} de margem por mês.`});
  }
  if (X.pe!=null) out.push({k:X.ms>=0.15?"fav":X.ms>=0.05?"ate":"cri", t:"Folga:", d:X.ms>=0?`o ponto de equilíbrio é ${brlK(X.pe)}; a receita pode cair ${pc(X.ms)} antes de virar prejuízo.`:`faltaram ${brlK(X.pe-X.rb)} de receita para cobrir a estrutura (ponto de equilíbrio ${brlK(X.pe)}).`});
  const port=(LIVE.snap&&LIVE.snap.port)||[], comSug=port.filter(p=>p.sug), abaixo=comSug.filter(p=>p.def<0).sort((a,b)=>a.def-b.def);
  if (abaixo.length) out.push({k:abaixo.length/comSug.length>0.5?"ate":"med", t:"Preços:", d:`${abaixo.length} de ${comSug.length} itens do cardápio estão no iFood abaixo do preço que mantém a margem (maior diferença: ${abaixo[0].p}, R$ ${nf2.format(-abaixo[0].def)} por unidade).`});
  return out;
}
function orcExec(i){
  const {R}=realYear(ANO), {P:Pl}=planYear(ANO);
  return GRUPOS.map(([g,gn])=>{ const rev=grupoPapel(g)==="receita", gr=grpSum(R,g), gp=grpSum(Pl,g), anoP=gp.reduce((s,x)=>s+x,0);
    const ytdR=gr.slice(0,i+1).reduce((s,x,k)=>s+(closed[k]?x:0),0);
    return {g, n:gn, rev, r:gr[i], p:gp[i], f:farol(rev?"RECEITA":"(-) x",gr[i],gp[i],rev), uso:anoP?ytdR/anoP:0}; })
    .filter(o=>o.r||o.p).sort((a,b)=>Math.abs(b.f.eff)-Math.abs(a.f.eff));
}
function bindRelatorio(){
  document.querySelectorAll("[data-rmes]").forEach(g=>{ const go=()=>{ mes=+g.dataset.rmes; mesEscolhido=true; render(); }; g.onclick=go; g.onkeydown=e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); go(); } }; });
  const bx=document.getElementById("relBaixar");
  if (bx) bx.onclick=async()=>{
    const dl=await claude.use("downloads"); if(!dl){ setStatus("Download indisponível nesta visualização.", true); return; }
    const css=[...document.querySelectorAll("style")].map(s=>s.textContent).join("\n");
    const body=document.querySelector("#main .view").innerHTML.replace(/<button[^>]*>.*?<\/button>/g,"").replace(/<select[\s\S]*?<\/select>/g,"");
    const html=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Painel de gestão ${esc(CFG.empresa.nome)} ${M[mes]} ${ANO}</title><style>${css} body{padding:24px} .relrail{display:none}</style></head><body><main style="display:flex;flex-direction:column;gap:18px;max-width:1100px;margin:auto">${body}</main></body></html>`;
    try{ await dl.save({filename:`relatorio-${slugId(CFG.empresa.nome)}-${ANO}-${pad2(mes+1)}.html`, data:html}); }catch(e){ if(e.code!=="declined") setStatus("Não foi possível baixar ("+e.code+").", true); }
  };
}
