/* ================= Balanço: automático mês a mês + cadastros (bens, empréstimos, outros saldos) ================= */
// Coleção "balanco": {tipo:"bem"|"divida"|"saldo", ...}. Caixa vem do Fluxo de caixa; resultado vem do DRE realizado.
const BAL_CONTAS = {
  receber:{n:"Recebíveis de apps e cartões", g:"ac", d:"repasses do iFood, Anota Aí e maquininhas a receber no fim do mês"},
  estoque:{n:"Estoque de insumos e bebidas", g:"ac", d:"contagem (ou estimativa) do estoque no fim do mês"},
  outros_ativos:{n:"Outros ativos", g:"ac", d:"adiantamentos, depósitos, cauções"},
  fornecedores:{n:"Fornecedores a pagar", g:"pc", d:"boletos e notas de compra em aberto"},
  folha:{n:"Salários e encargos a pagar", g:"pc", d:"folha do mês, pagas no mês seguinte"},
  impostos:{n:"Impostos a recolher", g:"pc", d:"guias do mês, pagas no mês seguinte"},
  outros_passivos:{n:"Outras obrigações", g:"pc", d:"contas a pagar diversas, aluguel em atraso etc."},
  capital:{n:"Capital social", g:"pl", d:"capital integralizado pelos sócios (contrato social)"},
  lucros_ant:{n:"Lucros acumulados de anos anteriores", g:"pl", d:"saldo de lucros/prejuízos até 31/12 do ano anterior"}
};
const BENS_CAT = [["Equipamentos de cozinha",120],["Móveis e utensílios",120],["Instalações e reformas",120],["Veículos",60],["Informática",60],["Outros",120]];
const ymOf = (ano,k) => `${ano}-${pad2(k+1)}`;                 // k: 0..11; k=-1 → dezembro do ano anterior
const ymK = k => k<0 ? ymOf(ANO-1,11) : ymOf(ANO,k);
const mDiff = (a,b) => { const [ya,ma]=a.split("-").map(Number), [yb,mb]=b.split("-").map(Number); return (yb-ya)*12+(mb-ma); };
const ymAdd = (ym,n) => { const [y,m]=ym.split("-").map(Number); const t=y*12+(m-1)+n; return `${Math.floor(t/12)}-${pad2(t%12+1)}`; };

