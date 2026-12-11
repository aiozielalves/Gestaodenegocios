-- Pesquisa de preços dos concorrentes (Cardápio & preços → Pesquisa de concorrência).
-- Balanço (bens, empréstimos e outros saldos) e pesquisa de concorrência.
-- Gestores e financeiro passam a gravar nas coleções 'concorrencia' e 'balanco'; leitores só leem.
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
  if c in ('pendencias','acoes','relatorios','concorrencia','balanco') then return p in ('gestor','financeiro'); end if;
  return false;
end $$;
