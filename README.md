# Gerenciador de Projetos

Frontend estático de gerenciamento de projetos para agências, construído com HTML, CSS e JavaScript puro, com Supabase como backend.

## Funcionalidades

- Autenticação (login/cadastro) via Supabase Auth
- Listagem, criação e acompanhamento de projetos
- Tarefas por projeto com progresso em tempo real
- Clientes, documentos e equipes
- Favoritos por usuário
- Log de atividades
- Filtros avançados e busca
- Layout responsivo com sidebar mobile

## Stack

- **Frontend:** HTML, CSS, Vanilla JavaScript
- **Backend:** [Supabase](https://supabase.com) (PostgreSQL + Auth + RLS)
- **Deploy:** [Vercel](https://vercel.com)
- **Ícones:** [Phosphor Icons](https://phosphoricons.com)

## Estrutura

```
/
├── public/              # Arquivos servidos pelo Vercel
│   ├── index.html
│   ├── login.html
│   ├── style.css
│   ├── script.js        # App principal + roteador
│   ├── config.js        # Credenciais do Supabase
│   ├── auth.js          # Módulo de autenticação
│   ├── db.js            # Camada de dados (queries)
│   └── views/           # Views carregadas dinamicamente
├── supabase/
│   └── schema.sql       # Schema completo do banco
├── vercel.json
├── package.json
└── .gitignore
```

## Como rodar localmente

```bash
npm run dev
# Abre http://localhost:3000
```

## Configuração do Supabase

1. Crie um projeto em [supabase.com](https://supabase.com)
2. Execute `supabase/schema.sql` no SQL Editor do projeto
3. Copie o **Project URL** e a **anon public key** em Settings → API
4. Cole os valores em `public/config.js`

## Deploy

```bash
npm run deploy
```

O Vercel serve a pasta `public/` como raiz.
