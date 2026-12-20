/* ================= Estrutura da empresa (vem da base de cada empresa) e motor de cálculo ================= */
const PAPEIS = [["receita","Receita"],["imposto","Impostos sobre vendas"],["cmv","Custo da mercadoria / serviço"],["fixa","Despesa operacional"],["financeira","Despesa financeira"]];
const PAPEL_DRE = {receita:"RECEITA BRUTA", imposto:"(-) Impostos", cmv:"(-) Custo da Mercadoria Vendida (CMV)", financeira:"(-) Despesas Financeiras"};
const CORES = ["var(--c1)","var(--c2)","var(--c3)","var(--c4)","var(--c5)"];
let CFG = null;                 // {empresa, estrutura, regras, mapCA, fichas}
let B = {contas:[], ca:{}, cost:{}};
let GRUPOS = [], GN = {}, G2DRE = {}, CONTA = {}, DERIVED = new Set(), LANC_CONTAS = [], ROW2CONTA = {}, CANAIS = [], ANO_HIST = new Date().getFullYear(), FICHA = null;
let COMPRAS = {id:"compras", g:"", n:"Compras de mercadoria (insumos, bebidas, embalagens)"};
let CATS = [];
function applyConfig(){
  const E = CFG.estrutura || {grupos:[],contas:[]};
  GRUPOS = E.grupos.map(g=>[g.id, g.nome]); GN = Object.fromEntries(GRUPOS);
  G2DRE = Object.fromEntries(E.grupos.map(g=>[g.id, PAPEL_DRE[g.papel] || g.dre || g.nome]));
  B = {contas: E.contas.filter(c=>!c.inativa), ca: (CFG.mapCA && CFG.mapCA.map) || {}, cost: (CFG.fichas && CFG.fichas.custos) || {}};
  CONTA = Object.fromEntries(B.contas.map(c=>[c.id,c]));
  CANAIS = (E.canais||[]).filter(c=>CONTA[c.receita]).map((c,i)=>({...c, cor: CORES[i%CORES.length]}));
  FICHA = E.cmvFicha && E.cmvFicha.ativo ? E.cmvFicha : null;
  DERIVED = new Set(FICHA ? [...CANAIS.map(c=>c.cmv).filter(Boolean), FICHA.estoque].filter(Boolean) : []);
  const cmvG = E.grupos.find(g=>g.papel==="cmv");
  COMPRAS = {id:"compras", g: cmvG ? cmvG.id : "", n:"Compras de mercadoria (insumos, bebidas, embalagens)"};
  LANC_CONTAS = [...B.contas.filter(c=>!DERIVED.has(c.id)), ...(FICHA ? [COMPRAS] : [])];
  ROW2CONTA = Object.fromEntries(B.contas.filter(c=>c.row).map(c=>[c.row, FICHA && c.id===FICHA.estoque ? "compras" : c.id]));
  ANO_HIST = +(CFG.empresa && CFG.empresa.anoInicial) || new Date().getFullYear();
  const fixas = E.grupos.filter(g=>g.papel==="fixa").map(g=>G2DRE[g.id]);
  CATS = [...fixas, PAPEL_DRE.cmv, PAPEL_DRE.financeira, PAPEL_DRE.receita, PAPEL_DRE.imposto];
  Object.keys(_realCache).forEach(k=>delete _realCache[k]); Object.keys(_planCache).forEach(k=>delete _planCache[k]);
}
const contaNome = id => id==="compras" ? COMPRAS.n : (CONTA[id] ? CONTA[id].n : "");
const pad2 = n => String(n).padStart(2,"0");
const ymKey = (ano,m) => ano+"-"+pad2(m);
const r2 = v => Math.round((+v||0)*100)/100;
const zeros = () => Array(12).fill(0);
const METODOS = [["media","Média da janela"],["sazonal","Mesmo mês do ano anterior"],["ultimo","Último mês realizado"],["pct","% da receita"],["fixo","Valor fixo mensal"],["zero","Zerado"]];
const grupoPapel = g => ((CFG.estrutura.grupos.find(x=>x.id===g))||{}).papel;
const recOperacionais = () => { const ids = CANAIS.map(c=>c.receita); return ids.length ? ids : B.contas.filter(c=>grupoPapel(c.g)==="receita" && !c.naoOperacional).map(c=>c.id); };
const PCT_REF = id => { const c=CONTA[id]; if (c && c.ref && c.ref.length) return c.ref; const ch=CANAIS.find(k=>k.cmv===id||(k.deducoes||[]).includes(id)); return ch ? [ch.receita] : recOperacionais(); };
const defMetodo = id => { const c=CONTA[id]; if (c && c.met) return c.met; const p=grupoPapel(c && c.g); if (p==="receita") return "media"; if (p==="imposto") return "pct"; if (CANAIS.some(k=>k.cmv===id||(k.deducoes||[]).includes(id))) return "pct"; return "media"; };

