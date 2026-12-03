# Gestão de Negócios

Plataforma de gestão para pequenos negócios: dar visibilidade e condições de dirigir o negócio da forma mais simples possível.
Fluxo integrado: estrutura de centros de custo e contas → orçamento → fechamento mensal pelos arquivos que a empresa já recebe (Conta Azul, iFood, Anota Aí, Saipos, comprovantes lidos por IA) → orçado × realizado e farol → relatório estratégico com prioridades → plano de ação e governança.

## Como está organizado
| Pasta | Conteúdo |
|---|---|
| `web/` | Site publicado (Cloudflare Pages). `index.html` = app da empresa; `admin.html` = console do administrador; `config.js` = URL e chave pública do Supabase; `js/supa-shim.js` = login, empresa ativa, base de dados e IA |
| `src/` | Código-fonte das telas e do motor de cálculo (DRE, orçamento, realização, relatório, conversor Saipos) |
| `supabase/migrations/` | Banco: tabelas, isolamento por empresa (RLS), papéis, auditoria |
| `supabase/functions/ia/` | Função no servidor que chama a API da Anthropic (a chave fica no Supabase) |
| `tools/` | `build.mjs` (gera `web/*.html` a partir de `src/`), `gerar-seed.mjs` (migra uma empresa do backup), `fake-supabase.js` (testes locais) |

## Acesso e papéis
Cada empresa é isolada no banco. Papéis por empresa: **Administrador** (tudo, inclusive estrutura e usuários), **Gestor** (orçamento, ações, relatório), **Financeiro** (realização, pendências), **Leitor** (consulta). Módulos podem ser ajustados por pessoa. Administradores da plataforma (consultoria) veem todas as empresas e o console.

## Desenvolvimento
```bash
node tools/build.mjs        # depois de editar src/, regenera web/index.html e web/admin.html
```
Publicação: ver [SETUP.md](SETUP.md). Dados de clientes nunca entram no repositório (`seed-local/` e `*.seed.sql` são ignorados).
