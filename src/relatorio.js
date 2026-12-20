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
  if (lastClosed<0) return painelMeta();
  const X=diagnostico();
  const sc = X.score>=70?"fav":X.score>=45?"ate":"cri";
  const saude=`<div class="panel kpi kscore"><span class="lab">Índice de saúde</span><span class="val">${X.score}<small>/100</small></span><span class="sub"><span class="pill p-${sc}">${sc==="fav"?"ok":sc==="cri"?"crítico":"atenção"}</span> média dos indicadores ao lado</span></div>`;
  return head(`Painel de gestão — ${MF[mes]} ${ANO}`, "", `<div class="ctl">${mesSel()}<button class="btn" id="relBaixar">Baixar relatório</button></div>`) +
  `<section class="grid g3">${saude}${X.placar.map(p=>`<div class="panel kpi"><span class="lab">${esc(p.n)}</span><span class="val">${p.v}</span><span class="sub"><span class="pill p-${p.k}">${p.k==="fav"?"ok":p.k==="cri"?"crítico":"atenção"}</span> ${esc(p.d)}</span></div>`).join("")}</section>
  <section class="panel"><h2>Resultado mês a mês <small>lucro líquido realizado × orçado em ${ANO} · clique num mês para analisá-lo</small></h2>
    <div class="chart reschart">${resChart(X)}</div>
    ${legend([["Lucro","var(--good)"],["Prejuízo","var(--bad)"],["Orçado","var(--muted)"]])}
  </section>
  ${acompBody()}
  <section class="panel" id="planoAcao"><div id="acaoFormBox"></div><div id="acoesList"><div class="empty">Carregando plano de ação…</div></div>
    <div class="actions">${readOnly()?"":`<button class="btn pri" id="novaAcao">Nova ação</button>`}<span id="liveStatus" class="status" role="status"></span></div></section>`;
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
function bindRelatorio(){
  bindAcomp();
  if (lastClosed<0) bindMeta();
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

/* ---------- Painel de metas: ano sem mês realizado. O planejamento vira a meta e o painel mostra tudo o que dá para tirar dele. ---------- */
function painelMeta(){
  const Pl=planYear(ANO).P, dP=D.plan, g=k=>line(dP,k).v, i=mes;
  const rb=g("RECEITA BRUTA"), imp=g("(-) Impostos"), cmv=g("(-) Custo"), lb=g("LUCRO BRUTO"), df=g("(-) DESPESAS FIXAS"), lo=g("(=) LUCRO OPERACIONAL"), fin=g("(-) Despesas Financeiras"), ll=g("(=) LUCRO LÍQUIDO");
  const acoes=`<section class="panel" id="planoAcao"><div id="acaoFormBox"></div><div id="acoesList"><div class="empty">Carregando plano de ação…</div></div>
    <div class="actions">${readOnly()?"":`<button class="btn pri" id="novaAcao">Nova ação</button>`}<span id="liveStatus" class="status" role="status"></span></div></section>`;
  if (!sum(rb) && !sum(df) && !sum(cmv)) return head(`Painel de gestão — ${ANO}`, `Ainda não há mês realizado nem orçamento em ${ANO}.`, `<div class="ctl">${anoSel()}</div>`) +
    `<div class="empty">Monte o orçamento do ano em <a href="#orcamento">Planejamento</a>: o painel passa a mostrar as metas na hora. Depois, envie os arquivos do mês em <a href="#realizacao">Realização</a> para comparar o realizado com a meta.</div>` + acoes;
  const r=(a,b)=>b?a/b:null, tot=sum, kp=(lab,val,sub,cls="")=>`<div class="panel kpi ${cls}"><span class="lab">${lab}</span><span class="val">${val}</span><span class="sub">${sub}</span></div>`;
  const pe=k=>{ const m=r(lb[k],rb[k]); return m>0 ? (df[k]+fin[k])/m : null; };
  const mc=r(lb[i],rb[i]), mo=r(lo[i],rb[i]), ml=r(ll[i],rb[i]), mcA=r(tot(lb),tot(rb)), peI=pe(i), seg=peI!=null&&rb[i]?(rb[i]-peI)/rb[i]:null;
  const peA = mcA>0 ? (tot(df)+tot(fin))/mcA : null, segA = peA!=null&&tot(rb) ? (tot(rb)-peA)/tot(rb) : null;
  const neg = M.map((_,k)=>k).filter(k=>ll[k]<0), status=planCfg(ANO).status;
  const kk=(v,ok,warn)=>v==null?"med":v>=ok?"fav":v>=warn?"ate":"cri", pl=(k,t)=>`<span class="pill p-${k}">${t}</span>`;
  const fixas=dP.filter(x=>x.g);
  // para onde vai cada R$ 100 da receita meta do mês
  const comp=[["Impostos",imp[i],"var(--c5)"],["CMV",cmv[i],"var(--warn)"],...fixas.map((x,j)=>[x.l,x.v[i],`color-mix(in srgb, var(--bad) ${85-j*9}%, var(--surface))`]),["Desp. financeiras",fin[i],"var(--c4)"]].filter(x=>x[1]>0);
  const segs=rb[i]?[...comp.map(([n,v,c])=>({n,v:v/rb[i],c})), ...(ll[i]>0?[{n:"Lucro",v:ll[i]/rb[i],c:"var(--good)"}]:[])]:[];
  const custos=B.contas.filter(c=>grupoPapel(c.g)!=="receita").map(c=>({n:contaNome(c.id),grp:GN[c.g]||"",a:tot(Pl[c.id]||[]),m:(Pl[c.id]||[])[i]||0})).filter(x=>x.a>0).sort((a,b)=>b.a-a.a).slice(0,10);
  const chs=CANAIS.length>1?canalFrom(Pl).map(c=>({c:c.ch,r:line(c.linhas,"RECEITA BRUTA").v[i],lb:line(c.linhas,"LUCRO BRUTO").v[i],ra:tot(line(c.linhas,"RECEITA BRUTA").v)})):[]; const tch=tot(chs.map(x=>x.r));
  const dreRows=dP.map(x=>{ if(isPct(x.l)) return `<tr class="sub"><td>${esc(x.l)}</td><td class="dim">${pc(x.v[i])}</td><td></td><td class="dim">${pc(x.l.startsWith("Margem de")?mcA:r(tot(lo),tot(rb)))}</td><td></td></tr>`;
    const t=x.l.startsWith("(=)")||x.l==="(-) DESPESAS FIXAS"||(!x.g&&!x.l.startsWith("(")); if(x.l==="(=) LUCRO ANTES DO IMPOSTO DE RENDA") return "";
    return `<tr class="${t?"tot":x.g?"sub":""}"><td>${esc(x.l)}</td><td class="${x.v[i]<0?"neg":""}">${brl(x.v[i])}</td><td class="dim">${pc(r(x.v[i],rb[i]))}</td><td class="${tot(x.v)<0?"neg":""}">${brlK(tot(x.v))}</td><td class="dim">${pc(r(tot(x.v),tot(rb)))}</td></tr>`; }).join("");
  return head(`Painel de gestão — metas de ${MF[i]} ${ANO}`, `Ainda não há mês realizado em ${ANO}: o planejamento vira a meta. Quando o primeiro mês for enviado em Realização, o painel passa a comparar realizado com meta.`, `<div class="ctl">${mesSel()}</div>`) +
  `<p class="metabar ${status==="aprovado"?"ok":""}">${status==="aprovado"?"Orçamento aprovado: estas são as metas oficiais do ano.":`Orçamento em rascunho: as metas ainda podem mudar. Aprove em <a href="#orcamento">Planejamento</a> quando estiver fechado.`}</p>
  <section class="grid g4">
    ${kp("Receita meta", brlK(rb[i]), `no ano ${brlK(tot(rb))} · média ${brlK(tot(rb)/12)}/mês`)}
    ${kp("Margem de contribuição", pc(mc), `${pl(kk(mc,P.mc,P.mc-0.05),`referência ${pc(P.mc)}`)} ano ${pc(mcA)}`)}
    ${kp("Lucro operacional meta", brlK(lo[i]), `${pl(kk(mo,P.mo,0),`${pc(mo)} da receita`)} referência ${pc(P.mo)}`)}
    ${kp("Lucro líquido meta", brlK(ll[i]), `${pl(ll[i]>=0?"fav":"cri",pc(ml))} no ano <b class="${tot(ll)<0?"neg":"pos"}">${brlK(tot(ll))}</b>`)}
  </section>
  <section class="grid g4">
    ${kp("Ponto de equilíbrio", peI!=null?brlK(peI):"—", peI!=null?`receita mínima em ${M[i]} para não ter prejuízo`:"margem de contribuição não cobre os custos")}
    ${kp("Margem de segurança", pc(seg), seg==null?"sem ponto de equilíbrio":seg>=0?`a receita meta pode cair ${pc(seg)} antes do prejuízo`:`faltam ${brlK(peI-rb[i])} de receita para empatar`)}
    ${kp("Teto de CMV", brlK(cmv[i]), `${pc(r(cmv[i],rb[i]))} da receita · ano ${brlK(tot(cmv))}`)}
    ${kp("Teto de despesas fixas", brlK(df[i]), `${pc(r(df[i],rb[i]))} da receita · + financeiras ${brlK(fin[i])}`)}
  </section>
  <section class="grid gmain">
    <div class="panel"><h2>Metas mês a mês <small>receita, lucro líquido e ponto de equilíbrio · ${ANO}</small></h2>
      <div class="chart">${chart({labels:M,active:i,bars:[{n:"Receita meta",c:"var(--plan)",v:rb}],lines:[{n:"Ponto de equilíbrio",c:"var(--bad)",dash:true,v:M.map((_,k)=>pe(k))},{n:"Lucro líquido meta",c:"var(--warn)",v:ll}]})}</div>
      ${legend([["Receita meta","var(--plan)"],["Ponto de equilíbrio","var(--bad)"],["Lucro líquido meta","var(--warn)"]])}
      <p class="src">Ponto de equilíbrio = (despesas fixas + financeiras) ÷ margem de contribuição do mês. No ano: ${peA!=null?`${brlK(peA)} de receita (${brlK(peA/12)}/mês), margem de segurança ${pc(segA)}`:"a margem não cobre os custos"}.</p>
    </div>
    <div class="panel"><h2>Leitura das metas <small>${ANO}</small></h2>
      <ul class="metaleit">
        <li>${tot(ll)>=0?`O plano fecha o ano com lucro de <b>${brlK(tot(ll))}</b> (${pc(r(tot(ll),tot(rb)))} da receita).`:`O plano fecha o ano com <b class="neg">prejuízo de ${brlK(-tot(ll))}</b>: ${peA!=null?`seria preciso vender ${brlK(peA-tot(rb))} a mais no ano, ou cortar o mesmo valor de margem em custos.`:"a margem de contribuição não cobre a estrutura."}`}</li>
        <li>${neg.length?`${neg.length===12?"Todos os meses":`${neg.length} ${neg.length>1?"meses":"mês"}`} com prejuízo previsto${neg.length<12?`: ${neg.map(k=>M[k]).join(", ")}`:""}.`:"Nenhum mês com prejuízo previsto."}</li>
        <li>Margem de contribuição planejada de <b>${pc(mcA)}</b> ${mcA!=null&&mcA>=P.mc?"atinge":"fica abaixo d"}a referência de ${pc(P.mc)}${mcA!=null&&mcA<P.mc?`: cada ponto a menos custa ${brlK(tot(rb)*0.01)} no ano.`:"."}</li>
        <li>CMV planejado de ${pc(r(tot(cmv),tot(rb)))} da receita e estrutura fixa de ${pc(r(tot(df),tot(rb)))}. ${custos[0]?`A maior conta de custo é <b>${esc(custos[0].n)}</b> (${brlK(custos[0].a)} no ano).`:""}</li>
        ${chs.length?`<li>Canal com maior receita prevista: <b>${esc(chs.slice().sort((a,b)=>b.ra-a.ra)[0].c.nome)}</b>.</li>`:""}
      </ul>
      <a href="#orcamento" class="src">Ajustar o planejamento →</a>
    </div>
  </section>
  ${segs.length?`<section class="panel"><h2>Para onde vai cada R$ 100 da receita meta <small>${MF[i]}</small></h2>
    <div class="stk"><div class="stkh"><span><b>${MF[i]}</b></span><span class="dim">${ll[i]>=0?`sobram <b class="pos">R$ ${nf1.format(ll[i]/rb[i]*100)}</b> de lucro`:`os custos passam a receita em <b class="neg">R$ ${nf1.format(-ll[i]/rb[i]*100)}</b>`}</span></div>
    <div class="stkbar">${segs.map(s=>`<i style="width:${Math.max(0,Math.min(100,s.v*100)).toFixed(2)}%;background:${s.c}" title="${esc(s.n)}: R$ ${nf1.format(s.v*100)}"></i>`).join("")}</div>
    <div class="stkleg">${segs.map(s=>`<span><i style="background:${s.c}"></i>${esc(s.n)} ${nf1.format(s.v*100)}</span>`).join("")}</div></div></section>`:""}
  <section class="grid g2">
    <div class="panel"><h2>DRE meta <small>${MF[i]} e ano</small></h2><div class="tw"><table><thead><tr><th>Linha</th><th>${M[i]}</th><th>% rec.</th><th>Ano</th><th>% rec.</th></tr></thead><tbody>${dreRows}</tbody></table></div></div>
    <div class="panel"><h2>Maiores custos planejados <small>${ANO}</small></h2><div class="tw"><table><thead><tr><th>Conta</th><th>${M[i]}</th><th>Ano</th><th>% rec.</th></tr></thead><tbody>
      ${custos.map(x=>`<tr><td>${esc(x.n)}<br><small class="dim">${esc(x.grp)}</small></td><td>${brlK(x.m)}</td><td>${brlK(x.a)}</td><td class="dim">${pc(r(x.a,tot(rb)))}</td></tr>`).join("")}
      </tbody></table></div>
      ${chs.length?`<h2 style="margin-top:10px">Canais na meta <small>${MF[i]}</small></h2><div class="tw"><table><thead><tr><th>Canal</th><th>Receita</th><th>Part.</th><th>MC %</th></tr></thead><tbody>
        ${chs.map(x=>`<tr><td><span class="dot" style="background:${x.c.cor}"></span> ${esc(x.c.nome)}</td><td>${brlK(x.r)}</td><td>${pc(r(x.r,tch),0)}</td><td>${pc(r(x.lb,x.r))}</td></tr>`).join("")}</tbody></table></div>`:""}
    </div>
  </section>
  <section class="panel"><h2>Tabela de metas <small>clique num mês para vê-lo acima</small></h2><div class="tw"><table><thead><tr><th>Indicador</th>${M.map((m,k)=>`<th>${k===i?`<b>${m}</b>`:`<a href="#relatorio" data-mmes="${k}">${m}</a>`}</th>`).join("")}<th>Ano</th></tr></thead><tbody>
    ${[["Receita",rb],["CMV",cmv],["Lucro bruto",lb],["Despesas fixas",df],["Desp. financeiras",fin],["Lucro líquido",ll]].map(([n,v])=>`<tr class="${n==="Lucro líquido"?"tot":""}"><td>${n}</td>${v.map(x=>`<td class="${x<0?"neg":""}">${brlK(x)}</td>`).join("")}<td>${brlK(tot(v))}</td></tr>`).join("")}
    <tr class="sub"><td>Margem de contribuição</td>${M.map((_,k)=>`<td>${pc(r(lb[k],rb[k]))}</td>`).join("")}<td>${pc(mcA)}</td></tr>
    <tr class="sub"><td>Ponto de equilíbrio</td>${M.map((_,k)=>`<td>${pe(k)!=null?brlK(pe(k)):"—"}</td>`).join("")}<td>${peA!=null?brlK(peA):"—"}</td></tr>
  </tbody></table></div><p class="src">Fonte: módulo Planejamento (${status==="aprovado"?"aprovado":"rascunho"}). Os limites de referência (margem de contribuição e margem operacional) são os do farol do DRE.</p></section>
  ${acoes}`;
}
function bindMeta(){
  document.querySelectorAll("[data-mmes]").forEach(a=>a.onclick=e=>{ e.preventDefault(); mes=+a.dataset.mmes; mesEscolhido=true; render(); });
}