/* Realizado: histórico importado da planilha (por ano) sobreposto, conta a conta e mês a mês, pelos lançamentos */
const _realCache = {};
function realYear(ano){
  const key = ano+"|"+(LIVE.lancVer||0)+"|"+(LIVE.cfgVer||0);
  if (_realCache[key]) return _realCache[key];
  const H = (LIVE.hist[ano] && LIVE.hist[ano].real) || {};
  const R={}, imp={};
  for (const c of B.contas){ R[c.id] = H[c.id] ? H[c.id].slice() : zeros(); imp[c.id]=Array(12).fill(false); }
  const acc={};
  for (const l of (LIVE.lanc||[])){ if (+l.ano!==ano) continue; const i=(+l.mes)-1; if(i<0||i>11) continue; (acc[l.conta] ||= Array(12).fill(null)); acc[l.conta][i]=(acc[l.conta][i]||0)+(+l.valor||0); }
  for (const [id,arr] of Object.entries(acc)){ if (!R[id]) continue; arr.forEach((v,i)=>{ if(v!=null){ R[id][i]=r2(v); imp[id][i]=true; } }); }
  if (FICHA){
    const chs = CANAIS.filter(c=>c.cmv && R[c.cmv]);
    for (let i=0;i<12;i++){
      const s = LIVE.saipos && LIVE.saipos[ymKey(ano,i+1)], comp = acc.compras ? acc.compras[i] : null;
      if (s && chs.length){ const T=+s.teorico||0, tot=chs.reduce((t,c)=>t+R[c.receita][i],0);
        chs.forEach(c=>{ R[c.cmv][i]=r2(tot?T*R[c.receita][i]/tot:T/chs.length); imp[c.cmv][i]=true; }); }
      if (comp!=null && FICHA.estoque && R[FICHA.estoque]){ R[FICHA.estoque][i]=r2(comp-chs.reduce((t,c)=>t+R[c.cmv][i],0)); imp[FICHA.estoque][i]=true; }
    }
  }
  const ops = recOperacionais();
  const closed = zeros().map((_,i)=>ops.reduce((t,id)=>t+(R[id]?R[id][i]:0),0)>0);
  const parcial = zeros().map((_,i)=>!closed[i] && B.contas.some(c=>R[c.id]&&R[c.id][i]));
  return (_realCache[key] = {R, imp, closed, parcial, compras: acc.compras||Array(12).fill(null)});
}

/* Orçado: orçamento importado da planilha (se houver) ou projeção pelo histórico; depois método por conta, ajuste % e valores manuais */
function planCfg(ano){ return (LIVE.planos && LIVE.planos[ano]) || {}; }
function contaCfg(ano,id){ return (LIVE.planContas[ano] && LIVE.planContas[ano][id]) || {}; }
function baseWindow(ano, n){
  const pts=[];
  for (let y=ano-1; y>=ANO_HIST-1 && pts.length<n; y--){ const {R,closed}=realYear(y); for (let i=11;i>=0 && pts.length<n;i--) if (closed[i]) pts.push({y,i,R}); }
  return pts.reverse();
}
const _planCache = {};
function planYear(ano){
  const key = ano+"|"+(LIVE.planVer||0)+"|"+(LIVE.lancVer||0)+"|"+(LIVE.cfgVer||0);
  if (_planCache[key]) return _planCache[key];
  const P=planCfg(ano), n=+P.janela||6, W=baseWindow(ano,n);
  const orcBase = LIVE.hist[ano] && LIVE.hist[ano].orc;
  const g = Object.fromEntries(CANAIS.map(c=>[c.receita, (+((P.cresc||{})[c.id] ?? (c.id==="ifood"?P.cresc_ifood:c.id==="anota"?P.cresc_anota:0))||0)/100]));
  const gGeral = (+P.cresc_geral||0)/100;
  const out={}, meta={};
  const avg = id => W.length ? W.reduce((s,p)=>s+p.R[id][p.i],0)/W.length : 0;
  const last = id => W.length ? W[W.length-1].R[id][W[W.length-1].i] : 0;
  const prevYear = realYear(ano-1);
  const methodOf = id => contaCfg(ano,id).metodo || (orcBase ? "planilha" : defMetodo(id));
  const lastIdx = W.length ? (W[W.length-1].y-(ano-1))*12 + W[W.length-1].i : 11;
  const steps = i => (i+12) - lastIdx;
  const order = [...B.contas.filter(c=>grupoPapel(c.g)==="receita"), ...B.contas.filter(c=>grupoPapel(c.g)!=="receita")];
  for (const c of order){
    const id=c.id, cfg=contaCfg(ano,id), met=methodOf(id); let v;
    const gr = grupoPapel(c.g)==="receita" ? (g[id] ?? gGeral) : 0;
    if (met==="planilha") v = (orcBase && orcBase[id]) ? orcBase[id].slice() : zeros();
    else if (met==="media"){ const a=avg(id); v = zeros().map((_,i)=>a*Math.pow(1+gr,steps(i))); }
    else if (met==="sazonal"){ const a=avg(id); v = zeros().map((_,i)=>{ const s=prevYear.closed[i]?prevYear.R[id][i]:null; return (s==null?a:s)*Math.pow(1+gr,12); }); }
    else if (met==="ultimo"){ const a=last(id); v = zeros().map(()=>a); }
    else if (met==="pct"){
      const refs=PCT_REF(id).filter(r=>CONTA[r]); const num=W.reduce((s,p)=>s+p.R[id][p.i],0), den=W.reduce((s,p)=>s+refs.reduce((t,r)=>t+p.R[r][p.i],0),0);
      const pct = cfg.pct!=null && cfg.pct!=="" ? (+cfg.pct)/100 : (den?num/den:0); meta[id]={pct};
      v = zeros().map((_,i)=>pct*refs.reduce((t,r)=>t+(out[r]?out[r][i]:0),0));
    }
    else if (met==="fixo") v = zeros().map(()=>+cfg.fixo||0);
    else v = zeros();
    const aj=(+cfg.ajuste||0)/100; if (aj) v=v.map(x=>x*(1+aj));
    const ov=cfg.ov||{}; v=v.map((x,i)=>ov[i]!=null&&ov[i]!=="" ? +ov[i] : x);
    out[id]=v.map(r2); meta[id]=Object.assign(meta[id]||{}, {met, man:Object.keys(ov).length, aj:cfg.ajuste||0});
  }
  return (_planCache[key] = {P:out, meta, W, orcBase:!!orcBase});
}
const grpSum = (M_,g) => zeros().map((_,i)=>B.contas.filter(c=>c.g===g).reduce((s,c)=>s+(M_[c.id]?M_[c.id][i]:0),0));
const papelSum = (M_,p) => { const gs=CFG.estrutura.grupos.filter(g=>g.papel===p).map(g=>g.id); return zeros().map((_,i)=>B.contas.filter(c=>gs.includes(c.g)).reduce((s,c)=>s+(M_[c.id]?M_[c.id][i]:0),0)); };

