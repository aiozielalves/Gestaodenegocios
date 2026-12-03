/* ================= Empresa: modelos, cadastro inicial e configurações ================= */
const slugId = s => String(s).normalize("NFKD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"").slice(0,28) || "x";
const BASE_GRUPOS = {
  imp:["Impostos","imposto",["Simples Nacional / impostos sobre vendas"]],
  pes:["Pessoal e encargos","fixa",["Salários","INSS","FGTS","Vale-alimentação","Vale-transporte","Férias e 13º salário","Rescisões","Plano de saúde","Diaristas / mão de obra eventual"]],
  mkt:["Marketing e vendas","fixa",["Marketing e publicidade","Comissões de vendas"]],
  con:["Ocupação e estrutura","fixa",["Aluguel","Energia elétrica","Água e saneamento","Telefonia e internet","Limpeza e manutenção","IPTU e taxas"]],
  ser:["Serviços de terceiros e sistemas","fixa",["Contabilidade","Assessoria e consultoria","Jurídico","Sistemas e softwares"]],
  fin:["Despesas financeiras","financeira",["Juros e empréstimos","Tarifas bancárias","Tarifas de cartão"]],
  inv:["Investimentos e imobilizados","fixa",["Máquinas e equipamentos","Móveis e utensílios","Obras e reformas"]],
  dir:["Despesas com diretoria","fixa",["Pró-labore"]],
  out:["Outras despesas","fixa",["Despesas diversas","Despesas a identificar"]]
};
const MODELOS = {
  alimentacao:{nome:"Alimentação e delivery", cmv:["Custo das mercadorias vendidas",["Insumos e ingredientes","Bebidas para revenda","Embalagens"]], extra:{tra:["Transporte e logística","fixa",["Entregadores","Fretes","Transporte urbano (táxi, aplicativo)"]]}, ficha:true},
  comercio:{nome:"Comércio e varejo", cmv:["Custo das mercadorias vendidas",["Mercadorias para revenda","Fretes sobre compras","Embalagens"]], extra:{tra:["Logística","fixa",["Fretes de entrega","Combustível"]]}},
  servicos:{nome:"Serviços", cmv:["Custo dos serviços prestados",["Prestadores terceirizados","Materiais aplicados"]], extra:{}},
  industria:{nome:"Indústria", cmv:["Custo de produção",["Matéria-prima","Mão de obra direta","Energia de produção","Manutenção industrial"]], extra:{tra:["Logística","fixa",["Fretes de entrega"]]}}
};
function montarEstrutura(modelo, canais, comFicha){
  const M_=MODELOS[modelo]||MODELOS.servicos, grupos=[], contas=[];
  const addG=(id,nome,papel,lista)=>{ grupos.push({id,nome,papel}); lista.forEach(n=>contas.push({id:id+"_"+slugId(n),g:id,n})); };
  grupos.push({id:"rec",nome:"Receitas",papel:"receita"});
  const chs = canais.length ? canais : ["Vendas"];
  const CH = chs.map(nome=>{ const s=slugId(nome); contas.push({id:"rec_"+s,g:"rec",n:"Receita "+nome}); return {id:s,nome,receita:"rec_"+s,deducoes:[]}; });
  contas.push({id:"rec_outras",g:"rec",n:"Outras receitas",naoOperacional:true});
  addG("cmv",M_.cmv[0],"cmv",M_.cmv[1]);
  let ficha=null;
  if (comFicha){ CH.forEach(ch=>{ const id="cmv_"+ch.id; contas.push({id,g:"cmv",n:"CMV por ficha técnica — "+ch.nome}); ch.cmv=id; }); contas.push({id:"cmv_estoque",g:"cmv",n:"Diferença de estoque (compras − ficha)"}); ficha={ativo:true, estoque:"cmv_estoque"}; }
  addG("imp",...BASE_GRUPOS.imp);
  for (const [k,v] of Object.entries(M_.extra)) addG(k,...v);
  for (const k of ["pes","mkt","con","ser","fin","inv","dir","out"]) addG(k,...BASE_GRUPOS[k]);
  return {grupos, contas, canais:CH, cmvFicha:ficha, conectores:{contaAzul:true, saipos:!!comFicha}, checklist:[
    {nome:"Receitas do mês", desc:"Relatórios de faturamento de cada canal (PDF, imagem ou planilha)", tipos:["Receita"]},
    ...(comFicha?[{nome:"Itens vendidos", desc:"XLSX do Saipos → CMV por ficha técnica", tipos:["Itens vendidos Saipos"]}]:[]),
    {nome:"Despesas", desc:"CSV do Conta Azul ou comprovantes (Pix, boletos, guias, NFs)", tipos:["Fluxo de caixa Conta Azul","Comprovante de despesa","Planilha de auditoria de despesas"]}]};
}
const REGRAS_PADRAO = `Despesas: classifique pelo que foi pago. Compras de mercadoria/insumos/embalagens -> conta de CMV correspondente. Impostos sobre vendas (Simples/DAS) -> Impostos. Folha, encargos e benefícios -> Pessoal e encargos. Aluguel, energia, água, internet, limpeza -> Ocupação e estrutura. Contabilidade, consultoria, jurídico, softwares -> Serviços de terceiros e sistemas. Juros, parcelas de empréstimo e tarifas -> Despesas financeiras. Pró-labore -> Despesas com diretoria. Sem certeza: "Despesas a identificar" com confiança baixa.
Receitas: relatório de faturamento de um canal vira um lançamento na conta "Receita <canal>" com o valor bruto das vendas do mês; taxas e comissões do canal vão para a conta de dedução do canal, se existir.`;

/* ---------- cadastro inicial ---------- */
V.inicio = () => head("Cadastrar empresa", "Este espaço ainda não tem empresa. Preencha o básico: dá para ajustar centros de custo, contas, canais e regras depois, em Administração.") +
  `${liveBanner()}<form class="panel" id="setupForm" autocomplete="off"><div class="form">
    <label class="full">Nome da empresa<input id="sfNome" required maxlength="80" placeholder="Ex.: Pizzaria Bella"></label>
    <label>Segmento<input id="sfSeg" maxlength="80" placeholder="Ex.: pizzaria delivery"></label>
    <label>Primeiro ano acompanhado<input id="sfAno" type="number" min="2015" max="2100" value="${new Date().getFullYear()}"></label>
    <label class="full">Modelo de estrutura (centros de custo e contas)<select id="sfMod">${Object.entries(MODELOS).map(([k,m])=>`<option value="${k}">${esc(m.nome)}</option>`).join("")}</select></label>
    <label class="full">Canais de venda (um por linha)<textarea id="sfCan" placeholder="Balcão\niFood\nSite próprio"></textarea></label>
    <label class="full">Código de estrutura do console do administrador (opcional)<textarea id="sfCod" placeholder="Cole aqui o código gerado no console. Se preenchido, substitui o modelo e os canais acima."></textarea></label>
    <label class="full chk"><input type="checkbox" id="sfFicha"><span>CMV por ficha técnica (itens vendidos no Saipos × custo de cada produto)</span></label>
  </div><div class="actions"><button class="btn pri" type="submit" ${readOnly()||!LIVE.db?"disabled":""}>Criar empresa</button><span id="liveStatus" class="status" role="status"></span></div></form>
  <section class="panel"><h2>Prévia da estrutura</h2><div id="sfPrev"></div></section>`;
function bindInicio(){
  const prev=()=>{ const e=montarEstrutura(document.getElementById("sfMod").value, canaisDoForm(), document.getElementById("sfFicha").checked);
    document.getElementById("sfPrev").innerHTML=`<div class="tw"><table><thead><tr><th>Centro de custo</th><th style="text-align:left">Papel no DRE</th><th style="text-align:left">Contas</th></tr></thead><tbody>${e.grupos.map(g=>`<tr><td>${esc(g.nome)}</td><td style="text-align:left" class="dim">${esc((PAPEIS.find(p=>p[0]===g.papel)||[])[1])}</td><td class="wrap">${e.contas.filter(c=>c.g===g.id).map(c=>esc(c.n)).join(" · ")}</td></tr>`).join("")}</tbody></table></div>`; };
  ["sfMod","sfCan","sfFicha"].forEach(id=>document.getElementById(id).oninput=prev);
  document.getElementById("sfCod").oninput=()=>{ const c=lerCodigo(document.getElementById("sfCod").value); if (c&&c.empresa){ if(c.empresa.nome&&!document.getElementById("sfNome").value) document.getElementById("sfNome").value=c.empresa.nome; if(c.empresa.segmento&&!document.getElementById("sfSeg").value) document.getElementById("sfSeg").value=c.empresa.segmento; } if (c){ const e=c.estrutura; document.getElementById("sfPrev").innerHTML=`<p class="note">Estrutura do código: ${e.grupos.length} centros de custo, ${e.contas.length} contas, ${(e.canais||[]).length} canais.</p>`; } else prev(); }; document.getElementById("sfFicha").onchange=prev; prev();
  document.getElementById("setupForm").onsubmit=async e=>{ e.preventDefault();
    const nome=document.getElementById("sfNome").value.trim(); if(!nome) return;
    let est=montarEstrutura(document.getElementById("sfMod").value, canaisDoForm(), document.getElementById("sfFicha").checked);
    const cod=lerCodigo(document.getElementById("sfCod").value); if (cod===false){ setStatus("O código de estrutura não é válido. Copie de novo no console.", true); return; } if (cod) est=cod.estrutura;
    lastLocalWrite=Date.now();
    await write(async()=>{ await LIVE.db.doc("config/estrutura").set(est); await LIVE.db.doc("config/regras").set({texto:REGRAS_PADRAO}); await LIVE.db.doc("config/mapCA").set({map:{}}); await LIVE.db.doc("config/fichas").set({custos:{}});
      await LIVE.db.doc("config/empresa").set({nome, segmento:document.getElementById("sfSeg").value.trim(), anoInicial:+document.getElementById("sfAno").value||new Date().getFullYear(), modelo:document.getElementById("sfMod").value, criadoEm:Date.now(), criadoPor:LIVE.me}); }, "Empresa criada.");
    location.hash="#orcamento";
  };
}
function lerCodigo(txt){ txt=String(txt||"").trim(); if(!txt) return null; try{ const j=JSON.parse(txt.startsWith("GN1:")?decodeURIComponent(escape(atob(txt.slice(4)))):txt); if(!j.estrutura||!Array.isArray(j.estrutura.grupos)||!Array.isArray(j.estrutura.contas)) return false; return j; }catch(e){ return false; } }
function gerarCodigo(obj){ return "GN1:"+btoa(unescape(encodeURIComponent(JSON.stringify(obj)))); }
const canaisDoForm = () => document.getElementById("sfCan").value.split(/\n/).map(s=>s.trim()).filter(Boolean).slice(0,8);

/* ---------- configurações ---------- */
async function saveEstrutura(mut, msg){ const est=JSON.parse(JSON.stringify(CFG.estrutura)); mut(est); lastLocalWrite=Date.now(); await write(()=>LIVE.db.doc("config/estrutura").set(est), msg||"Estrutura salva."); }
const emUso = id => (LIVE.lanc||[]).some(l=>l.conta===id) || Object.values(LIVE.hist||{}).some(h=>h.real&&h.real[id]&&h.real[id].some(Boolean));
V.config = () => {
  const E=CFG.estrutura, ro=readOnly()||!LIVE.db||LIVE.isAdmin===false, emp=CFG.empresa||{}, pr=Object.assign({}, P_DEF, emp.params||{});
  const sel=(cls,ref,val,opts)=>`<select class="inl" ${ro?"disabled":""} data-${cls}="${ref}">${opts.map(([v,t])=>`<option value="${esc(v)}" ${v===val?"selected":""}>${esc(t)}</option>`).join("")}</select>`;
  const contaOpts=[["","— nenhuma —"],...B.contas.map(c=>[c.id,c.n])];
  return head("Administração", `Estrutura, metas e regras de ${esc(emp.nome||"empresa")}. Só administradores da empresa alteram esta área; mudanças valem na hora para orçamento, realização, DRE e relatório.`) +
  `${liveBanner()}${LIVE.isAdmin===false?`<p class="status err">Você pode consultar, mas só administradores alteram esta área.</p>`:""}<div class="actions" style="justify-content:flex-end"><span id="liveStatus" class="status" role="status"></span></div>
  ${acessosHTML(ro)}
  <section class="panel"><h2>Metas e limites do farol <small>padrão da empresa para todos os usuários</small></h2><div class="ctl" style="gap:16px">
    <label>Meta de margem de contribuição <input type="number" step="0.1" id="amMc" value="${(pr.mc*100).toFixed(1)}" ${ro?"disabled":""}> %</label>
    <label>Meta de margem operacional <input type="number" step="0.1" id="amMo" value="${(pr.mo*100).toFixed(1)}" ${ro?"disabled":""}> %</label>
    <label>Atenção acima de <input type="number" step="1" id="amAm" value="${Math.round(pr.amar*100)}" ${ro?"disabled":""}> %</label>
    <label>Crítico acima de <input type="number" step="1" id="amVe" value="${Math.round(pr.verm*100)}" ${ro?"disabled":""}> %</label>
    <label>Desvio mínimo R$ <input type="number" step="100" id="amMi" value="${pr.min}" ${ro?"disabled":""}></label></div></section>
  <section class="panel"><h2>Empresa</h2><div class="form">
    <label>Nome<input id="cfNome" value="${esc(emp.nome)}" ${ro?"disabled":""}></label>
    <label>Segmento<input id="cfSeg" value="${esc(emp.segmento)}" ${ro?"disabled":""}></label>
    <label>Primeiro ano acompanhado<input id="cfAno" type="number" value="${esc(emp.anoInicial)}" ${ro?"disabled":""}></label>
  </div></section>
  <section class="panel"><h2>Centros de custo e contas <small>${B.contas.length} contas · código = plano de contas do sistema financeiro</small></h2>
    ${E.grupos.map(g=>`<div class="cat"><header><h3>${ro?esc(g.nome):`<input class="inl" data-gnome="${g.id}" value="${esc(g.nome)}" style="width:260px">`}</h3><div class="actions"><span class="src">Papel:</span>${sel("gpapel",g.id,g.papel,PAPEIS)}</div></header>
      <div class="tw"><table><tbody>${E.contas.filter(c=>c.g===g.id).map(c=>`<tr class="${c.inativa?"off":""}"><td>${ro?esc(c.n):`<input class="inl" data-cnome="${c.id}" value="${esc(c.n)}" style="width:min(340px,60vw)">`}</td><td style="text-align:left">${ro?esc(c.cod||""):`<input class="inl num" data-ccod="${c.id}" value="${esc(c.cod??"")}" placeholder="código" style="width:80px">`}</td><td style="text-align:left">${ro?"":c.inativa?`<button class="btn sm" data-cativ="${c.id}">Reativar</button>`:`<button class="btn sm dan" data-cdel="${c.id}">${emUso(c.id)?"Desativar":"Remover"}</button>`}</td></tr>`).join("")}</tbody></table></div>
      ${ro?"":`<div class="actions"><input class="inl" data-cnova="${g.id}" placeholder="Nova conta em ${esc(g.nome)}" style="width:260px"><button class="btn sm" data-cadd="${g.id}">Adicionar conta</button></div>`}</div>`).join("")}
    ${ro?"":`<div class="actions" style="border-top:1px solid var(--line);padding-top:12px"><input class="inl" id="gNovo" placeholder="Novo centro de custo" style="width:240px">${sel("gpnovo","x","fixa",PAPEIS)}<button class="btn sm" id="gAdd">Adicionar centro de custo</button></div>`}
  </section>
  <section class="panel"><h2>Canais de venda <small>cada canal tem sua conta de receita, deduções (taxas, comissões) e CMV</small></h2>
    <div class="tw"><table><thead><tr><th>Canal</th><th style="text-align:left">Conta de receita</th><th style="text-align:left">Deduções do canal</th><th style="text-align:left">CMV do canal</th></tr></thead><tbody>
    ${(E.canais||[]).map((ch,i)=>`<tr><td>${ro?esc(ch.nome):`<input class="inl" data-chnome="${i}" value="${esc(ch.nome)}" style="width:150px">`}</td><td style="text-align:left">${esc(contaNome(ch.receita))}</td><td style="text-align:left">${ro?(ch.deducoes||[]).map(contaNome).map(esc).join(", "):`<select multiple size="3" class="inl" data-chded="${i}" style="min-width:220px">${B.contas.filter(c=>grupoPapel(c.g)!=="receita").map(c=>`<option value="${c.id}" ${(ch.deducoes||[]).includes(c.id)?"selected":""}>${esc(c.n)}</option>`).join("")}</select>`}</td><td style="text-align:left">${sel("chcmv",i,ch.cmv||"",contaOpts)}</td></tr>`).join("")}
    </tbody></table></div>
    ${ro?"":`<div class="actions"><input class="inl" id="chNovo" placeholder="Novo canal (ex.: Site próprio)" style="width:240px"><button class="btn sm" id="chAdd">Adicionar canal</button></div>`}
  </section>
  <section class="panel"><h2>Código da estrutura <small>para copiar a estrutura desta empresa para outra, ou para o console do administrador</small></h2>
    <div class="actions"><button class="btn" id="cfCopiar">Copiar código da estrutura</button>${ro?"":`<button class="btn" id="cfColarAbrir">Substituir estrutura por um código…</button>`}</div>
    <div id="cfColar" hidden><textarea id="cfCod" class="regras" style="min-height:90px" placeholder="Cole o código GN1:..."></textarea><div class="actions"><button class="btn dan" id="cfAplicar">Substituir estrutura</button><span class="src">Contas com lançamentos que não existirem no código ficam desativadas, não apagadas.</span></div></div></section>
  <section class="panel"><h2>Regras de classificação da IA <small>usadas na leitura de PDFs e imagens em Realização</small></h2>
    <textarea id="cfRegras" class="regras" ${ro?"disabled":""}>${esc((CFG.regras||{}).texto||"")}</textarea>
    ${ro?"":`<div class="actions"><button class="btn pri" id="cfRegrasSave">Salvar regras</button></div>`}</section>
  <section class="panel"><h2>Conta Azul: categoria → conta <small>${Object.keys(B.ca).length+Object.keys(LIVE.maps||{}).length} categorias mapeadas</small></h2>
    <div class="tw" style="max-height:340px"><table><tbody>${[...Object.entries(B.ca).map(([k,v])=>[k,v,"cfg"]),...Object.values(LIVE.maps||{}).map(m=>[m.categoria,m.conta,"aprendido"])].sort((a,b)=>a[0].localeCompare(b[0])).map(([k,v,src])=>`<tr><td>${esc(k)}</td><td style="text-align:left">${v==="ignorar"?`<span class="dim">ignorar (subtotal ou fora do resultado)</span>`:v==="compras"?esc(COMPRAS.n):esc(contaNome(v)||v)}</td><td class="dim" style="text-align:left">${src==="aprendido"?"aprendido na conferência":""}</td></tr>`).join("")||`<tr><td class="dim">Nenhuma categoria ainda. Ao importar o CSV do Conta Azul, as categorias novas pedem a conta uma vez e ficam guardadas.</td></tr>`}</tbody></table></div></section>
  ${FICHA?`<section class="panel"><h2>Fichas técnicas <small>custo unitário por produto, usado no CMV por ficha</small></h2>
    <div class="tw" style="max-height:340px"><table><tbody>${Object.entries(B.cost).map(([k,v])=>`<tr><td>${esc(k)}</td><td>${ro?nf2.format(v):`<input class="inl num" data-ficha="${esc(k)}" value="${nf2.format(v)}">`}</td></tr>`).join("")}</tbody></table></div>
    ${ro?"":`<div class="actions"><input class="inl" id="fNovo" placeholder="Produto (nome igual ao do conversor)" style="width:260px"><input class="inl num" id="fCusto" placeholder="Custo R$"><button class="btn sm" id="fAdd">Adicionar</button></div>`}</section>`:""}`;
};
function bindConfig(){
  const $=id=>document.getElementById(id), main=document.getElementById("main");
  bindAcessos();
  if ($("cfCopiar")) $("cfCopiar").onclick=async()=>{ const c=gerarCodigo({v:1, empresa:{nome:CFG.empresa.nome, segmento:CFG.empresa.segmento}, estrutura:{...CFG.estrutura}}); try{ await navigator.clipboard.writeText(c); setStatus("Código copiado."); }catch(e){ $("cfColar").hidden=false; $("cfCod").value=c; $("cfCod").select(); setStatus("Selecione e copie o código abaixo."); } };
  if (readOnly()||!LIVE.db||LIVE.isAdmin===false) return;
  const saveP=()=>{ const n=id=>parseFloat($(id).value); const params={mc:n("amMc")/100, mo:n("amMo")/100, amar:n("amAm")/100, verm:n("amVe")/100, min:n("amMi")}; if(Object.values(params).some(v=>!isFinite(v))) return; lastLocalWrite=Date.now(); store.set("params",null); write(()=>LIVE.db.doc("config/empresa").set({...CFG.empresa, params}),"Metas salvas."); };
  ["amMc","amMo","amAm","amVe","amMi"].forEach(id=>$(id).onchange=saveP);
  if ($("cfColarAbrir")) $("cfColarAbrir").onclick=()=>{ $("cfColar").hidden=false; $("cfCod").value=""; $("cfCod").focus(); };
  if ($("cfAplicar")) $("cfAplicar").onclick=()=>{ const c=lerCodigo($("cfCod").value); if(!c){ setStatus("Código inválido.", true); return; }
    if ($("cfAplicar").dataset.c!=="1"){ $("cfAplicar").dataset.c="1"; $("cfAplicar").textContent="Confirmar substituição"; return; }
    saveEstrutura(e=>{ const novo=c.estrutura; const ids=new Set(novo.contas.map(x=>x.id)); const manter=e.contas.filter(x=>!ids.has(x.id)&&emUso(x.id)).map(x=>({...x,inativa:true})); Object.assign(e, novo, {contas:[...novo.contas, ...manter]}); }, "Estrutura substituída."); };
  const saveEmp=()=>{ lastLocalWrite=Date.now(); write(()=>LIVE.db.doc("config/empresa").set({...CFG.empresa, nome:$("cfNome").value.trim()||CFG.empresa.nome, segmento:$("cfSeg").value.trim(), anoInicial:+$("cfAno").value||CFG.empresa.anoInicial}),"Empresa salva."); };
  ["cfNome","cfSeg","cfAno"].forEach(id=>$(id).onchange=saveEmp);
  main.querySelectorAll("[data-gnome]").forEach(i=>i.onchange=()=>saveEstrutura(e=>{ e.grupos.find(g=>g.id===i.dataset.gnome).nome=i.value.trim()||"Sem nome"; }));
  main.querySelectorAll("[data-gpapel]").forEach(s=>s.onchange=()=>saveEstrutura(e=>{ e.grupos.find(g=>g.id===s.dataset.gpapel).papel=s.value; }));
  main.querySelectorAll("[data-cnome]").forEach(i=>i.onchange=()=>saveEstrutura(e=>{ e.contas.find(c=>c.id===i.dataset.cnome).n=i.value.trim()||"Sem nome"; }));
  main.querySelectorAll("[data-ccod]").forEach(i=>i.onchange=()=>saveEstrutura(e=>{ const v=i.value.trim(); e.contas.find(c=>c.id===i.dataset.ccod).cod=v===""?null:(+v||v); }));
  main.querySelectorAll("[data-cdel]").forEach(b=>b.onclick=()=>{ const id=b.dataset.cdel; if(ui.confirm!==id){ ui.confirm=id; b.textContent="Confirmar"; setTimeout(()=>{ if(ui.confirm===id){ui.confirm=null; rerenderKeep();} },4000); return; } ui.confirm=null;
    saveEstrutura(e=>{ const c=e.contas.find(x=>x.id===id); if (emUso(id)) c.inativa=true; else e.contas=e.contas.filter(x=>x.id!==id); }, "Conta atualizada."); });
  main.querySelectorAll("[data-cativ]").forEach(b=>b.onclick=()=>saveEstrutura(e=>{ delete e.contas.find(c=>c.id===b.dataset.cativ).inativa; }));
  main.querySelectorAll("[data-cadd]").forEach(b=>b.onclick=()=>{ const g=b.dataset.cadd, inp=main.querySelector(`[data-cnova="${g}"]`), n=inp.value.trim(); if(!n) return;
    saveEstrutura(e=>{ let id=g+"_"+slugId(n), k=2; while(e.contas.some(c=>c.id===id)) id=g+"_"+slugId(n)+"_"+(k++); const last=e.contas.map((c,i)=>c.g===g?i:-1).filter(i=>i>=0).pop(); e.contas.splice((last??e.contas.length-1)+1,0,{id,g,n}); }, "Conta adicionada."); });
  if ($("gAdd")) $("gAdd").onclick=()=>{ const n=$("gNovo").value.trim(); if(!n) return; const papel=main.querySelector('[data-gpnovo]').value; saveEstrutura(e=>{ let id=slugId(n).slice(0,10), k=2; while(e.grupos.some(g=>g.id===id)) id=slugId(n).slice(0,8)+(k++); e.grupos.push({id,nome:n,papel}); }, "Centro de custo adicionado."); };
  main.querySelectorAll("[data-chnome]").forEach(i=>i.onchange=()=>saveEstrutura(e=>{ e.canais[+i.dataset.chnome].nome=i.value.trim()||"Canal"; }));
  main.querySelectorAll("[data-chded]").forEach(s=>s.onchange=()=>saveEstrutura(e=>{ e.canais[+s.dataset.chded].deducoes=[...s.selectedOptions].map(o=>o.value); }));
  main.querySelectorAll("[data-chcmv]").forEach(s=>s.onchange=()=>saveEstrutura(e=>{ e.canais[+s.dataset.chcmv].cmv=s.value||null; }));
  if ($("chAdd")) $("chAdd").onclick=()=>{ const n=$("chNovo").value.trim(); if(!n) return; saveEstrutura(e=>{ const s=slugId(n); const rg=(e.grupos.find(g=>g.papel==="receita")||{}).id||"rec"; if(!e.contas.some(c=>c.id==="rec_"+s)) e.contas.unshift({id:"rec_"+s,g:rg,n:"Receita "+n}); (e.canais||(e.canais=[])).push({id:s,nome:n,receita:"rec_"+s,deducoes:[]}); }, "Canal adicionado."); };
  if ($("cfRegrasSave")) $("cfRegrasSave").onclick=()=>{ lastLocalWrite=Date.now(); write(()=>LIVE.db.doc("config/regras").set({texto:$("cfRegras").value}),"Regras salvas."); };
  main.querySelectorAll("[data-ficha]").forEach(i=>i.onchange=()=>{ const v=parseBR(i.value); if(v==null) return; lastLocalWrite=Date.now(); write(()=>LIVE.db.doc("config/fichas").set({custos:{...B.cost,[i.dataset.ficha]:v}}),"Ficha salva."); });
  if ($("fAdd")) $("fAdd").onclick=()=>{ const n=$("fNovo").value.trim(), v=parseBR($("fCusto").value); if(!n||v==null) return; lastLocalWrite=Date.now(); write(()=>LIVE.db.doc("config/fichas").set({custos:{...B.cost,[n]:v}}),"Ficha adicionada."); };
}

/* ---------- usuários e acessos (Supabase) ---------- */
const MODULOS_NOMES = [["relatorio","Relatório estratégico"],["painel","Visão geral"],["dre","DRE & desvios"],["canais","Canais de venda"],["orcamento","Planejamento"],["realizacao","Realização"],["acompanhamento","Orçado × realizado"],["produtos","Cardápio & preços"],["cmv","Insumos & CMV"],["caixa","Fluxo de caixa"],["pendencias","Pendências"],["acoes","Plano de ação"],["arquitetura","Arquitetura & fechamento"]];
const ACESSO = {membros:null, convites:null};
function acessosHTML(ro){
  if (!window.GNS) return "";
  const P=GNS.PAPEIS, papelSel=(id,val,dis)=>`<select class="inl" ${dis?"disabled":""} ${id}>${Object.entries(P).map(([k,t])=>`<option value="${k}" ${k===val?"selected":""}>${t}</option>`).join("")}</select>`;
  const ms=ACESSO.membros, cs=ACESSO.convites;
  return `<section class="panel" id="acessos"><h2>Usuários e acessos <small>quem entra nesta empresa e o que pode fazer</small></h2>
    ${ms==null?`<p class="note">Carregando usuários…</p>`:`<div class="tw"><table><thead><tr><th>Pessoa</th><th style="text-align:left">Papel</th><th style="text-align:left">Módulos</th><th></th></tr></thead><tbody>
    ${ms.map(m=>`<tr class="${m.ativo?"":"off"}"><td>${esc(m.nome||"")}<div class="dim" style="font-size:12px">${esc(m.email||"")}</div></td>
      <td style="text-align:left">${papelSel(`data-mpapel="${m.user_id}"`,m.papel,ro||m.user_id===GNS.user.id)}</td>
      <td style="text-align:left" class="wrap">${m.modulos&&m.modulos.length?`<span class="chip">${m.modulos.length} selecionados</span>`:`<span class="dim">padrão do papel</span>`} ${ro?"":`<button class="linkbtn" data-mmod="${m.user_id}">ajustar</button>`}</td>
      <td>${ro||m.user_id===GNS.user.id?"":`<button class="btn sm ${m.ativo?"dan":""}" data-mativo="${m.user_id}">${m.ativo?"Bloquear":"Reativar"}</button>`}</td></tr>
      <tr id="mod-${m.user_id}" hidden><td colspan="4"><div class="chips">${MODULOS_NOMES.map(([k,t])=>`<label class="chk"><input type="checkbox" data-mk="${m.user_id}" value="${k}" ${(m.modulos&&m.modulos.length?m.modulos:(GNS.MODULOS_PADRAO[m.papel]||MODULOS_NOMES.map(x=>x[0]))).includes(k)?"checked":""}> ${t}</label>`).join("")}</div><div class="actions"><button class="btn sm pri" data-msalvar="${m.user_id}">Salvar módulos</button><button class="btn sm" data-mpadrao="${m.user_id}">Voltar ao padrão do papel</button></div></td></tr>`).join("")}
    ${(cs||[]).map(c=>`<tr><td>${esc(c.email)} <span class="chip">convite pendente</span></td><td style="text-align:left">${esc(P[c.papel])}</td><td></td><td>${ro?"":`<button class="btn sm" data-ccanc="${c.id}">Cancelar convite</button>`}</td></tr>`).join("")}
    </tbody></table></div>`}
    ${ro?"":`<form class="actions" id="convForm" autocomplete="off"><input class="inl" type="email" id="convMail" required placeholder="e-mail da pessoa" style="width:240px">${papelSel('id="convPapel"',"gestor",false)}<button class="btn pri" type="submit">Convidar</button></form>
    <p class="note">A pessoa entra com Google ou com link por e-mail usando este endereço; o acesso é liberado no primeiro login. Papéis: Administrador (tudo), Gestor (orçamento, ações, relatório), Financeiro (realização, pendências), Leitor (consulta).</p>`}
  </section>`;
}
async function carregarAcessos(){
  if (!window.GNS) return;
  const [{data:ms},{data:cs}] = await Promise.all([GNS.sb.rpc("membros_da_empresa",{emp:GNS.empresa.id}), GNS.sb.from("convites").select("*").eq("empresa_id",GNS.empresa.id)]);
  ACESSO.membros=ms||[]; ACESSO.convites=cs||[];
  if (curRoute()==="config") rerenderKeep();
}
function bindAcessos(){
  if (!window.GNS) return;
  if (ACESSO.membros==null) { carregarAcessos(); return; }
  const m=document.getElementById("main"), $=id=>document.getElementById(id);
  const upd=async(uid,patch,msg)=>{ const {error}=await GNS.sb.from("membros").update(patch).eq("empresa_id",GNS.empresa.id).eq("user_id",uid); setStatus(error?"Não foi possível salvar ("+error.message+").":msg, !!error); carregarAcessos(); };
  m.querySelectorAll("[data-mpapel]").forEach(s=>s.onchange=()=>upd(s.dataset.mpapel,{papel:s.value},"Papel alterado."));
  m.querySelectorAll("[data-mativo]").forEach(b=>b.onclick=()=>{ const x=ACESSO.membros.find(y=>y.user_id===b.dataset.mativo); upd(x.user_id,{ativo:!x.ativo}, x.ativo?"Acesso bloqueado.":"Acesso reativado."); });
  m.querySelectorAll("[data-mmod]").forEach(b=>b.onclick=()=>{ const r=$("mod-"+b.dataset.mmod); r.hidden=!r.hidden; });
  m.querySelectorAll("[data-msalvar]").forEach(b=>b.onclick=()=>{ const uid=b.dataset.msalvar; const sel=[...m.querySelectorAll(`[data-mk="${uid}"]:checked`)].map(i=>i.value); upd(uid,{modulos:sel},"Módulos salvos."); });
  m.querySelectorAll("[data-mpadrao]").forEach(b=>b.onclick=()=>upd(b.dataset.mpadrao,{modulos:null},"Módulos voltaram ao padrão do papel."));
  m.querySelectorAll("[data-ccanc]").forEach(b=>b.onclick=async()=>{ await GNS.sb.from("convites").delete().eq("id",b.dataset.ccanc); setStatus("Convite cancelado."); carregarAcessos(); });
  if ($("convForm")) $("convForm").onsubmit=async e=>{ e.preventDefault(); const email=$("convMail").value.trim().toLowerCase(); if(!email) return;
    const {error}=await GNS.sb.from("convites").upsert({empresa_id:GNS.empresa.id, email, papel:$("convPapel").value},{onConflict:"empresa_id,email"});
    setStatus(error?"Não foi possível convidar ("+error.message+").":`Convite registrado para ${email}. Envie o link da plataforma para a pessoa entrar.`, !!error); carregarAcessos(); };
}
