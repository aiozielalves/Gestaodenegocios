# Colocar a Gestão de Negócios no ar (gratuito)

Tempo estimado: 1 a 2 horas, uma vez só. Tudo pelo navegador; nenhum programa precisa ser instalado.
Resultado: `https://<seu-projeto>.pages.dev` com login (Google e link por e-mail), empresas isoladas e IA no servidor.

> Contas usadas: **Supabase** (banco, login, funções — plano gratuito), **Cloudflare** (hospedagem — gratuita), **Google Cloud** (só para o botão "Entrar com Google" — gratuito) e **Anthropic** (IA — paga por uso; dá para definir um teto de gasto).

---

## 1. Supabase: projeto e banco
1. Crie uma conta em supabase.com → **New project**. Nome: `gestao-negocios`. Região: **South America (São Paulo)**. Guarde a senha do banco.
2. Menu **SQL Editor** → New query → cole todo o conteúdo de `supabase/migrations/0001_schema.sql` → **Run**.
3. Menu **Project Settings → API**: copie **Project URL** e a chave **anon public**. Cole em `web/config.js` (substituindo `COLE_AQUI...`) e faça commit. A chave anon é pública por natureza; quem protege os dados são as regras do banco.

## 2. Supabase: login
1. **Authentication → URL Configuration**: em *Site URL* coloque o endereço do Cloudflare (passo 5, ex.: `https://gestaodenegocios.pages.dev`) e em *Redirect URLs* adicione o mesmo endereço com `/**` no fim.
2. **Authentication → Providers → Email**: deixe habilitado (é o "link por e-mail").
3. **Google** (opcional, mas recomendado):
   - Em console.cloud.google.com → APIs e serviços → Credenciais → Criar credencial → **ID do cliente OAuth** → Aplicativo da Web.
   - Em *URIs de redirecionamento autorizados* coloque `https://<seu-projeto>.supabase.co/auth/v1/callback`.
   - Copie o *Client ID* e o *Client Secret* para **Supabase → Authentication → Providers → Google** e ative.
   - Depois de ativar, coloque `google: true` em `web/config.js` para o botão "Entrar com Google" aparecer (sem isso ele fica oculto).
4. **Senha própria**: o login aceita e-mail e senha. No primeiro acesso a pessoa entra pelo link do e-mail e o site pede para criar a senha; depois disso não depende mais de e-mail. "Alterar senha" fica no rodapé do menu.
5. **E-mail próprio (SMTP)**, recomendado antes de convidar equipes: o envio embutido do Supabase permite só ~2 e-mails/hora.
   - **Authentication → Emails → SMTP Settings**: ative, remetente e usuário = a conta de envio, host `smtp.gmail.com`, porta `465`, senha = *senha de app* do Google (myaccount.google.com/apppasswords, exige verificação em 2 etapas; cole sem espaços). O limite sobe para 30/hora.
   - Gmail recém-criado pode recusar o login por alguns dias (erro `535 BadCredentials` em Logs → Auth); nesse caso desligue o SMTP e tente de novo depois, ou use um serviço como Resend com domínio próprio.
   - **Authentication → Emails → Templates**: cole os modelos em português de `supabase/templates/` (magic_link, confirmation, invite, recovery). Desligar o SMTP volta os modelos ao padrão.

## 3. Supabase: função de IA
1. Na Anthropic (console.anthropic.com), crie uma chave de API e defina um limite de gasto mensal.
2. **Supabase → Edge Functions → Secrets**: adicione `ANTHROPIC_API_KEY` com a chave (você mesmo cola no painel; ela nunca vai para o navegador nem para o GitHub).
   Opcionais: `CLAUDE_MODEL` (padrão `claude-opus-5-5`) e `IA_LIMITE_MENSAL` (padrão 500 leituras por empresa por mês).
3. **Edge Functions → Deploy a new function → Via editor**: nome **`ia`**, cole o conteúdo de `supabase/functions/ia/index.ts` → Deploy.