/* DRE gerencial a partir das contas, pelo papel de cada centro de custo */
function dreFrom(M_){
  const add=(...a)=>zeros().map((_,i)=>a.reduce((s,x)=>s+x[i],0)), neg=a=>a.map(x=>-x), div=(a,b)=>a.map((x,i)=>b[i]?x/b[i]:0);
  const rb=papelSum(M_,"receita"), imp=papelSum(M_,"imposto"), rl=add(rb,neg(imp)), cmv=papelSum(M_,"cmv"), lb=add(rl,neg(cmv));
  const fixG=CFG.estrutura.grupos.filter(g=>g.papel==="fixa"); const fx=fixG.map(g=>grpSum(M_,g.id)); const df=fx.length?add(...fx):zeros(); const lo=add(lb,neg(df)); const fin=papelSum(M_,"financeira"); const ll=add(lo,neg(fin));
  const L=(l,v,rev,extra={})=>({l,v:v.map(r2),rev,...extra});
  return [L("RECEITA BRUTA",rb,true),L("(-) Impostos",imp,false),L("RECEITA LÍQUIDA",rl,true),L("(-) Custo da Mercadoria Vendida (CMV)",cmv,false),L("LUCRO BRUTO",lb,true),{l:"Margem de Contribuição %",v:div(lb,rb),rev:true},L("(-) DESPESAS FIXAS",df,false),
    ...fixG.map((g,i)=>L(G2DRE[g.id],fx[i],false,{g:g.id})),
    L("(=) LUCRO OPERACIONAL",lo,true),{l:"Margem Operacional %",v:div(lo,rb),rev:true},L("(-) Despesas Financeiras",fin,false),L("(=) LUCRO ANTES DO IMPOSTO DE RENDA",ll,true),L("(=) LUCRO LÍQUIDO",ll,true)];
}
function canalFrom(M_){
  const L=(l,v,rev)=>({l,v:v.map(r2),rev}), z=zeros();
  return CANAIS.map(ch=>{
    const r=M_[ch.receita]||z, ded=(ch.deducoes||[]).filter(id=>M_[id]), cmv=ch.cmv&&M_[ch.cmv]?M_[ch.cmv]:z;
    const rl=r.map((x,i)=>x-ded.reduce((t,id)=>t+M_[id][i],0)), lb=rl.map((x,i)=>x-cmv[i]);
    return {ch, linhas:[L("RECEITA BRUTA",r,true),...ded.map(id=>L("(-) "+contaNome(id),M_[id],false)),L("RECEITA LIQUIDA",rl,true),L("(-) Custo da Mercadoria Vendida (CMV)",cmv,false),L("LUCRO BRUTO",lb,true),{l:"Margem de Contribuição %",v:lb.map((x,i)=>r[i]?x/r[i]:0),rev:true}]};
  });
}