function balBem(b, ym){ // valores do bem no fim do mês ym
  const a=String(b.data||"").slice(0,7); if(!a || mDiff(a,ym)<0) return null;
  const vida=+b.vida||120, n=Math.min(vida, Math.max(0, mDiff(a,ym))); const dm=(+b.valor||0)/vida;
  return {bruto:+b.valor||0, dep:dm*n, liq:(+b.valor||0)-dm*n, dm:n<vida?dm:0};
}
function balDivida(d, ym){ // saldo devedor no fim do mês ym
  const c=String(d.data||"").slice(0,7); if(!c || mDiff(c,ym)<0) return null;
  const P=+d.valor||0, N=+d.parcelas||1, i=(+d.taxa||0)/100, car=+d.carencia||0, ini=ymAdd(c, car+1);
  const pagas=Math.max(0, Math.min(N, mDiff(ini,ym)+1));
  const pmt = i>0 ? P*i/(1-Math.pow(1+i,-N)) : P/N;
  const saldo = pagas>=N ? 0 : i>0 ? P*Math.pow(1+i,pagas) - pmt*(Math.pow(1+i,pagas)-1)/i : P*(1-pagas/N);
  return {saldo:Math.max(0,saldo), pmt, pagas, N};
}
function balSaldo(conta, ym){ // último valor informado até o mês (vale até ser atualizado)
  let best=null; for(const s of (LIVE.bal||[])) if(s.tipo==="saldo" && s.conta===conta && s.ym<=ym && (!best||s.ym>best.ym)) best=s;
  return best ? {v:+best.valor, ym:best.ym, exato:best.ym===ym} : null;
}
function balPos(k){ // posição patrimonial no fim do mês k (k=-1: início do ano)
  const ym=ymK(k), B=LIVE.bal||[], F=LIVE.snap&&LIVE.snap.fluxo;
  const Lf=l=>F&&F.find(x=>x.l.startsWith(l));
  let caixa=null;
  if(F){ const sf=Lf("Saldo Final"), si=Lf("Saldo do Mês Anterior"), rec=Lf("Total de Recebimentos"), pag=Lf("Total de Pagamentos");
    if(k<0) caixa=si&&si.r[0]!=null&&(rec.r[0]||pag.r[0])?si.r[0]:null;
    else if(sf && (rec.r[k]||pag.r[k])) caixa=sf.r[k]; }
  const S=Object.fromEntries(Object.keys(BAL_CONTAS).map(c=>[c,balSaldo(c,ym)]));
  const bens=B.filter(b=>b.tipo==="bem").map(b=>balBem(b,ym)).filter(Boolean);
  const imob={bruto:sum(bens.map(b=>b.bruto)), dep:sum(bens.map(b=>b.dep))}; imob.liq=imob.bruto-imob.dep;
  const divs=B.filter(d=>d.tipo==="divida").map(d=>({d, a:balDivida(d,ym), f:balDivida(d,ymAdd(ym,12))})).filter(x=>x.a);
  const divT=sum(divs.map(x=>x.a.saldo)), divCP=sum(divs.map(x=>x.a.saldo-(x.f?x.f.saldo:0)));
  // resultado do ano até o mês (DRE realizado) menos depreciação do ano (fora do DRE)
  let res=0, mesesRes=0; for(let j=0;j<=k;j++) if(closed[j]){ res+=line(D.real,"(=) LUCRO LÍQUIDO").v[j]||0; mesesRes++; }
  const depAno = k<0 ? 0 : imob.dep - sum(B.filter(b=>b.tipo==="bem").map(b=>balBem(b,ymK(-1))).filter(Boolean).map(b=>b.dep));
  const v=c=>S[c]?S[c].v:0;
  const AC=(caixa||0)+v("receber")+v("estoque")+v("outros_ativos"), ANC=imob.liq, AT=AC+ANC;
  const PC=v("fornecedores")+v("folha")+v("impostos")+v("outros_passivos")+divCP, PNC=divT-divCP, PT=PC+PNC;
  const resAno=res-depAno, PL=v("capital")+v("lucros_ant")+resAno, dif=AT-PT-PL;
  return {k, ym, caixa, S, imob, divT, divCP, res, depAno, resAno, mesesRes, AC, ANC, AT, PC, PNC, PT, PL, dif, nBens:bens.length, nDivs:divs.length};
}
function balLinhas(p){ // linhas da demonstração [rótulo, valor, classe, origem, informado?]
  const s=c=>p.S[c]?p.S[c].v:null, o=c=>p.S[c]?(p.S[c].exato?"informado no mês":`último informado: ${M[+p.S[c].ym.slice(5)-1]}/${p.S[c].ym.slice(2,4)}`):"a informar";
  return [
    ["ATIVO",p.AT,"tot"],
    ["Ativo circulante",p.AC,"sub"],
    ["Caixa e bancos",p.caixa,"","Fluxo de caixa (saldo final)",p.caixa!=null],
    ...["receber","estoque","outros_ativos"].map(c=>[BAL_CONTAS[c].n,s(c),"",o(c),s(c)!=null,c]),
    ["Ativo não circulante",p.ANC,"sub"],
    ["Imobilizado (valor de compra)",p.nBens?p.imob.bruto:null,"",`${p.nBens} bens cadastrados`,p.nBens>0,"bens"],
    ["(−) Depreciação acumulada",p.nBens?-p.imob.dep:null,"","calculada pela vida útil",p.nBens>0,"bens"],
    ["PASSIVO",p.PT,"tot"],
    ["Passivo circulante",p.PC,"sub"],
    ...["fornecedores","folha","impostos","outros_passivos"].map(c=>[BAL_CONTAS[c].n,s(c),"",o(c),s(c)!=null,c]),
    ["Empréstimos — parcelas dos próximos 12 meses",p.nDivs?p.divCP:null,"",`${p.nDivs} contratos cadastrados`,p.nDivs>0,"dividas"],
    ["Passivo não circulante",p.PNC,"sub"],
    ["Empréstimos — parcelas após 12 meses",p.nDivs?p.PNC:null,"","saldo devedor dos contratos",p.nDivs>0,"dividas"],
    ["PATRIMÔNIO LÍQUIDO",p.PL,"tot"],
    ["Capital social",s("capital"),"",o("capital"),s("capital")!=null,"capital"],
    ["Lucros acumulados de anos anteriores",s("lucros_ant"),"",o("lucros_ant"),s("lucros_ant")!=null,"lucros_ant"],
    [`Resultado do ano até ${p.k<0?"o início":M[p.k]}`,p.resAno,"",p.k<0?"—":`DRE realizado (${p.mesesRes} meses)${p.depAno?" − depreciação":""}`,true],
    ["Diferença a conciliar",p.dif,"dif","ativo − passivo − patrimônio líquido",Math.abs(p.dif)<1]
  ];
}
V.balanco = () => {
  const F=LIVE.snap&&LIVE.snap.fluxo;
  const temCx=k=>{ if(!F) return false; const r=F.find(x=>x.l.startsWith("Total de Recebimentos")), q=F.find(x=>x.l.startsWith("Total de Pagamentos")); return !!(r&&(r.r[k]||q.r[k])); };
  const ks=M.map((_,k)=>k).filter(k=>closed[k]||temCx(k)); const ksU=ks.length?ks:[0];
  const P=perGet("balanco",ksU), isM=P.m==="mes", aba=ui.balAba||"bal";
  const comCx=ksU.filter(temCx), kSel=isM?P.k:(comCx.length?comCx[comCx.length-1]:ksU[ksU.length-1]);
  const ctl=`<div class="ctl">${perSel("balanco",ksU,P,[["mes","Mês"],["ano","Ano"]])}${anoSel()}</div>`;
  const tabs=`<div class="seg baltabs" role="tablist" aria-label="Balanço">${[["bal","Balanço"],["bens","Bens e equipamentos"],["dividas","Empréstimos e financiamentos"],["saldos","Outros saldos"]].map(([v,n])=>`<button role="tab" data-balaba="${v}" aria-pressed="${aba===v}">${n}</button>`).join("")}</div>`;
  const titulo=`Balanço — ${isM?MF[kSel]+" "+ANO:"ano "+ANO}`;
  const sub="O que a empresa tem (ativo), o que deve (passivo) e o que pertence aos sócios (patrimônio líquido), montado automaticamente mês a mês.";
  let corpo="";
  if(aba==="bens") corpo=balBensView(kSel);
  else if(aba==="dividas") corpo=balDividasView(kSel);
  else if(aba==="saldos") corpo=balSaldosView(ksU);
  else corpo=balView(ksU,P,kSel,isM);
  return head(titulo, sub, ctl) + tabs + corpo;
};
function balView(ks,P,kSel,isM){
  const p=balPos(kSel), ant=balPos(isM?(ks[ks.indexOf(kSel)-1]??-1):-1);
  const L=balLinhas(p), falta=L.filter(l=>!l[2]&&l[4]===false), totInf=L.filter(l=>!l[2]).length;
  const kpi=(lab,val,sub,k)=>`<div class="panel kpi"><span class="lab">${lab}</span><span class="val">${val}</span><span class="sub">${k?`<span class="pill p-${k}">${k==="fav"?"ok":k==="cri"?"crítico":"atenção"}</span> `:""}${sub}</span></div>`;
  const lc=p.PC>0?p.AC/p.PC:null, end=p.AT>0&&p.PT>0?p.PT/p.AT:null;
  const fmt=v=>v==null?`<span class="dim">a informar</span>`:brl(v);
  const varC=(a,b)=>a==null||b==null?`<td class="dim">—</td>`:`<td class="${a-b<0?"neg":a-b>0?"pos":"dim"}">${a-b?(a-b>0?"+":"")+brlK(a-b):"—"}</td>`;
  const linha=(l,la)=>{ const cls=l[2]==="tot"?"tot":l[2]==="sub"?"sub":l[2]==="dif"?(Math.abs(l[1])<1?"":"warnrow"):"";
    const go=l[5]?` <button class="linkbtn" data-balgo="${l[5]}">${l[4]?"editar":"informar"}</button>`:"";
    return `<tr class="${cls}"><td>${esc(l[0])}${l[2]===""&&l[4]===false?' <span class="pill p-ate">falta</span>':""}</td><td class="${l[1]<0?"neg":""}">${fmt(l[1])}</td>${isM?(l[2]==="dif"?"<td></td><td></td>":`<td class="dim">${la==null?"—":brlK(la)}</td>${varC(l[1],la)}`):""}<td style="text-align:left" class="dim">${esc(l[3]||"")}${go}</td></tr>`; };
  const LA=balLinhas(ant);
  let tabela;
  if(isM){
    tabela=`<div class="tw"><table class="baltab"><thead><tr><th>Conta</th><th>${MF[kSel]}</th><th>${ant.k<0?"Início do ano":MF[ant.k]}</th><th>Variação</th><th style="text-align:left">Origem</th></tr></thead><tbody>${L.map((l,i)=>linha(l,LA[i][1])).join("")}</tbody></table></div>`;
  } else {
    const cols=[-1,...ks], Ps=cols.map(balPos), Ls=Ps.map(balLinhas);
    tabela=`<div class="tw"><table class="baltab"><thead><tr><th>Conta</th>${cols.map(k=>`<th>${k<0?"Início":M[k]}</th>`).join("")}</tr></thead><tbody>${L.map((l,i)=>{ const cls=l[2]==="tot"?"tot":l[2]==="sub"?"sub":l[2]==="dif"?"warnrow":"";
      return `<tr class="${cls}"><td>${esc(l[0])}</td>${Ls.map(x=>`<td class="${x[i][1]<0?"neg":""}">${x[i][1]==null?'<span class="dim">—</span>':brlK(x[i][1])}</td>`).join("")}</tr>`; }).join("")}</tbody></table></div>`;
  }
  return `<section class="grid g4">
    ${kpi("Ativo total", brlK(p.AT), `circulante ${brlK(p.AC)} · imobilizado ${brlK(p.ANC)}`, null)}
    ${kpi("Patrimônio líquido", brlK(p.PL), `capital + lucros acumulados + resultado do ano`, p.PL<0?"cri":null)}
    ${kpi("Liquidez corrente", lc==null?"—":nf2.format(lc), lc==null?"sem obrigações de curto prazo informadas":`R$ ${nf2.format(lc)} disponíveis para cada R$ 1 a pagar em 12 meses`, lc==null?null:lc>=1.2?"fav":lc>=1?"ate":"cri")}
    ${kpi("Endividamento", end==null?"—":pc(end,0), end==null?"sem dívidas nem contas a pagar informadas":`do ativo é financiado por terceiros`, end==null?null:end<=0.5?"fav":end<=0.7?"ate":"cri")}
  </section>
  ${falta.length?`<div class="note banner"><b>${totInf-falta.length} de ${totInf}</b> contas do balanço preenchidas em ${MF[kSel].toLowerCase()}. Para completar: ${[falta.some(l=>l[5]&&BAL_CONTAS[l[5]])?`<button class="linkbtn" data-balgo="receber">informar outros saldos</button> (${falta.filter(l=>l[5]&&BAL_CONTAS[l[5]]).length})`:"",falta.some(l=>l[5]==="bens")?`<button class="linkbtn" data-balgo="bens">cadastrar bens e equipamentos</button>`:"",falta.some(l=>l[5]==="dividas")?`<button class="linkbtn" data-balgo="dividas">cadastrar empréstimos</button>`:"",falta.some(l=>l[0]==="Caixa e bancos")?"atualizar o fluxo de caixa da planilha":""].filter(Boolean).join(" · ")}. Enquanto faltar informação, a linha <i>Diferença a conciliar</i> mostra quanto o balanço ainda não fecha.</div>`:""}
  <section class="panel"><h2>${isM?`Posição em ${MF[kSel].toLowerCase()} de ${ANO}`:`Evolução mês a mês e consolidado de ${ANO}`} <small>${isM?"comparado ao mês anterior":`posição no fim de cada mês; indicadores acima: ${MF[kSel].toLowerCase()}, último mês com caixa`}</small></h2>${tabela}
    <div class="actions"><button class="btn" id="balCsv">Baixar balanço (CSV)</button><span id="liveStatus" class="status" role="status"></span></div>
    <p class="src">Automático: caixa do Fluxo de caixa; resultado do DRE realizado (menos a depreciação dos bens, que não passa pelo DRE); imobilizado, depreciação e empréstimos dos cadastros. Os demais saldos valem a partir do mês informado até a próxima atualização.</p></section>`;
}
const balPode = () => !readOnly();
function balBensView(kSel){
  const ym=ymK(kSel), L=(LIVE.bal||[]).filter(b=>b.tipo==="bem").map(b=>({b, x:balBem(b,ym)})).sort((a,b)=>String(a.b.data).localeCompare(String(b.b.data)));
  const T=L.filter(r=>r.x), tb=sum(T.map(r=>r.x.bruto)), td=sum(T.map(r=>r.x.dep)), tm=sum(T.map(r=>r.x.dm));
  return `<section class="panel"><h2>Bens e equipamentos <small>imobilizado e depreciação · posição em ${MF[kSel].toLowerCase()}/${ANO}</small></h2>
    ${balPode()?`<form id="balForm" class="cform" data-baltipo="bem">
      <label class="grow">Bem<input name="nome" required placeholder="ex.: forno a lenha, freezer, moto de entrega"></label>
      <label>Categoria<select name="cat">${BENS_CAT.map(([c,v])=>`<option data-vida="${v}">${c}</option>`).join("")}</select></label>
      <label>Data de compra<input name="data" type="date" required></label>
      <label>Valor (R$)<input name="valor" inputmode="decimal" required placeholder="0,00" style="width:100px"></label>
      <label>Vida útil (meses)<input name="vida" type="number" min="12" max="600" value="120" style="width:80px"></label>
      <button class="btn pri" type="submit">Adicionar</button></form>`:""}
    ${L.length?`<div class="tw"><table><thead><tr><th>Bem</th><th style="text-align:left">Categoria</th><th>Compra</th><th>Valor</th><th>Vida útil</th><th>Depreciação/mês</th><th>Depreciação acumulada</th><th>Valor líquido</th>${balPode()?"<th></th>":""}</tr></thead><tbody>
      ${L.map(({b,x})=>`<tr><td>${esc(b.nome)}</td><td style="text-align:left" class="dim">${esc(b.cat||"")}</td><td>${fmtDate(b.data)}</td><td>${brl(+b.valor)}</td><td>${b.vida} meses</td><td>${x?brl(x.dm):'<span class="dim">ainda não comprado</span>'}</td><td>${x?brl(x.dep):"—"}</td><td>${x?brl(x.liq):"—"}</td>${balPode()?`<td><button class="linkbtn" data-baldel="${esc(b.id)}">Excluir</button></td>`:""}</tr>`).join("")}
      <tr class="tot"><td>Total</td><td></td><td></td><td>${brl(tb)}</td><td></td><td>${brl(tm)}</td><td>${brl(td)}</td><td>${brl(tb-td)}</td>${balPode()?"<td></td>":""}</tr>
    </tbody></table></div>`:`<p class="note">Nenhum bem cadastrado. Cadastre fornos, freezers, mesas, reformas, veículos e computadores: o balanço passa a mostrar o imobilizado e a depreciação de cada mês.</p>`}
    <p class="src">Depreciação linear a partir do mês seguinte à compra. Vida útil sugerida por categoria (equipamentos, móveis e instalações 10 anos; veículos e informática 5 anos), ajustável. ${tm?`A depreciação de ${brl(tm)}/mês não está no DRE: entra no resultado do balanço.`:""}</p>
    <span id="liveStatus" class="status" role="status"></span></section>`;
}
function balDividasView(kSel){
  const ym=ymK(kSel), L=(LIVE.bal||[]).filter(d=>d.tipo==="divida").map(d=>({d, x:balDivida(d,ym), f:balDivida(d,ymAdd(ym,12))})).sort((a,b)=>String(a.d.data).localeCompare(String(b.d.data)));
  const ts=sum(L.map(r=>r.x?r.x.saldo:0)), tcp=sum(L.map(r=>r.x?r.x.saldo-(r.f?r.f.saldo:0):0)), tp=sum(L.map(r=>r.x&&r.x.pagas<r.x.N?r.x.pmt:0));
  return `<section class="panel"><h2>Empréstimos e financiamentos <small>saldo devedor · posição em ${MF[kSel].toLowerCase()}/${ANO}</small></h2>
    ${balPode()?`<form id="balForm" class="cform" data-baltipo="divida">
      <label class="grow">Credor / contrato<input name="credor" required placeholder="ex.: BNB capital de giro, financiamento do forno"></label>
      <label>Contratação<input name="data" type="date" required></label>
      <label>Valor (R$)<input name="valor" inputmode="decimal" required placeholder="0,00" style="width:110px"></label>
      <label>Parcelas<input name="parcelas" type="number" min="1" max="360" required style="width:70px"></label>
      <label>Juros % a.m.<input name="taxa" inputmode="decimal" placeholder="opcional" style="width:80px"></label>
      <label>Carência (meses)<input name="carencia" type="number" min="0" max="60" value="0" style="width:70px"></label>
      <button class="btn pri" type="submit">Adicionar</button></form>`:""}
    ${L.length?`<div class="tw"><table><thead><tr><th>Contrato</th><th>Contratação</th><th>Valor</th><th>Parcela estimada</th><th>Parcelas pagas</th><th>Saldo devedor</th><th>Vence em 12 meses</th>${balPode()?"<th></th>":""}</tr></thead><tbody>
      ${L.map(({d,x,f})=>`<tr><td>${esc(d.credor)}</td><td>${fmtDate(d.data)}</td><td>${brl(+d.valor)}</td><td>${x?brl(x.pmt):"—"}</td><td>${x?`${x.pagas} de ${x.N}`:'<span class="dim">ainda não contratado</span>'}</td><td>${x?brl(x.saldo):"—"}</td><td>${x?brl(x.saldo-(f?f.saldo:0)):"—"}</td>${balPode()?`<td><button class="linkbtn" data-baldel="${esc(d.id)}">Excluir</button></td>`:""}</tr>`).join("")}
      <tr class="tot"><td>Total</td><td></td><td></td><td>${brl(tp)}</td><td></td><td>${brl(ts)}</td><td>${brl(tcp)}</td>${balPode()?"<td></td>":""}</tr>
    </tbody></table></div>`:`<p class="note">Nenhum contrato cadastrado. Cadastre empréstimos e financiamentos (banco, máquinas, veículos): o balanço separa o que vence em 12 meses (curto prazo) do restante.</p>`}
    <p class="src">Com juros informados, o saldo segue a tabela Price (parcelas iguais); sem juros, amortização linear. A primeira parcela vence no mês seguinte ao fim da carência. Para conferir, compare o saldo com o extrato do banco.</p>
    <span id="liveStatus" class="status" role="status"></span></section>`;
}
function balSaldosView(ks){
  const cols=[-1,...ks], ro=!balPode();
  const grupos=[["ac","Ativo circulante"],["pc","Passivo circulante"],["pl","Patrimônio líquido"]];
  return `<section class="panel"><h2>Outros saldos <small>valores de fim de mês que não vêm do DRE nem do caixa</small></h2>
    <p class="note">Digite o saldo no fim de cada mês. Um valor vale até ser atualizado: preencher só quando mudar já basta (a célula em cinza mostra o valor herdado). Para apagar, deixe a célula vazia.</p>
    <div class="tw"><table class="balgrid"><thead><tr><th>Conta</th>${cols.map(k=>`<th>${k<0?`Início (dez/${String(ANO-1).slice(2)})`:M[k]}</th>`).join("")}</tr></thead><tbody>
    ${grupos.map(([g,gn])=>`<tr class="sub"><td colspan="${cols.length+1}">${gn}</td></tr>`+Object.entries(BAL_CONTAS).filter(([,c])=>c.g===g).map(([id,c])=>`<tr><td title="${esc(c.d)}">${esc(c.n)}<br><small class="dim">${esc(c.d)}</small></td>${cols.map(k=>{ const ym=ymK(k), s=balSaldo(id,ym), ex=s&&s.exato;
      return `<td><input class="bcel" id="bc_${id}_${ym}" data-conta="${id}" data-ym="${ym}" inputmode="decimal" ${ro?"disabled":""} value="${ex?nf2.format(s.v):""}" placeholder="${s&&!ex?nf2.format(s.v):""}" aria-label="${esc(c.n)} ${ym}"></td>`; }).join("")}</tr>`).join("")).join("")}
    </tbody></table></div><span id="liveStatus" class="status" role="status"></span>
    <p class="src">Sugestões de fonte: recebíveis no extrato de repasses do iFood e da maquininha; estoque pela contagem do fim do mês; fornecedores, folha e impostos pelas contas a pagar do mês seguinte; capital social pelo contrato social.</p></section>`;
}
const numBR = s => { s=String(s||"").trim(); if(!s) return null; const v=parseFloat(s.replace(/[R$\s]/g,"").replace(/\./g,"").replace(",",".")); return isNaN(v)?NaN:v; };
function bindBalanco(){
  const main=document.getElementById("main");
  main.querySelectorAll("[data-balaba]").forEach(b=>b.onclick=()=>{ ui.balAba=b.dataset.balaba; rerenderKeep(); });
  main.querySelectorAll("[data-balgo]").forEach(b=>b.onclick=()=>{ const g=b.dataset.balgo; ui.balAba=g==="bens"||g==="dividas"?g:"saldos"; render(); if(ui.balAba==="saldos"){ const c=document.querySelector(`.bcel[data-conta="${g}"]`); if(c) c.focus(); } });
  const f=document.getElementById("balForm");
  if(f){ const cat=f.querySelector('[name="cat"]'), vida=f.querySelector('[name="vida"]'); if(cat&&vida) cat.onchange=()=>{ vida.value=cat.selectedOptions[0].dataset.vida; };
    f.onsubmit=e=>{ e.preventDefault(); const fd=Object.fromEntries(new FormData(f)); const t=f.dataset.baltipo, valor=numBR(fd.valor);
      if(!(valor>0)){ setStatus("Informe um valor válido.", true); return; }
      const d=t==="bem"?{tipo:"bem", nome:fd.nome.trim(), cat:fd.cat, data:fd.data, valor, vida:+fd.vida||120}
        :{tipo:"divida", credor:fd.credor.trim(), data:fd.data, valor, parcelas:+fd.parcelas||1, taxa:numBR(fd.taxa)||0, carencia:+fd.carencia||0};
      write(async()=>{ await LIVE.db.collection("balanco").add({...d, criadoEm:Date.now(), criadoPor:LIVE.me}); rerenderKeep(); }, t==="bem"?"Bem cadastrado.":"Contrato cadastrado."); }; }
  main.querySelectorAll("[data-baldel]").forEach(b=>b.onclick=()=>{ const id=b.dataset.baldel;
    if(ui.balDel!==id){ ui.balDel=id; b.textContent="Confirmar exclusão"; b.classList.add("danger"); return; }
    ui.balDel=null; write(async()=>{ await LIVE.db.doc("balanco/"+id).delete(); rerenderKeep(); }, "Excluído."); });
  main.querySelectorAll(".bcel").forEach(inp=>inp.onchange=()=>{ const v=numBR(inp.value), id=`saldo_${inp.dataset.conta}_${inp.dataset.ym}`;
    if(Number.isNaN(v)){ setStatus("Valor inválido: use números, ex.: 12.500,00", true); return; }
    write(()=> v==null ? LIVE.db.doc("balanco/"+id).delete() : LIVE.db.doc("balanco/"+id).set({tipo:"saldo", conta:inp.dataset.conta, ym:inp.dataset.ym, valor:v, criadoEm:Date.now(), criadoPor:LIVE.me}), "Saldo salvo."); });
  const cx=document.getElementById("balCsv");
  if(cx) cx.onclick=async()=>{ const dl=await claude.use("downloads"); if(!dl){ setStatus("Download indisponível nesta visualização.", true); return; }
    const F=LIVE.snap&&LIVE.snap.fluxo, ks=M.map((_,k)=>k).filter(k=>closed[k]||(F&&balPos(k).caixa!=null)), cols=[-1,...ks], Ls=cols.map(k=>balLinhas(balPos(k)));
    const q=v=>`"${String(v??"").replace(/"/g,'""')}"`, n=v=>v==null?"":String(Math.round(v*100)/100).replace(".",",");
    const csv="﻿"+["Conta",...cols.map(k=>k<0?"Início":MF[k])].map(q).join(";")+"\n"+Ls[0].map((l,i)=>[q(l[0]),...Ls.map(x=>n(x[i][1]))].join(";")).join("\n");
    try{ await dl.save({filename:`balanco-${slugId(CFG.empresa.nome)}-${ANO}.csv`, data:csv}); }catch(e){ if(e.code!=="declined") setStatus("Não foi possível baixar ("+e.code+").", true); } };
}
