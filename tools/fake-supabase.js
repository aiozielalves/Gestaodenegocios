/* Supabase falso em memória, só para testes locais da interface (tools/teste.html). */
(function () {
  const T = window.__FAKE_DB = window.__FAKE_DB || { empresas: [], membros: [], plataforma_admins: [], convites: [], docs: [], perfis: [], ia_uso: [] };
  const USER = window.__FAKE_USER || { id: "u-admin", email: "admin@teste.com", user_metadata: { full_name: "Admin Teste" } };
  const uid = () => Math.random().toString(36).slice(2, 10);
  function builder(table) {
    const st = { table, op: "select", f: [], payload: null, single: false, maybe: false, ret: false };
    const b = {
      select() { if (st.op !== "select") st.ret = true; return b; }, eq(k, v) { st.f.push([k, v]); return b; }, order() { return b; },
      maybeSingle() { st.maybe = true; return b; }, single() { st.single = true; return b; },
      insert(p) { st.op = "insert"; st.payload = p; return b; }, upsert(p, o) { st.op = "upsert"; st.payload = p; st.conf = (o && o.onConflict || "").split(","); return b; },
      update(p) { st.op = "update"; st.payload = p; return b; }, delete() { st.op = "delete"; return b; },
      then(ok, ko) { return Promise.resolve(exec()).then(ok, ko); }
    };
    function match(r) { return st.f.every(([k, v]) => r[k] === v); }
    function exec() {
      const rows = T[table] || (T[table] = []);
      if (window.__FAKE_DENY && window.__FAKE_DENY(st)) return { data: null, error: { message: "new row violates row-level security policy" } };
      if (st.op === "select") { const r = rows.filter(match).map(x => JSON.parse(JSON.stringify(x))); if (st.maybe || st.single) return { data: r[0] || null, error: null }; return { data: r, error: null }; }
      if (st.op === "insert") { const arr = [].concat(st.payload).map(p => ({ id: p.id || uid(), ...p })); arr.forEach(p => rows.push(JSON.parse(JSON.stringify(p)))); return { data: st.single ? arr[0] : arr, error: null }; }
      if (st.op === "upsert") { [].concat(st.payload).forEach(p => { const i = rows.findIndex(r => st.conf.length && st.conf.every(k => r[k] === p[k])); if (i >= 0) rows[i] = { ...rows[i], ...JSON.parse(JSON.stringify(p)) }; else rows.push({ id: p.id || uid(), ...JSON.parse(JSON.stringify(p)) }); }); return { data: null, error: null }; }
      if (st.op === "update") { rows.filter(match).forEach(r => Object.assign(r, st.payload)); return { data: null, error: null }; }
      if (st.op === "delete") { for (let i = rows.length - 1; i >= 0; i--) if (match(rows[i])) rows.splice(i, 1); return { data: null, error: null }; }
    }
    return b;
  }
  const client = {
    auth: {
      getSession: async () => ({ data: { session: window.__FAKE_SEM_LOGIN ? null : { user: USER } } }),
      onAuthStateChange() { return { data: { subscription: { unsubscribe() {} } } }; },
      signInWithOtp: async () => ({ error: null }), signInWithOAuth: async () => ({ error: null }), signOut: async () => ({ error: null })
    },
    from: builder,
    rpc: async (name, args) => {
      if (name === "aceitar_convites") return { data: 0 };
      if (name === "membros_da_empresa") return { data: T.membros.filter(m => m.empresa_id === args.emp).map(m => { const p = T.perfis.find(x => x.id === m.user_id) || {}; return { user_id: m.user_id, nome: p.nome, email: p.email, papel: m.papel, modulos: m.modulos || null, ativo: m.ativo !== false }; }) };
      return { data: null };
    },
    channel() { return { on() { return this; }, subscribe() { return this; } }; },
    functions: { invoke: async (n, { body }) => ({ data: { text: /JSON/.test(body.prompt) ? '{"documento":"Comprovante de despesa","resumo":"teste","lancamentos":[{"data":"10/12/2026","descricao":"Energia","valor":3100,"conta":"con_energia_eletrica","forma":"boleto","confianca":"alta"}],"alertas":[]}' : "Diagnóstico de teste.\n\nCausas.\n\n1) decisão 2) decisão 3) decisão\n\nAcompanhar.", stop_reason: "end_turn" }, error: null }) }
  };
  window.supabase = { createClient: () => client };
})();
