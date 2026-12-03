<div class="app">
  <nav class="rail" aria-label="Seções">
    <div class="brand"><b>Administração</b><span>Gestão de Negócios</span></div>
    <div class="navgrp nav"><h6>Carteira</h6>
      <a href="#clientes">Clientes</a>
      <a href="#novo">Novo cliente</a>
    </div>
    <div class="navgrp nav"><h6>Padrões</h6>
      <a href="#modelos">Modelos de estrutura</a>
      <a href="#metodo">Método e rotina</a>
    </div>
    <div class="foot">Só administradores abrem este console. Os dados de cada cliente ficam no espaço dele; aqui ficam o cadastro, o status e as estruturas.</div>
  </nav>
  <main id="main"></main>
</div>
<script>
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const head = (t,p,ctl="") => `<header class="head"><div><h1>${t}</h1><p>${p}</p></div>${ctl}</header>`;
const PAPEIS = [["receita","Receita"],["imposto","Impostos sobre vendas"],["cmv","Custo da mercadoria / serviço"],["fixa","Despesa operacional"],["financeira","Despesa financeira"]];
/*__SETUPBASE__*/
function gerarCodigo(obj){ return "GN1:"+btoa(unescape(encodeURIComponent(JSON.stringify(obj)))); }
const ST = {onboarding:["Implantação","ate"], ativo:["Ativo","fav"], pausado:["Pausado","med"], encerrado:["Encerrado","cri"]};
const L = {db:null, me:null, clientes:null, modelos:{}, err:null, sel:null, edit:null};
let lastWrite=0;
function setStatus(m,err){ const e=document.getElementById("liveStatus"); if(e){ e.textContent=m; e.className="status"+(err?" err":""); } }
async function write(fn,ok){ try{ lastWrite=Date.now(); await fn(); setStatus(ok); }catch(e){ setStatus(e&&e.code==="not_granted"?"Só administradores alteram este console.":"Não foi possível salvar ("+(e&&e.code||"erro")+").", true); } }
const copiar = async (txt, ok) => { try{ await navigator.clipboard.writeText(txt); setStatus(ok); }catch(e){ const t=document.getElementById("copyBox"); if(t){ t.hidden=false; t.value=txt; t.select(); setStatus("Selecione e copie o texto destacado."); } } };
const todosModelos = () => [...Object.entries(MODELOS).map(([k,m])=>({id:k, nome:m.nome, base:true})), ...Object.entries(L.modelos).map(([id,m])=>({id, nome:m.nome, est:m.estrutura}))];
function estruturaDoModelo(id, canais, ficha){ const m=L.modelos[id]; if (m) return JSON.parse(JSON.stringify(m.estrutura)); return montarEstrutura(id, canais, ficha); }

(async function(){ await null; const c=window.claude; if(!c||!c.use){ L.err="nodb"; render(); return; }
  const t=setTimeout(()=>{ if(L.clientes==null){ L.err="timeout"; render(); } },10000);
  const [db,user]=await Promise.all([c.use("db"),c.use("user")]); L.db=db; if(!db){ clearTimeout(t); L.err="nodb"; render(); return; }
  if (user){ try{ L.me=await user.id(); }catch(e){} }
  db.collection("clientes").onSnapshot(s=>{ clearTimeout(t); L.err=null; L.clientes=s.docs.map(d=>({id:d.id,...d.data()})); soft(); }, e=>{ clearTimeout(t); L.err=e.code; render(); });
  db.collection("modelos").onSnapshot(s=>{ L.modelos=Object.fromEntries(s.docs.map(d=>[d.id,d.data()])); soft(); });
})();
function soft(){ const ae=document.activeElement; if (Date.now()-lastWrite>1500 && ae && /INPUT|TEXTAREA|SELECT/.test(ae.tagName) && ae.closest("#main")) return; const y=scrollY; render(); scrollTo(0,y); }
const banner = () => L.err==="nodb" ? `<p class="status err">Não foi possível conectar. Verifique o login e recarregue.</p>` : L.err==="timeout" ? `<p class="status err">A base não respondeu. Recarregue a página.</p>` : L.err ? `<p class="status err">Sem acesso ao console (${esc(L.err)}). Só administradores do link abrem esta área.</p>` : "";

