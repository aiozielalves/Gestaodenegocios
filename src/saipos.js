/* Conversor Saipos "Itens vendidos" -> quantidade por produto (porta de saipos.py, validado em out/nov 2026) */
const SAIPOS = (() => {
  const norm = s => String(s).normalize("NFKD").replace(/[̀-ͯ]/g,"").toLowerCase().trim().replace(/^diversos\s*-\s*/,"").replace(/\s+/g," ").replace(/^[\s-]+|[\s-]+$/g,"");
  const FLAV = [[/calabresa (bbq|barbecue)/,"Calabresa BBQ"],[/calabresa especial/,"Pizza calabresa especial"],[/calabresa/,"Pizza calabresa"],[/frango (c\/ ?|com )?catupiry|frango catupiry/,"Pizza frango catupiry"],[/frango supreme/,"Frango supreme"],[/frango caipira/,"Frango caipira"],[/^frango$/,"Pizza frango"],[/quatro queijos|4 queijos/,"Pizza 4 queijos"],[/pepperoni|peperoni/,"Pizza peperonni"],[/carne de sol/,"Pizza carne de sol especial"],[/camarao (c\/ |com )?cream cheese/,"Pizza camarão cream cheese"],[/camarao cheese/,"Pizza camarão cream cheese"],[/^camarao$/,"Pizza camarão"],[/raduno imperial|raduno imperal/,"Pizza raduno imperal"],[/bacon,? (e |& )?milho,? (e )?catupiry/,"Bacon milho e Catupiry"],[/bacon (e|&) milho|bacon milho/,"Pizza bacon e milho"],[/portuguesa/,"Pizza portuguesa"],[/marguerita/,"Pizza marguerita"],[/mussarela/,"Pizza mussarela"],[/lombo canadense/,"Pizza lombo canadense"]];
  const DRINK = [[/(coca.*zero|zero.*coca).*2 ?l/,"COCA ZERO 2L"],[/(coca.*zero|zero.*coca).*1 ?l/,"COCA ZERO 1L"],[/coca.*zero/,"COCA ZERO 1L"],[/coca.*2 ?l/,"COCA 2L"],[/coca/,"COCA 1L"],[/kuat/,"KUAT 1L"],[/(guarana|antarctica|antartica).*zero.*2 ?l/,"GUARANÁ ZERO 2L"],[/(guarana|antarctica|antartica).*zero/,"GUARANÁ ZERO 1L"],[/(guarana|antarctica|antartica).*2 ?l/,"GUARANÁ 2L"],[/(guarana|antarctica|antartica)/,"GUARANÁ 1L"],[/fanta/,"FANTA 1L"],[/agua/,"ÁGUA SEM GÁS 500ML"],[/sprite/,"SPRITE 1L"],[/refri.*zero.*2 ?l|refrigerante.*zero.*2 ?l/,"COCA ZERO 2L"]];
  const BORDA = [[/cream cheese/,"Borda de Cream Cheese Catupiry"],[/chocolate/,"Borda de Chocolate"],[/catupiry/,"Borda de Catupiry Original"]];
  const BREAD = [[/calabresa/,"Calabresa"],[/4 queijos|quatro queijos/,"4 Queijos"],[/churros/,"Churros"],[/chocolate/,"Chocolate"]];
  const IGNORE = /^(hoje a borda|sem borda|kit kids|borda de requeijao|borda requeijao|borda de doce|borda doce|requeijao|maionese|molho|catchup|chipotle|doce de leite|napolitana|\.)/;
  const first = (rules,s) => { for (const [rx,k] of rules) if (rx.test(s)) return k; return null; };
  const sweet = n => { for (const [rx,k] of [[/romeu/,"Romeu"],[/brigadeiro/,"Brigadeiro"],[/\bmm\b|m&m|mm original|chocolate com mm/,"MMs"],[/pacoca/,"Paçoca"]]) if (rx.test(n)) return k + (/(^|\W)p(\W|$)|pequen/.test(n) ? " P" : ""); return null; };
  function classifyChild(n){
    if (n==="catupiry"||n==="catupiry original") return ["borda","Borda de Catupiry Original"];
    if (n==="cream cheese"||n==="cream cheese catupiry") return ["borda","Borda de Cream Cheese Catupiry"];
    if (n==="chocolate") return ["borda","Borda de Chocolate"];
    const sw=sweet(n); if (sw && !n.startsWith("borda")) return ["flav",sw];
    if (IGNORE.test(n)) return ["ignore",n];
    if (n.startsWith("borda")){ const k=first(BORDA,n); return k?["borda",k]:["ignore",n]; }
    let k=first(DRINK,n); if (k && !first(FLAV,n)) return ["drink",k];
    k=first(FLAV,n); if (k) return ["flav",k];
    return ["unk",n];
  }
  function parse(rows){
    const blocks=[]; let cur=null, started=false;
    for (const r of rows){
      if (!started){ if (r && String(r[0]||"").trim().startsWith("Itens e Op")) started=true; continue; }
      if (!r || r[0]==null || String(r[0]).trim()==="") continue;
      const name=String(r[0]).trim(), qty=parseFloat(String(r[1]??0).replace(",","."))||0;
      if (name.startsWith("-")){ if (cur) cur.children.push([name.replace(/^[-\s]+/,"").trim(),qty]); }
      else { cur={name,qty,children:[]}; blocks.push(cur); }
    }
    return blocks;
  }
  function convert(blocks){
    const out={}, unk={}; const add=(o,k,v)=>{o[k]=(o[k]||0)+v;};
    for (const b of blocks){
      const pn=norm(b.name), qty=b.qty, ch=b.children;
      const m=pn.match(/oferta - (\d) pizzas de (\w+)/);
      if (m){ add(out,"Pizza calabresa",qty*+m[1]); for (const [cn,cq] of ch){ const [k,key]=classifyChild(norm(cn)); if(k==="drink"||k==="borda") add(out,key,cq);} continue; }
      if (/pizza de calabresa \+ \$?9/.test(pn)){ add(out,"Pizza calabresa",qty); add(out,"Paçoca P",qty); for (const [cn,cq] of ch){ const [k,key]=classifyChild(norm(cn)); if(k==="drink"||k==="borda") add(out,key,cq);} continue; }
      const swk=sweet(pn);
      if (swk && !/combo|meio a meio|oferta|pizza de calabresa/.test(pn)){ add(out,swk,qty); for (const [cn,cq] of ch){ const [k,key]=classifyChild(norm(cn)); if(k==="drink"||k==="borda") add(out,key,cq);} continue; }
      const isCombo=/combo|2 pizzas \+/.test(pn) && !/meio a meio/.test(pn);
      const isHalf=/meio a meio|2 sabores|dois sabores/.test(pn);
      const [k0,key0]=classifyChild(pn);
      const halves=ch.filter(([cn])=>norm(cn).startsWith("1/2"));
      if (isHalf || halves.length){
        const frac=halves.some(([,cq])=>Math.abs(cq-Math.round(cq))>1e-9); const f=frac?1:0.5;
        for (const [cn,cq] of ch){ const n=norm(cn);
          if (n.startsWith("1/2")){ const [k,key]=classifyChild(n.slice(3).trim()); if(k==="flav") add(out,key,cq*f); else add(unk,cn,cq); }
          else { const [k,key]=classifyChild(n); if(k==="drink"||k==="borda") add(out,key,cq); } }
        continue;
      }
      if (isCombo){ for (const [cn,cq] of ch){ const [k,key]=classifyChild(norm(cn)); if(k==="drink"||k==="borda"||k==="flav") add(out,key,cq); else if(k==="unk") add(unk,cn,cq);} continue; }
      if (k0==="flav" && /^(pizza (grande )?(de )?)?(calabresa|mussarela|marguerita|portuguesa|frango|pepperoni|quatro queijos|raduno imperial|calabresa bbq|calabresa especial|carne de sol|camarao cheese|bacon|frango com catupiry|frango catupiry|frango supreme)/.test(pn) && !/pizza grande \(|pizza inteira|um sabor|8 fatias - 35cm\)$/.test(pn)){
        add(out,key0,qty); for (const [cn,cq] of ch){ const [k,key]=classifyChild(norm(cn)); if(k==="drink"||k==="borda") add(out,key,cq);} continue; }
      if (k0==="drink" && !ch.length){ add(out,key0,qty); continue; }
      if (/bread/.test(pn)){ const k=first(BREAD,pn); if (k){ add(out,k,qty); continue; } if (ch.length) continue; }
      if (pn.startsWith("pizza doce")){ const small=pn.includes("pequena"); for (const [cn,cq] of ch){ const [k,key]=classifyChild(norm(cn)); if(k==="flav"){ const base=key.endsWith(" P")?key.slice(0,-2):key; add(out,base+(small?" P":""),cq);} } continue; }
      if (ch.length){ let handled=false; for (const [cn,cq] of ch){ const [k,key]=classifyChild(norm(cn)); if(k==="flav"||k==="drink"||k==="borda"){ add(out,key,cq); handled=true;} else if(k==="unk") add(unk,cn,cq);} if (handled) continue; }
      add(unk,"PARENT:"+b.name,qty);
    }
    return {out,unk};
  }
  const isSaipos = rows => rows.some(r => r && String(r[0]||"").trim().startsWith("Itens e Op"));
  return {parse, convert, isSaipos};
})();
if (typeof module!=="undefined") module.exports=SAIPOS;
