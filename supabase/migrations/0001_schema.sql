-- Gestão de Negócios — esquema base (Supabase / Postgres)
-- Multiempresa: toda linha de dado carrega empresa_id; o acesso é garantido por RLS.

create extension if not exists pgcrypto;

-- ---------- Empresas, perfis, administradores e membros ----------
create table if not exists public.empresas (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]{2,40}$'),
  nome text not null,
  plataforma boolean not null default false,   -- true só para o espaço do console
  criado_em timestamptz not null default now()
);

create table if not exists public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text,
  email text
);

create table if not exists public.plataforma_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.membros (
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  papel text not null check (papel in ('admin_empresa','gestor','financeiro','leitor')),
  modulos text[],                                  -- null = módulos padrão do papel
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  primary key (empresa_id, user_id)
);

create table if not exists public.convites (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  email text not null,
  papel text not null check (papel in ('admin_empresa','gestor','financeiro','leitor')),
  modulos text[],
  criado_em timestamptz not null default now(),
  unique (empresa_id, email)
);

-- ---------- Documentos (mesma forma da v1: coleção / id / dados) ----------
create table if not exists public.docs (
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  col text not null,          -- ex.: 'config', 'lancamentos', 'planos/2027/contas'
  id text not null,
  data jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid default auth.uid(),
  primary key (empresa_id, col, id)
);
create index if not exists docs_empresa_col on public.docs (empresa_id, col);

create table if not exists public.auditoria (
  id bigserial primary key,
  empresa_id uuid not null,
  col text not null,
  doc_id text not null,
  acao text not null,
  user_id uuid,
  em timestamptz not null default now()
);
create index if not exists auditoria_empresa on public.auditoria (empresa_id, em desc);

create table if not exists public.ia_uso (
  empresa_id uuid not null references public.empresas(id) on delete cascade,
  mes text not null,              -- 'AAAA-MM'
  chamadas int not null default 0,
  primary key (empresa_id, mes)
);

-- ---------- Funções de permissão ----------
create or replace function public.eh_admin_plataforma() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from plataforma_admins where user_id = auth.uid());
$$;

create or replace function public.papel_em(emp uuid) returns text
language sql stable security definer set search_path = public as $$
  select papel from membros where empresa_id = emp and user_id = auth.uid() and ativo;
$$;