/* ---------- editor de estrutura (reutilizado por cliente e modelo) ---------- */
function editorEstrutura(est, pfx){
  return `${est.grupos.map((g,gi)=>`<div class="cat"><header><h3><input class="inl" data-${pfx}gn="${gi}" value="${esc(g.nome)}" style="width:250px"></h3><div class="actions"><select class="inl" data-${pfx}gp="${gi}">${PAPEIS.map(([v,t])=>`<option value="${v}" ${v===g.papel?"selected":""}>${t}</option>`).join("")}</select><button class="btn sm dan" data-${pfx}gx="${gi}">Remover grupo</button></div></header>
    <div class="tw"><table><tbody>${est.contas.map((c,ci)=>c.g!==g.id?"":`<tr><td><input class="inl" data-${pfx}cn="${ci}" value="${esc(c.n)}" style="width:min(320px,55vw)"></td><td style="text-align:left"><input class="inl num" data-${pfx}cc="${ci}" value="${esc(c.cod??"")}" placeholder="código" style="width:76px"></td><td><button class="btn sm dan" data-${pfx}cx="${ci}">Remover</button></td></tr>`).join("")}</tbody></table></div>
    <div class="actions"><input class="inl" data-${pfx}cnova="${gi}" placeholder="Nova conta" style="width:240px"><button class="btn sm" data-${pfx}cadd="${gi}">Adicionar conta</button></div></div>`).join("")}
   <div class="actions" style="border-top:1px solid var(--line);padding-top:12px"><input class="inl" id="${pfx}gNovo" placeholder="Novo centro de custo" style="width:220px"><select class="inl" id="${pfx}gPapel">${PAPEIS.map(([v,t])=>`<option value="${v}" ${v==="fixa"?"selected":""}>${t}</option>`).join("")}</select><button class="btn sm" id="${pfx}gAdd">Adicionar centro de custo</button></div>
   <h3 style="margin:14px 0 4px;font-size:14px">Canais de venda</h3>
   <div class="tw"><table><tbody>${(est.canais||[]).map((ch,i)=>`<tr><td>${esc(ch.nome)}</td><td style="text-align:left" class="dim">receita: ${esc((est.contas.find(c=>c.id===ch.receita)||{}).n||"—")}${ch.cmv?` · CMV: ${esc((est.contas.find(c=>c.id===ch.cmv)||{}).n||"")}`:""}</td><td><button class="btn sm dan" data-${pfx}chx="${i}">Remover</button></td></tr>`).join("")||`<tr><td class="dim">Sem canais.</td></tr>`}</tbody></table></div>
   <div class="actions"><input class="inl" id="${pfx}chNovo" placeholder="Novo canal" style="width:200px"><button class="btn sm" id="${pfx}chAdd">Adicionar canal</button><label class="chk"><input type="checkbox" id="${pfx}ficha" ${est.cmvFicha&&est.cmvFicha.ativo?"checked":""}> CMV por ficha técnica (Saipos)</label></div>`;
}
function bindEditor(est, pfx, salvar){
  const m=document.getElementById("main"), q=s=>m.querySelectorAll(s), $=id=>document.getElementById(id);
  const mut=f=>{ f(est); salvar(est); };
  q(`[data-${pfx}gn]`).forEach(i=>i.onchange=()=>mut(e=>{ e.grupos[+i.getAttribute(`data-${pfx}gn`)].nome=i.value.trim()||"Sem nome"; }));
  q(`[data-${pfx}gp]`).forEach(i=>i.onchange=()=>mut(e=>{ e.grupos[+i.getAttribute(`data-${pfx}gp`)].papel=i.value; }));
  q(`[data-${pfx}gx]`).forEach(b=>b.onclick=()=>mut(e=>{ const g=e.grupos[+b.getAttribute(`data-${pfx}gx`)]; e.grupos=e.grupos.filter(x=>x!==g); e.contas=e.contas.filter(c=>c.g!==g.id); }));
  q(`[data-${pfx}cn]`).forEach(i=>i.onchange=()=>mut(e=>{ e.contas[+i.getAttribute(`data-${pfx}cn`)].n=i.value.trim()||"Sem nome"; }));
  q(`[data-${pfx}cc]`).forEach(i=>i.onchange=()=>mut(e=>{ const v=i.value.trim(); e.contas[+i.getAttribute(`data-${pfx}cc`)].cod=v===""?null:(+v||v); }));
  q(`[data-${pfx}cx]`).forEach(b=>b.onclick=()=>mut(e=>{ const c=e.contas[+b.getAttribute(`data-${pfx}cx`)]; e.contas=e.contas.filter(x=>x!==c); (e.canais||[]).forEach(ch=>{ ch.deducoes=(ch.deducoes||[]).filter(d=>d!==c.id); if(ch.cmv===c.id) ch.cmv=null; }); }));
  q(`[data-${pfx}cadd]`).forEach(b=>b.onclick=()=>{ const gi=+b.getAttribute(`data-${pfx}cadd`), inp=m.querySelector(`[data-${pfx}cnova="${gi}"]`), n=inp.value.trim(); if(!n) return; mut(e=>{ const g=e.grupos[gi]; let id=g.id+"_"+slugId(n), k=2; while(e.contas.some(c=>c.id===id)) id=g.id+"_"+slugId(n)+"_"+(k++); const last=e.contas.map((c,i)=>c.g===g.id?i:-1).filter(i=>i>=0).pop(); e.contas.splice((last??e.contas.length-1)+1,0,{id,g:g.id,n}); }); });
  if ($(pfx+"gAdd")) $(pfx+"gAdd").onclick=()=>{ const n=$(pfx+"gNovo").value.trim(); if(!n) return; mut(e=>{ let id=slugId(n).slice(0,10), k=2; while(e.grupos.some(g=>g.id===id)) id=slugId(n).slice(0,8)+(k++); e.grupos.push({id,nome:n,papel:$(pfx+"gPapel").value}); }); };
  q(`[data-${pfx}chx]`).forEach(b=>b.onclick=()=>mut(e=>{ e.canais.splice(+b.getAttribute(`data-${pfx}chx`),1); }));
  if ($(pfx+"chAdd")) $(pfx+"chAdd").onclick=()=>{ const n=$(pfx+"chNovo").value.trim(); if(!n) return; mut(e=>{ const s=slugId(n), rg=(e.grupos.find(g=>g.papel==="receita")||{}).id||"rec"; if(!e.contas.some(c=>c.id==="rec_"+s)) e.contas.unshift({id:"rec_"+s,g:rg,n:"Receita "+n}); const ch={id:s,nome:n,receita:"rec_"+s,deducoes:[]}; if(e.cmvFicha&&e.cmvFicha.ativo){ const cg=(e.grupos.find(g=>g.papel==="cmv")||{}).id; if(cg){ e.contas.push({id:"cmv_"+s,g:cg,n:"CMV por ficha técnica — "+n}); ch.cmv="cmv_"+s; } } (e.canais||(e.canais=[])).push(ch); }); };
  if ($(pfx+"ficha")) $(pfx+"ficha").onchange=()=>mut(e=>{ const on=$(pfx+"ficha").checked; const cg=(e.grupos.find(g=>g.papel==="cmv")||{}).id;
    if (on){ e.cmvFicha={ativo:true, estoque:"cmv_estoque"}; if(cg&&!e.contas.some(c=>c.id==="cmv_estoque")) e.contas.push({id:"cmv_estoque",g:cg,n:"Diferença de estoque (compras − ficha)"}); (e.canais||[]).forEach(ch=>{ if(!ch.cmv&&cg){ const id="cmv_"+ch.id; if(!e.contas.some(c=>c.id===id)) e.contas.push({id,g:cg,n:"CMV por ficha técnica — "+ch.nome}); ch.cmv=id; } }); e.conectores={...(e.conectores||{}), saipos:true}; }
    else { e.cmvFicha=null; e.conectores={...(e.conectores||{}), saipos:false}; } });
}

