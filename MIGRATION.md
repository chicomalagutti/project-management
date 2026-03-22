# Guia de Migração: Supabase Auth → Clerk

Este documento descreve os passos necessários nos dashboards do Clerk e do Supabase para concluir a migração de autenticação.

---

## Pré-requisitos

- Conta no [Clerk](https://clerk.com) (gratuita)
- Acesso ao [Supabase Dashboard](https://supabase.com/dashboard) do projeto

---

## Passo 1 — Criar aplicação no Clerk

1. Acesse [dashboard.clerk.com](https://dashboard.clerk.com)
2. Clique em **Create application**
3. Escolha o nome (ex: "Agência Design")
4. Em **Sign-in options**, habilite **Email address** + **Password**
5. Clique em **Create application**
6. Na tela seguinte, copie a **Publishable Key** (formato `pk_test_...`)
7. Cole o valor em `public/config.js`:
   ```js
   const CLERK_PUBLISHABLE_KEY = 'pk_test_SUA_CHAVE_AQUI';
   ```

---

## Passo 2 — Criar JWT Template no Clerk

O Supabase precisa de um JWT emitido pelo Clerk com claims específicos para que o RLS funcione.

1. No Clerk Dashboard, vá em **Configure → JWT Templates**
2. Clique em **New template**
3. Dê o nome **`supabase`** (exato — é o nome usado em `getToken({ template: 'supabase' })`)
4. No editor de payload, substitua o conteúdo por:
   ```json
   {
     "sub": "{{user.id}}",
     "role": "authenticated",
     "email": "{{user.primary_email_address}}"
   }
   ```
5. Clique em **Save**
6. Copie o **JWKS Endpoint** exibido na tela (formato `https://[seu-dominio].clerk.accounts.dev/.well-known/jwks.json`)

---

## Passo 3 — Configurar JWT no Supabase

1. Acesse o [Supabase Dashboard](https://supabase.com/dashboard) do seu projeto
2. Vá em **Settings → API**
3. Role até a seção **JWT Settings**
4. Em **JWT Secret**, selecione a opção **Use a custom JWT secret / JWKS endpoint**
5. Cole o JWKS Endpoint do Clerk copiado no Passo 2
6. Clique em **Save**

> O Supabase passará a verificar os JWTs emitidos pelo Clerk usando este endpoint.

---

## Passo 4 — Executar a migration SQL

1. No Supabase Dashboard, vá em **SQL Editor → New query**
2. Cole o conteúdo completo do arquivo `supabase/migration_clerk.sql`
3. Clique em **Run**

A migration fará:
- Remove o trigger `on_auth_user_created` (perfis agora são criados pelo app)
- Altera colunas de `uuid` para `text` (IDs do Clerk são texto, ex: `user_abc123`)
- Recria todas as RLS policies substituindo `auth.uid()` por `(auth.jwt()->>'sub')`

> **Se o banco tiver dados existentes**: certifique-se de fazer backup antes de rodar.
> O RLS fica desativado temporariamente durante a execução do script.

---

## Passo 5 — Verificar

1. Rode o projeto localmente: `npm run dev`
2. Acesse `http://localhost:3000/login.html`
3. O componente de login do Clerk deve aparecer dentro do card
4. Crie uma conta → deve redirecionar para `index.html`
5. Verifique o topbar (nome do usuário carregado)
6. Crie um projeto e recarregue — deve persistir (RLS funcionando)
7. Acesse `index.html` sem login (aba anônima) → deve redirecionar para `login.html`

---

## Resumo dos arquivos alterados

| Arquivo | O que mudou |
|---|---|
| `public/config.js` | + `CLERK_PUBLISHABLE_KEY`; supabase client com custom fetch que injeta JWT |
| `public/auth.js` | Reescrito: Supabase Auth → Clerk (mesma interface pública) |
| `public/index.html` | + script tag do Clerk CDN |
| `public/login.html` | Formulários substituídos pelo componente `Clerk.mountSignIn()` |
| `supabase/migration_clerk.sql` | Migration completa do schema |

**Não alterados:** `db.js`, `script.js`, `views/*.js`
