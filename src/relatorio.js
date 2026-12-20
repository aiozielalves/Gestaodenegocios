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
V.relatorio = () => lastClosed<0 ? comoMeta(painelRelatorio) : painelRelatorio();
function painelRelatorio(){
  const X=diagnostico();
  const sc = X.score>=70?"fav":X.score>=45?"ate":"cri";
  const saude=`<div class="panel kpi kscore"><span class="lab">Índice de saúde</span><span class="val">${X.score}<small>/100</small></span><span class="sub"><span class="pill p-${sc}">${sc==="fav"?"ok":sc==="cri"?"crítico":"atenção"}</span> média dos indicadores ao lado</span></div>`;
  return head(`Painel de gestão — ${MF[mes]} ${ANO}`, "", `<div class="ctl">${mesSel()}<button class="btn" id="relBaixar">Baixar relatório</button></div>`) +
  avisoParcial() +
  `<section class="grid g3">${saude}${X.placar.map(p=>`<div class="panel kpi"><span class="lab">${esc(p.n)}</span><span class="val">${p.v}</span><span class="sub"><span class="pill p-${p.k}">${p.k==="fav"?"ok":p.k==="cri"?"crítico":"atenção"}</span> ${esc(p.d)}</span></div>`).join("")}</section>
  <section class="panel"><h2>Resultado mês a mês <small>lucro líquido realizado × orçado em ${ANO} · clique num mês para analisá-lo</small></h2>
    <div class="chart reschart">${resChart(X)}</div>
    ${legend([["Lucro","var(--good)"],["Prejuízo","var(--bad)"],["Orçado","var(--muted)"]])}
  </section>
  ${acompBody()}
  <section class="panel" id="planoAcao"><div id="acaoFormBox"></div><div id="acoesList"><div class="empty">Carregando plano de ação…</div></div>
    <div class="actions">${readOnly()?"":`<button class="btn pri" id="novaAcao">Nova ação</button>`}<span id="liveStatus" class="status" role="status"></span></div></section>`;
}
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
function bindRelatorio(){
  bindAcomp();
  const na=document.getElementById("novaAcao"); if(na) na.onclick=()=>openAcaoForm(null);
  renderAcoesList();
  const pa=document.getElementById("planoAcao");
  if(ui.prefill && !readOnly()){ openAcaoForm({categoria:ui.prefill}); ui.prefill=null; }
  else if(pa && /^#acoes/.test(location.hash)){ history.replaceState(null,"","#relatorio"); pa.scrollIntoView({block:"start"}); }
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


/* Ano sem mês realizado: o mesmo painel, com o planejamento no lugar do realizado ("meta"). */
function comoMeta(fn){
  const {P:Pl}=planYear(ANO), orig=realYear, sv={real:D.real, canais:D.canais, closed, lastClosed, RB};
  const tem=M.map((_,k)=>B.contas.some(c=>Pl[c.id]&&Pl[c.id][k]));
  if (!tem.some(Boolean)) return semRealizado("Painel de gestão");
  const base=orig(ANO);
  realYear = a => a===ANO ? {...base, R:Pl, closed:tem} : orig(a);
  D.real=dreFrom(Pl); D.canais=canalFrom(Pl); closed=tem.slice(); lastClosed=closed.lastIndexOf(true); RB=line(D.real,"RECEITA BRUTA").v;
  try {
    const html=fn().replace("Realizado: histórico importado e arquivos conferidos","Meta: o próprio planejamento, até o primeiro mês ser enviado").replace(/Realizado/g,"Meta").replace(/realizado/g,"meta")
      .replace(/<h1>Painel de gestão — ([^<]*)<\/h1>/, "<h1>Painel de gestão — meta de $1</h1>");
    return html.replace("</header>", `</header><p class="metabar">${ANO} ainda não tem mês realizado: o painel mostra o planejamento ${planCfg(ANO).status==="aprovado"?"aprovado":"(rascunho)"} como meta. Quando o primeiro mês for enviado em Realização, passa a comparar o realizado com a meta.</p>`);
  } finally { realYear=orig; D.real=sv.real; D.canais=sv.canais; closed=sv.closed; lastClosed=sv.lastClosed; RB=sv.RB; }
}