## 4. Seu acesso de administrador
1. Abra o site (passo 5) e entre com seu e-mail ou Google uma vez.
2. No **SQL Editor** rode (com o seu e-mail):
   ```sql
   insert into public.plataforma_admins (user_id)
   select id from auth.users where email = 'SEU_EMAIL_AQUI';
   ```
3. Recarregue o site: aparece o **Console** (`/admin.html`).

## 5. Cloudflare Pages: publicar o site
1. Crie conta em dash.cloudflare.com → **Workers & Pages → Create → Pages → Connect to Git**.
2. Escolha o repositório `aiozielalves/Gestaodenegocios`.
3. Build: *Framework preset* **None**, *Build command* em branco, *Build output directory* **`web`** → Save and Deploy.
4. O endereço fica `https://<nome>.pages.dev`. Cada push no GitHub publica sozinho.
   (Domínio próprio depois: Pages → Custom domains.)

## 6. Migrar a Raduno (piloto de dezembro/2026)
1. No **SQL Editor**, rode o arquivo `migracao_raduno.seed.sql` (está no Google Drive, pasta *Plataforma Gestão de Negócios* — não fica no GitHub porque contém dados do cliente).
2. Abra o Console → Clientes → Raduno → convide a equipe (Administrador, Gestor, Financeiro ou Leitor).
3. Congele a versão no claude.ai (não lançar mais lá) e faça o fechamento de dezembro no site novo.

## 7. Novo cliente (rotina)
Console → **Novo cliente** → ajuste a estrutura → **Criar espaço da empresa** → **Convidar** o dono como Administrador → envie o link `https://<site>/?empresa=<slug>`.

## 8. Sincronizar a planilha oficial com o site (realizado)
A planilha do cliente continua sendo a fonte e funciona sozinha; o site espelha o **realizado** dela.
1. No Mac do consultor: `python3 tools/sync-planilha.py --gerar-chave` (cria a chave em `~/.config/gestaodenegocios/sync.env` e copia para a área de transferência, sem mostrar).
2. **Supabase → Edge Functions → Secrets**: adicione `SYNC_TOKEN` e cole a chave.
3. **Edge Functions → Deploy a new function → Via editor**: nome **`sync-planilha`**, cole `supabase/functions/sync-planilha/index.ts` → Deploy.
4. Teste sem gravar: `python3 tools/sync-planilha.py --empresa raduno --planilha "<.../Gestão Resultado - Raduno_v5.xlsx>" --ano 2026 --simular`; depois rode sem `--simular`.
5. Cada conta da estrutura usa o campo `row` (linha da aba de realizado) ou `linhaSync` (expressão de linhas, ex.: `"119-171"`). Contas sem linha não são alteradas.
6. Lançamentos importados pela tela Realização substituem o valor da planilha daquele mês/conta; o script avisa quando divergem.

---

### Custos e limites a conhecer
- Supabase gratuito: 500 MB de banco, 50 mil usuários/mês; **o projeto pausa após 7 dias sem uso** (reativa no painel). Com clientes em produção, plano Pro.
- Cloudflare Pages: gratuito, uso comercial permitido.
- Anthropic: por uso. O limite por empresa (`IA_LIMITE_MENSAL`) e o teto de gasto na Anthropic evitam surpresa.

### Problemas comuns
- *"Configuração pendente"* na tela: `web/config.js` ainda tem `COLE_AQUI`.
- *Link do e-mail volta para a tela de login*: confira o passo 2.1 (Site URL / Redirect URLs).
- *"Sem acesso"*: a pessoa entrou com um e-mail diferente do convite.
- *"Error sending magic link email"*: o SMTP está ligado mas recusou o envio; veja Logs → Auth.
- *"muitas tentativas"*: limite de e-mails por hora; aguarde ou configure o SMTP (passo 2.5).
- *IA responde "config"*: secret `ANTHROPIC_API_KEY` ausente ou inválido.