create or replace function public.pode_ler(emp uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select eh_admin_plataforma() or papel_em(emp) is not null;
$$;

-- Quem grava em cada coleção (o primeiro segmento decide: 'planos/2027/contas' -> 'planos')
create or replace function public.pode_escrever(emp uuid, colecao text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare p text; c text := split_part(colecao, '/', 1);
begin
  if eh_admin_plataforma() then return true; end if;
  p := papel_em(emp);
  if p is null or p = 'leitor' then return false; end if;
  if p = 'admin_empresa' then return true; end if;
  if c in ('config','historico','snapshot') then return false; end if;
  if c in ('lancamentos','importacoes','saipos','mapeamentos') then return p = 'financeiro'; end if;
  if c = 'planos' then return p = 'gestor'; end if;
  if c in ('pendencias','acoes','relatorios') then return p in ('gestor','financeiro'); end if;
  return false;
end $$;

-- ---------- RLS ----------
alter table public.empresas enable row level security;
alter table public.perfis enable row level security;
alter table public.plataforma_admins enable row level security;
alter table public.membros enable row level security;
alter table public.convites enable row level security;
alter table public.docs enable row level security;
alter table public.auditoria enable row level security;
alter table public.ia_uso enable row level security;

drop policy if exists empresas_ler on public.empresas;
create policy empresas_ler on public.empresas for select using (pode_ler(id));
drop policy if exists empresas_admin on public.empresas;
create policy empresas_admin on public.empresas for all using (eh_admin_plataforma()) with check (eh_admin_plataforma());

drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select using (
  id = auth.uid() or eh_admin_plataforma()
  or exists (select 1 from membros a join membros b on a.empresa_id = b.empresa_id where a.user_id = auth.uid() and b.user_id = perfis.id));
drop policy if exists perfis_proprio on public.perfis;
create policy perfis_proprio on public.perfis for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists admins_ler on public.plataforma_admins;
create policy admins_ler on public.plataforma_admins for select using (user_id = auth.uid() or eh_admin_plataforma());

drop policy if exists membros_ler on public.membros;
create policy membros_ler on public.membros for select using (pode_ler(empresa_id));
drop policy if exists membros_gerir on public.membros;
create policy membros_gerir on public.membros for all
  using (eh_admin_plataforma() or papel_em(empresa_id) = 'admin_empresa')
  with check (eh_admin_plataforma() or papel_em(empresa_id) = 'admin_empresa');

drop policy if exists convites_gerir on public.convites;
create policy convites_gerir on public.convites for all
  using (eh_admin_plataforma() or papel_em(empresa_id) = 'admin_empresa')
  with check (eh_admin_plataforma() or papel_em(empresa_id) = 'admin_empresa');

drop policy if exists docs_ler on public.docs;
create policy docs_ler on public.docs for select using (pode_ler(empresa_id));
drop policy if exists docs_inserir on public.docs;
create policy docs_inserir on public.docs for insert with check (pode_escrever(empresa_id, col));
drop policy if exists docs_alterar on public.docs;
create policy docs_alterar on public.docs for update using (pode_escrever(empresa_id, col)) with check (pode_escrever(empresa_id, col));
drop policy if exists docs_apagar on public.docs;
create policy docs_apagar on public.docs for delete using (pode_escrever(empresa_id, col));

drop policy if exists auditoria_ler on public.auditoria;
create policy auditoria_ler on public.auditoria for select using (eh_admin_plataforma() or papel_em(empresa_id) = 'admin_empresa');
drop policy if exists ia_uso_ler on public.ia_uso;
create policy ia_uso_ler on public.ia_uso for select using (pode_ler(empresa_id));

-- ---------- Gatilhos ----------
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfis (id, nome, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email,'@',1)), new.email)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.novo_usuario();

create or replace function public.audita_docs() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into auditoria (empresa_id, col, doc_id, acao, user_id)
  values (coalesce(new.empresa_id, old.empresa_id), coalesce(new.col, old.col), coalesce(new.id, old.id), lower(tg_op), auth.uid());
  return coalesce(new, old);
end $$;
drop trigger if exists docs_auditoria on public.docs;
create trigger docs_auditoria after insert or update or delete on public.docs for each row execute function public.audita_docs();

-- Ao entrar, o usuário aceita os convites feitos para o seu e-mail.
create or replace function public.aceitar_convites() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; e text;
begin
  select lower(email) into e from auth.users where id = auth.uid();
  if e is null then return 0; end if;
  insert into perfis (id, email) values (auth.uid(), e) on conflict (id) do nothing;
  insert into membros (empresa_id, user_id, papel, modulos)
    select empresa_id, auth.uid(), papel, modulos from convites where lower(email) = e
    on conflict (empresa_id, user_id) do update set papel = excluded.papel, modulos = excluded.modulos, ativo = true;
  get diagnostics n = row_count;
  delete from convites where lower(email) = e;
  return n;
end $$;

-- Lista de membros de uma empresa com nome e e-mail (para telas de acesso e escolha de responsável).
create or replace function public.membros_da_empresa(emp uuid)
returns table (user_id uuid, nome text, email text, papel text, modulos text[], ativo boolean)
language sql stable security definer set search_path = public as $$
  select m.user_id, p.nome, p.email, m.papel, m.modulos, m.ativo
  from membros m left join perfis p on p.id = m.user_id
  where m.empresa_id = emp and pode_ler(emp);
$$;

-- Tempo real (assinaturas das telas)
do $$ begin
  begin alter publication supabase_realtime add table public.docs; exception when others then null; end;
end $$;

-- Espaço do console do administrador
insert into public.empresas (slug, nome, plataforma) values ('plataforma', 'Administração da plataforma', true)
on conflict (slug) do nothing;
