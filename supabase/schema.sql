-- ============================================================
-- SCHEMA SUPABASE — Gerenciador de Projetos
-- Execute este arquivo no SQL Editor do Supabase:
-- https://supabase.com/dashboard → SQL Editor → New query
-- ============================================================

-- --------------------------------------------------------
-- TABELAS
-- --------------------------------------------------------

-- Perfis de usuário (extende auth.users automaticamente via trigger)
create table if not exists profiles (
  id uuid references auth.users on delete cascade primary key,
  name text not null default 'Usuário',
  avatar_url text,
  created_at timestamptz default now()
);

-- Clientes da agência
create table if not exists clients (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  email text,
  phone text,
  website text,
  notes text,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz default now()
);

-- Projetos
create table if not exists projects (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  emoji text,
  status text default 'em-andamento'
    check (status in ('em-andamento', 'pausado', 'concluido', 'arquivado')),
  locked boolean default false,
  deadline date,
  tags jsonb default '[]'::jsonb,
  assignees jsonb default '[]'::jsonb,
  client_id uuid references clients(id) on delete set null,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Projetos favoritados por usuário (many-to-many)
create table if not exists starred_projects (
  user_id uuid references profiles(id) on delete cascade,
  project_id uuid references projects(id) on delete cascade,
  primary key (user_id, project_id)
);

-- Tarefas vinculadas a projetos
create table if not exists tasks (
  id uuid default gen_random_uuid() primary key,
  project_id uuid references projects(id) on delete cascade,
  title text not null,
  done boolean default false,
  assigned_to uuid references profiles(id) on delete set null,
  due_date date,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Documentos / links vinculados a projetos
create table if not exists documents (
  id uuid default gen_random_uuid() primary key,
  project_id uuid references projects(id) on delete cascade,
  title text not null,
  url text not null,
  type text default 'link'
    check (type in ('link', 'pdf', 'figma', 'drive', 'notion', 'outro')),
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz default now()
);

-- Log de atividades
create table if not exists activity_log (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references profiles(id) on delete set null,
  action text not null,
    -- Valores: 'project_created' | 'project_updated' | 'project_deleted'
    --          'task_added' | 'task_done' | 'task_undone' | 'task_deleted'
    --          'client_created' | 'document_added'
  entity_type text not null, -- 'project' | 'task' | 'client' | 'document'
  entity_id uuid,
  entity_title text,
  project_id uuid references projects(id) on delete cascade,
  created_at timestamptz default now()
);

-- --------------------------------------------------------
-- ÍNDICES
-- --------------------------------------------------------

create index if not exists idx_tasks_project_id on tasks(project_id);
create index if not exists idx_tasks_assigned_to on tasks(assigned_to);
create index if not exists idx_tasks_done on tasks(done);
create index if not exists idx_projects_status on projects(status);
create index if not exists idx_projects_deadline on projects(deadline);
create index if not exists idx_activity_log_created_at on activity_log(created_at desc);
create index if not exists idx_activity_log_user_id on activity_log(user_id);
create index if not exists idx_documents_project_id on documents(project_id);

-- --------------------------------------------------------
-- TRIGGER: atualizar updated_at automaticamente
-- --------------------------------------------------------

create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger projects_updated_at
  before update on projects
  for each row execute procedure update_updated_at();

create trigger tasks_updated_at
  before update on tasks
  for each row execute procedure update_updated_at();

-- --------------------------------------------------------
-- TRIGGER: criar perfil ao registrar novo usuário
-- --------------------------------------------------------

create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id, name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- --------------------------------------------------------
-- ROW LEVEL SECURITY (RLS)
-- --------------------------------------------------------

alter table profiles enable row level security;
alter table projects enable row level security;
alter table tasks enable row level security;
alter table clients enable row level security;
alter table starred_projects enable row level security;
alter table documents enable row level security;
alter table activity_log enable row level security;

-- Profiles: cada usuário vê e edita apenas o próprio perfil;
--           todos os autenticados podem ler perfis de outros (para mostrar avatares)
create policy "profiles: leitura pública autenticada"
  on profiles for select using (auth.uid() is not null);

create policy "profiles: editar próprio"
  on profiles for update using (auth.uid() = id);

-- Projetos: workspace compartilhado — todos autenticados têm acesso total
create policy "projects: acesso total autenticado"
  on projects for all using (auth.uid() is not null);

-- Tarefas: workspace compartilhado
create policy "tasks: acesso total autenticado"
  on tasks for all using (auth.uid() is not null);

-- Clientes: workspace compartilhado
create policy "clients: acesso total autenticado"
  on clients for all using (auth.uid() is not null);

-- Documentos: workspace compartilhado
create policy "documents: acesso total autenticado"
  on documents for all using (auth.uid() is not null);

-- Favoritos: cada usuário gerencia apenas os próprios
create policy "starred: acesso ao próprio"
  on starred_projects for all using (auth.uid() = user_id);

-- Atividades: todos leem; cada usuário só insere com seu ID
create policy "activity: leitura autenticada"
  on activity_log for select using (auth.uid() is not null);

create policy "activity: inserir próprio"
  on activity_log for insert with check (auth.uid() = user_id);