/* ---------- telas ---------- */
const V={};
V.clientes = () => {
  if (L.clientes==null) return head("Clientes","Carregando…")+banner();
  const cs=L.clientes.slice().sort((a,b)=>(a.status==="encerrado")-(b.status==="encerrado")||String(a.nome).localeCompare(b.nome));
  const n=k=>cs.filter(c=>c.status===k).length;
  const sel=L.clientes.find(c=>c.id===L.sel);
  return head("Clientes", "Carteira de empresas na plataforma: status, link do espaço de cada uma e próximo passo.", `<div class="ctl"><a class="btn pri" href="#novo">Novo cliente</a></div>`) + banner() +
  `<section class="grid g4">${[["Ativos",n("ativo"),"fav"],["Em implantação",n("onboarding"),"ate"],["Pausados",n("pausado"),"med"],["Total",cs.length,"med"]].map(([t,v,k])=>`<div class="panel kpi"><span class="lab">${t}</span><span class="val">${v}</span></div>`).join("")}</section>
  <div class="actions" style="justify-content:flex-end"><span id="liveStatus" class="status" role="status"></span></div><textarea id="copyBox" class="regras" style="min-height:60px" hidden></textarea>
  <section class="panel"><div class="tw"><table><thead><tr><th>Empresa</th><th style="text-align:left">Status</th><th style="text-align:left">Espaço</th><th style="text-align:left">Próximo passo</th><th></th></tr></thead><tbody>
  ${cs.map(c=>{ const [t,k]=ST[c.status]||ST.onboarding; return `<tr><td><b>${esc(c.nome)}</b><div class="dim" style="font-size:12px">${esc(c.segmento||"")}${c.responsavel?` · ${esc(c.responsavel)}`:""}</div></td>
    <td style="text-align:left"><select class="inl" data-st="${c.id}">${Object.entries(ST).map(([v,[tt]])=>`<option value="${v}" ${v===c.status?"selected":""}>${tt}</option>`).join("")}</select> <span class="pill p-${k}" aria-hidden="true">${t}</span></td>
    <td style="text-align:left">${/^https?:\/\//.test(linkDe(c))?`<a href="${esc(linkDe(c))}" target="_blank" rel="noopener">Abrir espaço ↗</a>`:`<span class="dim">espaço não criado</span>`}</td>
    <td class="wrap" style="font-size:13px">${esc(c.proximo||"")}</td>
    <td><button class="btn sm" data-ed="${c.id}">Detalhes</button></td></tr>`; }).join("")||`<tr><td class="dim">Nenhum cliente cadastrado. Use “Novo cliente”.</td></tr>`}
  </tbody></table></div></section>
  ${sel?detalheCliente(sel):""}`;
};
function detalheCliente(c){
  const est=c.estrutura||{grupos:[],contas:[],canais:[]};
  return `<section class="panel" id="det"><h2>${esc(c.nome)} <small>cadastro e estrutura</small></h2><div class="form">
    <label>Nome<input id="dNome" value="${esc(c.nome)}"></label><label>Segmento<input id="dSeg" value="${esc(c.segmento||"")}"></label>
    <label>Responsável no cliente<input id="dResp" value="${esc(c.responsavel||"")}" placeholder="papel, sem dados pessoais sensíveis"></label><label>Início<input id="dIni" type="date" value="${esc(c.inicio||"")}"></label>
    <label class="full">Link do espaço da empresa<input id="dLink" value="${esc(window.GNSS?linkDe(c):(c.link||""))}" placeholder="criado automaticamente pelo botão Criar espaço" ${c.empresa_id?"readonly":""}></label>
    <label class="full">Próximo passo<input id="dProx" value="${esc(c.proximo||"")}"></label>
    <label class="full">Notas<textarea id="dNotas">${esc(c.notas||"")}</textarea></label></div>
    <div class="actions"><button class="btn" id="dCod">Copiar código da estrutura</button><button class="btn" id="dModelo">Salvar estrutura como modelo</button><button class="btn dan" id="dDel">Excluir cadastro</button></div>
    ${espacoHTML(c)}
    <h3 style="margin:10px 0 0;font-size:15px">Centros de custo e contas <small class="dim">${est.grupos.length} centros · ${est.contas.length} contas</small></h3>
    <p class="note">Edite aqui antes de criar o espaço. Depois que o cliente estiver usando, ajuste na Administração do espaço dele (o código continua valendo como cópia de segurança).</p>
    ${editorEstrutura(est,"d")}</section>`;
}
const pedido = c => `Crie o espaço da empresa ${c.nome}${c.segmento?` (${c.segmento})`:""} na plataforma Gestão de Negócios, a partir do modelo em branco, com o título "Gestão de Negócios ${c.nome}".`;
function bindClientes(){
  const m=document.getElementById("main"), $=id=>document.getElementById(id);
  m.querySelectorAll("[data-st]").forEach(s=>s.onchange=()=>write(()=>L.db.doc("clientes/"+s.dataset.st).update({status:s.value, atualizadoEm:Date.now()}),"Status salvo."));
  m.querySelectorAll("[data-ed]").forEach(b=>b.onclick=()=>{ L.sel=L.sel===b.dataset.ed?null:b.dataset.ed; render(); const d=$("det"); if(d) d.scrollIntoView({block:"start"}); });
  const c=L.clientes&&L.clientes.find(x=>x.id===L.sel); if(!c) return;
  const up=patch=>write(()=>L.db.doc("clientes/"+c.id).update({...patch, atualizadoEm:Date.now()}),"Cliente salvo.");
  [["dNome","nome"],["dSeg","segmento"],["dResp","responsavel"],["dIni","inicio"],["dProx","proximo"],["dNotas","notas"]].forEach(([id,k])=>$(id).onchange=()=>up({[k]:$(id).value.trim()}));
  $("dLink").onchange=()=>{ const v=$("dLink").value.trim(); if(v && !/^https:\/\//.test(v)){ setStatus("Use um link https://.", true); return; } up({link:v, ...(v&&c.status==="onboarding"?{proximo:"Abrir o espaço, colar o código da estrutura no cadastro e compartilhar com a equipe"}:{})}); };
  $("dCod").onclick=()=>copiar(gerarCodigo({v:1, empresa:{nome:c.nome, segmento:c.segmento}, estrutura:c.estrutura}),"Código da estrutura copiado. Cole no cadastro do espaço da empresa.");
  $("dModelo").onclick=()=>{ const id="m"+Date.now().toString(36); write(()=>L.db.doc("modelos/"+id).set({nome:`Estrutura de ${c.nome}`, estrutura:c.estrutura, criadoEm:Date.now()}),"Modelo salvo em Modelos de estrutura."); };
  $("dDel").onclick=()=>{ if($("dDel").dataset.c!=="1"){ $("dDel").dataset.c="1"; $("dDel").textContent="Confirmar exclusão do cadastro"; return; } L.sel=null; write(()=>L.db.doc("clientes/"+c.id).delete(),"Cadastro excluído. O espaço da empresa não é afetado."); };
  bindEditor(JSON.parse(JSON.stringify(c.estrutura||{grupos:[],contas:[],canais:[]})),"d",est=>up({estrutura:est}));
  bindEspaco(c, up);
}
V.novo = () => head("Novo cliente", "Cadastre a empresa e monte a estrutura de centros de custo e contas a partir de um modelo. Depois é só criar o espaço e colar o código no cadastro dele.") + banner() +
  `<form class="panel" id="nForm" autocomplete="off"><div class="form">
    <label>Nome da empresa<input id="nNome" required maxlength="80"></label><label>Segmento<input id="nSeg" maxlength="80"></label>
    <label class="full">Modelo de estrutura<select id="nMod">${todosModelos().map(m=>`<option value="${esc(m.id)}">${esc(m.nome)}${m.base?"":" (seu modelo)"}</option>`).join("")}</select></label>
    <label class="full">Canais de venda (um por linha)<textarea id="nCan" placeholder="Balcão\niFood"></textarea></label>
    <label class="full chk"><input type="checkbox" id="nFicha"><span>CMV por ficha técnica (Saipos)</span></label>
  </div><div class="actions"><button class="btn pri" type="submit">Cadastrar e montar estrutura</button><span id="liveStatus" class="status" role="status"></span></div></form>
  <section class="panel"><h2>Depois do cadastro</h2><ol class="prio">
    <li><b>Ajuste a estrutura</b><span>Em Clientes → Detalhes: renomeie contas, informe os códigos do plano de contas do sistema financeiro e os canais.</span></li>
    <li><b>Crie o espaço</b><span>Em Clientes → Detalhes, botão “Criar espaço da empresa”: a empresa nasce com a estrutura montada e o link fica registrado.</span></li>
    <li><b>Convide a equipe</b><span>No mesmo painel: e-mail e papel de cada pessoa (Administrador, Gestor, Financeiro ou Leitor). O acesso é liberado no primeiro login.</span></li>
    <li><b>Primeiro fechamento</b><span>Em Realização, envie o CSV do Conta Azul com “todos os meses” para carregar o histórico; depois monte o orçamento em Planejamento.</span></li></ol></section>`;
function bindNovo(){
  const $=id=>document.getElementById(id);
  $("nForm").onsubmit=async e=>{ e.preventDefault(); const nome=$("nNome").value.trim(); if(!nome) return;
    const canais=$("nCan").value.split(/\n/).map(s=>s.trim()).filter(Boolean).slice(0,8);
    const est=estruturaDoModelo($("nMod").value, canais, $("nFicha").checked);
    if (L.modelos[$("nMod").value] && canais.length) canais.forEach(n=>{ const s=slugId(n); if(!(est.canais||[]).some(c=>c.id===s)){ const rg=(est.grupos.find(g=>g.papel==="receita")||{}).id||"rec"; est.contas.unshift({id:"rec_"+s,g:rg,n:"Receita "+n}); (est.canais||(est.canais=[])).push({id:s,nome:n,receita:"rec_"+s,deducoes:[]}); } });
    try{ lastWrite=Date.now(); const ref=await L.db.collection("clientes").add({nome, segmento:$("nSeg").value.trim(), status:"onboarding", estrutura:est, proximo:"Ajustar a estrutura e pedir a criação do espaço", criadoEm:Date.now(), criadoPor:L.me}); L.sel=ref.id; location.hash="#clientes"; }
    catch(err){ setStatus(err&&err.code==="not_granted"?"Só administradores cadastram clientes.":"Não foi possível cadastrar.", true); }
  };
}
V.modelos = () => { const ms=todosModelos(); const ed=L.edit&&L.modelos[L.edit];
  return head("Modelos de estrutura", "Estruturas-padrão de centros de custo e contas por segmento. Os modelos base vêm com a plataforma; os seus nascem da estrutura de um cliente e podem ser editados.") + banner() +
  `<div class="actions" style="justify-content:flex-end"><span id="liveStatus" class="status" role="status"></span></div>
  <section class="panel"><div class="tw"><table><thead><tr><th>Modelo</th><th style="text-align:left">Centros · contas</th><th></th></tr></thead><tbody>
  ${ms.map(m=>{ const e=m.base?montarEstrutura(m.id,[],!!MODELOS[m.id].ficha):m.est; return `<tr><td><b>${esc(m.nome)}</b> ${m.base?`<span class="chip">base</span>`:""}</td><td style="text-align:left">${e.grupos.length} · ${e.contas.length}</td><td>${m.base?`<button class="btn sm" data-dup="${esc(m.id)}">Duplicar para editar</button>`:`<button class="btn sm" data-med="${esc(m.id)}">Editar</button> <button class="btn sm dan" data-mdel="${esc(m.id)}">Excluir</button>`}</td></tr>`; }).join("")}
  </tbody></table></div></section>
  ${ed?`<section class="panel" id="medit"><h2><input class="inl" id="mNome" value="${esc(ed.nome)}" style="width:300px"></h2>${editorEstrutura(ed.estrutura,"m")}</section>`:""}`; };
function bindModelos(){
  const m=document.getElementById("main");
  m.querySelectorAll("[data-dup]").forEach(b=>b.onclick=()=>{ const id="m"+Date.now().toString(36); L.edit=id; write(()=>L.db.doc("modelos/"+id).set({nome:MODELOS[b.dataset.dup].nome+" (cópia)", estrutura:montarEstrutura(b.dataset.dup,[],!!MODELOS[b.dataset.dup].ficha), criadoEm:Date.now()}),"Modelo duplicado."); });
  m.querySelectorAll("[data-med]").forEach(b=>b.onclick=()=>{ L.edit=L.edit===b.dataset.med?null:b.dataset.med; render(); });
  m.querySelectorAll("[data-mdel]").forEach(b=>b.onclick=()=>{ if(b.dataset.c!=="1"){ b.dataset.c="1"; b.textContent="Confirmar"; return; } if(L.edit===b.dataset.mdel) L.edit=null; write(()=>L.db.doc("modelos/"+b.dataset.mdel).delete(),"Modelo excluído."); });
  const ed=L.edit&&L.modelos[L.edit]; if(!ed) return; const id=L.edit;
  document.getElementById("mNome").onchange=e=>write(()=>L.db.doc("modelos/"+id).set({...ed, nome:e.target.value.trim()||ed.nome}),"Modelo salvo.");
  bindEditor(JSON.parse(JSON.stringify(ed.estrutura)),"m",est=>write(()=>L.db.doc("modelos/"+id).set({...ed, estrutura:est}),"Modelo salvo."));
}
/* ---------- espaço da empresa e acessos (Supabase) ---------- */
const ESP={};
const linkDe = c => c.link || (c.slug ? location.origin+location.pathname.replace(/admin(\.html)?$/,"")+"?empresa="+c.slug : "");
function espacoHTML(c){
  if (!window.GNS) return "";
  if (!c.empresa_id) return `<div class="panel" style="background:var(--sunk)"><h3 style="margin:0;font-size:15px">Espaço da empresa</h3><p class="note">Cria a empresa na plataforma com a estrutura abaixo, regras padrão da IA e o link de acesso.</p><div class="actions"><button class="btn pri" id="dCriar">Criar espaço da empresa</button></div></div>`;
  const e=ESP[c.empresa_id];
  return `<div class="panel" style="background:var(--sunk)"><h3 style="margin:0;font-size:15px">Espaço e acessos</h3>
    <p class="note">Link: <a href="${esc(linkDe(c))}" target="_blank" rel="noopener">${esc(linkDe(c))}</a></p>
    ${!e?`<p class="note">Carregando acessos…</p>`:`<div class="tw"><table><tbody>${e.membros.map(m=>`<tr class="${m.ativo?"":"off"}"><td>${esc(m.nome||m.email)}<div class="dim" style="font-size:12px">${esc(m.email||"")}</div></td><td style="text-align:left">${esc(GNS.PAPEIS[m.papel]||m.papel)}${m.ativo?"":" · bloqueado"}</td></tr>`).join("")}${e.convites.map(v=>`<tr><td>${esc(v.email)} <span class="chip">convite pendente</span></td><td style="text-align:left">${esc(GNS.PAPEIS[v.papel])}</td></tr>`).join("")||""}</tbody></table></div>`}
    <form class="actions" id="dConv" autocomplete="off"><input class="inl" type="email" id="dConvMail" required placeholder="e-mail" style="width:220px"><select class="inl" id="dConvPapel">${Object.entries(GNS.PAPEIS).map(([k,t])=>`<option value="${k}" ${k==="admin_empresa"?"selected":""}>${t}</option>`).join("")}</select><button class="btn" type="submit">Convidar</button></form></div>`;
}
const slugEmp = s => String(s).normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,36) || "empresa";
async function carregarEspaco(c){ const [{data:ms},{data:cs}]=await Promise.all([GNS.sb.rpc("membros_da_empresa",{emp:c.empresa_id}), GNS.sb.from("convites").select("*").eq("empresa_id",c.empresa_id)]); ESP[c.empresa_id]={membros:ms||[],convites:cs||[]}; soft(); }
function bindEspaco(c, up){
  if (!window.GNS) return; const $=id=>document.getElementById(id);
  if ($("dCriar")) $("dCriar").onclick=async()=>{ const b=$("dCriar"); b.disabled=true; setStatus("Criando o espaço…");
    try{
      let slug=slugEmp(c.nome), k=2; while((await GNS.sb.from("empresas").select("id").eq("slug",slug).maybeSingle()).data) slug=slugEmp(c.nome)+"-"+(k++);
      const {data:emp,error}=await GNS.sb.from("empresas").insert({slug,nome:c.nome}).select().single(); if(error) throw error;
      const est=c.estrutura||montarEstrutura("servicos",[],false);
      const docs=[["empresa",{nome:c.nome,segmento:c.segmento||"",anoInicial:new Date().getFullYear(),criadoEm:Date.now()}],["estrutura",est],["regras",{texto:REGRAS_PADRAO}],["mapCA",{map:{}}],["fichas",{custos:{}}]];
      const {error:e2}=await GNS.sb.from("docs").insert(docs.map(([id,data])=>({empresa_id:emp.id,col:"config",id,data}))); if(e2) throw e2;
      const link=location.origin+location.pathname.replace(/admin(\.html)?$/,"")+"?empresa="+slug;
      await up({empresa_id:emp.id, slug, link, proximo:"Convidar a equipe e carregar o histórico"});
      setStatus("Espaço criado. Convide a equipe abaixo.");
    }catch(err){ setStatus("Não foi possível criar ("+(err.message||err)+").", true); b.disabled=false; }
  };
  if (c.empresa_id && !ESP[c.empresa_id]) carregarEspaco(c);
  if ($("dConv")) $("dConv").onsubmit=async e=>{ e.preventDefault(); const email=$("dConvMail").value.trim().toLowerCase(); if(!email) return;
    const {error}=await GNS.sb.from("convites").upsert({empresa_id:c.empresa_id,email,papel:$("dConvPapel").value},{onConflict:"empresa_id,email"});
    setStatus(error?"Não foi possível convidar ("+error.message+").":`Convite registrado para ${email}. Envie o link do espaço para a pessoa entrar.`, !!error); delete ESP[c.empresa_id]; carregarEspaco(c); };
}
V.metodo = () => head("Método e rotina", "O que a plataforma aplica em cada cliente: a mesma rotina simples de gestão, do arquivo do mês à decisão.") +
  `<section class="panel"><ol class="prio">
    <li><b>Estrutura</b><span>Centros de custo com papel no DRE (receita, imposto, CMV, despesa operacional, financeira), contas com o código do sistema financeiro e canais de venda.</span></li>
    <li><b>Orçamento anual</b><span>Projeção pelo histórico (média da janela, sazonal, % da receita), calibrada conta a conta e aprovada pelo administrador.</span></li>
    <li><b>Fechamento mensal (até o 5º dia útil)</b><span>Arquivos do mês em Realização: faturamento dos canais, Conta Azul, Saipos e comprovantes. A IA classifica, a equipe confere e grava.</span></li>
    <li><b>Orçado × realizado e farol</b><span>Desvios por centro de custo e conta, no mês e no acumulado; crítico vira ação.</span></li>
    <li><b>Relatório estratégico</b><span>Veredito, placar de saúde, ponto de equilíbrio, prioridades e análise do conselheiro. Base da reunião mensal de gestão.</span></li>
    <li><b>Governança</b><span>Pendências e plano de ação com dono, prazo e ganho estimado, revistos a cada reunião.</span></li></ol></section>
  <section class="panel"><h2>Indicadores do placar</h2><div class="tw"><table><tbody>
    <tr><td>Margem de contribuição</td><td class="wrap">(receita − impostos − CMV) ÷ receita. Meta definida por empresa.</td></tr>
    <tr><td>Ponto de equilíbrio</td><td class="wrap">(despesas fixas + financeiras) ÷ margem de contribuição.</td></tr>
    <tr><td>Margem de segurança</td><td class="wrap">(receita − ponto de equilíbrio) ÷ receita. Abaixo de 10% é zona de risco.</td></tr>
    <tr><td>Peso financeiro</td><td class="wrap">Juros e parcelas ÷ receita. Acima de 8% pede renegociação.</td></tr>
    <tr><td>Dependência de canal</td><td class="wrap">Participação do maior canal. Acima de 60% é risco de concentração.</td></tr>
  </tbody></table></div></section>`;
const ROUTES=["clientes","novo","modelos","metodo"];
function render(){
  const r=ROUTES.includes(location.hash.slice(1))?location.hash.slice(1):"clientes";
  document.querySelectorAll(".nav a").forEach(a=>{ if(a.getAttribute("href")==="#"+r) a.setAttribute("aria-current","page"); else a.removeAttribute("aria-current"); });
  document.getElementById("main").innerHTML=`<div class="view" style="display:flex;flex-direction:column;gap:18px">${V[r]()}</div>`;
  if(L.db){ if(r==="clientes") bindClientes(); if(r==="novo") bindNovo(); if(r==="modelos") bindModelos(); }
}
addEventListener("hashchange",()=>{ render(); scrollTo(0,0); });
render();
</script>
