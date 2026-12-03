/* ================= Relatório estratégico (diagnóstico conclusivo do mês) ================= */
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
  if (lastClosed<0) return semRealizado("Relatório estratégico");
  const X=diagnostico(), emp=CFG.empresa||{};
  const rel=(LIVE.rels||{})[ymKey(ANO,mes+1)];
  const sc = X.score>=70?"fav":X.score>=45?"ate":"cri";
  const meses=M.map((_,k)=>k).filter(k=>closed[k]&&k<=mes).slice(-6);
  return head(`Relatório estratégico — ${MF[mes]} ${ANO}`, `${esc(emp.nome)}: o que aconteceu, por quê e o que fazer agora.`, `<div class="ctl">${mesSel()}<button class="btn" id="relBaixar">Baixar relatório</button></div>`) +
  `<section class="panel verdict"><div class="vhead"><div><span class="lab">Conclusão do mês</span><h2 class="vtitle">${esc(X.veredito)}${X.vsOrc?`, ${esc(X.vsOrc)}`:""}.</h2>
     <p class="note">Acumulado do ano: receita ${brlK(X.ytdRB)} (${X.ytdRBP?pc((X.ytdRB-X.ytdRBP)/X.ytdRBP):"—"} vs orçado) e resultado ${brlK(X.ytdLL)} (orçado ${brlK(X.ytdLLP)}).</p></div>
     <div class="score p-${sc}" title="Índice de saúde: média do placar"><b>${X.score}</b><span>saúde</span></div></div></section>
  <section class="grid g4">${X.placar.map(p=>`<div class="panel kpi"><span class="lab">${esc(p.n)}</span><span class="val">${p.v}</span><span class="sub"><span class="pill p-${p.k}">${p.k==="fav"?"ok":p.k==="cri"?"crítico":"atenção"}</span> ${esc(p.d)}</span></div>`).join("")}</section>
  <section class="grid gmain">
    <div class="panel"><h2>Prioridades <small>em ordem de impacto</small></h2>
      <ol class="prio">${X.C.slice(0,5).map(c=>`<li class="pr-${c.k}"><b>${esc(c.t)}</b><span>${esc(c.a)}</span>${c.cat&&CATS.includes(c.cat)&&c.k!=="fav"?`<a class="addlink" href="#acoes" data-prefill="${esc(c.cat)}">+ criar ação</a>`:""}</li>`).join("")}</ol>
    </div>
    <div class="panel"><h2>Tendência <small>últimos ${meses.length} meses</small></h2>
      <div class="chart">${chart({labels:meses.map(k=>M[k]),h:190,bars:[{n:"Receita",c:"var(--accent)",v:meses.map(k=>X.rbs[k])}],lines:[{n:"Lucro líquido",c:"var(--warn)",v:meses.map(k=>line(X.dR,"(=) LUCRO LÍQUIDO").v[k])}]})}</div>
      ${legend([["Receita","var(--accent)"],["Lucro líquido","var(--warn)"]])}
      ${X.ch.length>1?`<h2 style="margin-top:8px">Canais</h2><div class="tw"><table><tbody>${X.ch.map(c=>`<tr><td><span class="dot" style="background:${c.cor}"></span> ${esc(c.n)}</td><td>${pc(X.tch?c.r/X.tch:0,0)} da receita</td><td>MC ${pc(c.r?c.lb/c.r:null)}</td></tr>`).join("")}</tbody></table></div>`:""}
    </div>
  </section>
  <section class="grid g2">
    <div class="panel"><h2>Onde o resultado escapou <small>maiores desvios do mês</small></h2>
      ${X.desv.length?`<div class="tw"><table><tbody>${X.desv.slice(0,6).map(d=>`<tr><td>${esc(d.c.n)}</td><td style="text-align:left" class="dim">${esc(GN[d.g])}</td><td class="neg">${brl(d.f.eff)}</td><td>${pill(d.f)}</td></tr>`).join("")}</tbody></table></div>`:`<p class="note">Nenhuma conta com desvio relevante.</p>`}
    </div>
    <div class="panel"><h2>Governança</h2>
      <div class="tw"><table><tbody>
        <tr><td>Pendências abertas</td><td>${X.pend.length}</td></tr>
        <tr><td>Ações em andamento</td><td>${X.ac.length} · ganho estimado ${brl(sum(X.ac.map(a=>+a.impacto||0)))}/mês</td></tr>
        <tr><td>Itens com prazo vencido</td><td class="${X.late.length?"neg":""}">${X.late.length}</td></tr>
        <tr><td>Meses fechados no ano</td><td>${closed.filter(Boolean).length} de ${mes+1}</td></tr>
        <tr><td>Orçamento ${ANO}</td><td>${planCfg(ANO).status==="aprovado"?"aprovado":"em rascunho"}</td></tr>
      </tbody></table></div>
    </div>
  </section>
  <section class="panel"><h2>Análise do conselheiro <small>texto executivo gerado pelo Claude a partir dos números acima</small></h2>
    <div id="relTexto" class="reltexto">${rel?formatRel(rel.texto):`<p class="note">Gere uma leitura executiva do mês: diagnóstico, causas prováveis e as três decisões da semana. Fica salva para a equipe.</p>`}</div>
    <div class="actions">${readOnly()?"":`<button class="btn pri" id="relGerar">${rel?"Gerar de novo":"Gerar análise"}</button>`}${rel?`<span class="src">Gerada em ${new Date(rel.geradoEm).toLocaleString("pt-BR",{dateStyle:"short",timeStyle:"short"})}</span>`:""}<span id="liveStatus" class="status" role="status"></span></div>
  </section>
  <p class="src">Método: margem de contribuição = (receita − impostos − CMV) ÷ receita; ponto de equilíbrio = (despesas fixas + financeiras) ÷ margem de contribuição; margem de segurança = (receita − ponto de equilíbrio) ÷ receita; índice de saúde = média do placar (ok 100, atenção 55, crítico 10).</p>`;
};
const formatRel = t => esc(t||"").split(/\n{2,}/).map(p=>`<p>${p.replace(/\n/g,"<br>").replace(/\*\*(.+?)\*\*/g,"<b>$1</b>")}</p>`).join("");
function relPrompt(X){
  const emp=CFG.empresa||{};
  return `Você é um conselheiro executivo de pequenos negócios. Escreva em português, tom direto de quem já dirigiu empresas, para o dono da ${emp.nome||"empresa"} (${emp.segmento||""}).
Mês: ${MF[X.i]} de ${ANO}. Use SOMENTE os números abaixo; não invente dados.
Resultado: ${X.veredito}${X.vsOrc?", "+X.vsOrc:""}. Acumulado do ano: receita ${brl(X.ytdRB)} (orçado ${brl(X.ytdRBP)}), resultado ${brl(X.ytdLL)} (orçado ${brl(X.ytdLLP)}).
Placar: ${X.placar.map(p=>`${p.n}: ${p.v} (${p.d})`).join("; ")}.
Canais: ${X.ch.map(c=>`${c.n} ${pc(X.tch?c.r/X.tch:0,0)} da receita, MC ${pc(c.r?c.lb/c.r:null)}`).join("; ")||"um canal"}.
Maiores desvios do mês: ${X.desv.slice(0,6).map(d=>`${d.c.n} ${brl(d.f.eff)}`).join("; ")||"nenhum relevante"}.
Prioridades calculadas: ${X.C.map(c=>c.t+" "+c.a).join(" | ")}.
Governança: ${X.pend.length} pendências abertas, ${X.ac.length} ações em andamento, ${X.late.length} vencidas.
Formato: 4 parágrafos curtos, sem títulos e sem listas longas. 1) Diagnóstico em uma frase forte e o que ela significa. 2) Causas prováveis, ligando os números. 3) As três decisões da semana, numeradas na mesma linha, cada uma com dono sugerido e efeito esperado. 4) O que acompanhar no próximo fechamento. Máximo de 220 palavras.`;
}
function bindRelatorio(){
  const g=document.getElementById("relGerar");
  if (g) g.onclick=async()=>{
    const sample=await claude.use("sample"); const box=document.getElementById("relTexto");
    if (!sample){ setStatus("A IA não está disponível nesta visualização.", true); return; }
    g.disabled=true; box.innerHTML=`<p class="note">Escrevendo a análise…</p>`;
    try{ const X=diagnostico(); const {text}=await sample(relPrompt(X), {modelTier:"default", cache:false, onText:({text})=>{ box.innerHTML=formatRel(text); }});
      lastLocalWrite=Date.now(); await write(()=>LIVE.db.doc("relatorios/"+ymKey(ANO,mes+1)).set({texto:text, geradoEm:Date.now(), geradoPor:LIVE.me}), "Análise salva.");
    }catch(e){ setStatus(e.code==="not_granted"?"Seu usuário não pode gerar a análise.":e.code==="limite_mensal"?"Limite mensal de IA atingido.":"Não foi possível gerar a análise ("+(e.code||"erro")+").", true); }
    finally{ g.disabled=false; }
  };
  const bx=document.getElementById("relBaixar");
  if (bx) bx.onclick=async()=>{
    const dl=await claude.use("downloads"); if(!dl){ setStatus("Download indisponível nesta visualização.", true); return; }
    const css=[...document.querySelectorAll("style")].map(s=>s.textContent).join("\n");
    const body=document.querySelector("#main .view").innerHTML.replace(/<button[^>]*>.*?<\/button>/g,"").replace(/<select[\s\S]*?<\/select>/g,"");
    const html=`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório ${esc(CFG.empresa.nome)} ${M[mes]} ${ANO}</title><style>${css} body{padding:24px} .relrail{display:none}</style></head><body><main style="display:flex;flex-direction:column;gap:18px;max-width:1100px;margin:auto">${body}</main></body></html>`;
    try{ await dl.save({filename:`relatorio-${slugId(CFG.empresa.nome)}-${ANO}-${pad2(mes+1)}.html`, data:html}); }catch(e){ if(e.code!=="declined") setStatus("Não foi possível baixar ("+e.code+").", true); }
  };
}
