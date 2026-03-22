-- ============================================================
-- MIGRATION: Supabase Auth → Clerk
-- Execute no SQL Editor: supabase.com/dashboard → SQL Editor
-- ATENÇÃO: Faça backup antes de rodar em banco com dados!
-- ============================================================

-- --------------------------------------------------------
-- 1. Remover trigger de criação de perfil via auth.users
--    (perfis agora são criados via upsert no auth.js)
-- --------------------------------------------------------

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS handle_new_user;

-- --------------------------------------------------------
-- 2. Desativar RLS temporariamente para alterar policies
-- --------------------------------------------------------

ALTER TABLE profiles       DISABLE ROW LEVEL SECURITY;
ALTER TABLE projects       DISABLE ROW LEVEL SECURITY;
ALTER TABLE tasks          DISABLE ROW LEVEL SECURITY;
ALTER TABLE clients        DISABLE ROW LEVEL SECURITY;
ALTER TABLE starred_projects DISABLE ROW LEVEL SECURITY;
ALTER TABLE documents      DISABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log   DISABLE ROW LEVEL SECURITY;

-- --------------------------------------------------------
-- 3. Remover todas as policies existentes
--    Motivo: usam auth.uid() que faz cast para uuid;
--    IDs do Clerk (user_xxxxx) não são UUID válidos e causariam erro de cast.
-- --------------------------------------------------------

DROP POLICY IF EXISTS "profiles: leitura pública autenticada" ON profiles;
DROP POLICY IF EXISTS "profiles: editar próprio"              ON profiles;
DROP POLICY IF EXISTS "projects: acesso total autenticado"    ON projects;
DROP POLICY IF EXISTS "tasks: acesso total autenticado"       ON tasks;
DROP POLICY IF EXISTS "clients: acesso total autenticado"     ON clients;
DROP POLICY IF EXISTS "documents: acesso total autenticado"   ON documents;
DROP POLICY IF EXISTS "starred: acesso ao próprio"            ON starred_projects;
DROP POLICY IF EXISTS "activity: leitura autenticada"         ON activity_log;
DROP POLICY IF EXISTS "activity: inserir próprio"             ON activity_log;

-- --------------------------------------------------------
-- 4. Remover FK constraints para permitir mudança de tipo
-- --------------------------------------------------------

ALTER TABLE clients          DROP CONSTRAINT IF EXISTS clients_created_by_fkey;
ALTER TABLE projects         DROP CONSTRAINT IF EXISTS projects_created_by_fkey;
ALTER TABLE starred_projects DROP CONSTRAINT IF EXISTS starred_projects_user_id_fkey;
ALTER TABLE tasks             DROP CONSTRAINT IF EXISTS tasks_assigned_to_fkey;
ALTER TABLE tasks             DROP CONSTRAINT IF EXISTS tasks_created_by_fkey;
ALTER TABLE documents        DROP CONSTRAINT IF EXISTS documents_created_by_fkey;
ALTER TABLE activity_log     DROP CONSTRAINT IF EXISTS activity_log_user_id_fkey;
ALTER TABLE profiles         DROP CONSTRAINT IF EXISTS profiles_pkey;

-- --------------------------------------------------------
-- 5. Alterar tipos de colunas: uuid → text
--    IDs do Clerk têm formato text (ex: user_2abc123xyz)
-- --------------------------------------------------------

ALTER TABLE profiles         ALTER COLUMN id          TYPE text;
ALTER TABLE clients          ALTER COLUMN created_by  TYPE text;
ALTER TABLE projects         ALTER COLUMN created_by  TYPE text;
ALTER TABLE starred_projects ALTER COLUMN user_id     TYPE text;
ALTER TABLE tasks            ALTER COLUMN assigned_to TYPE text;
ALTER TABLE tasks            ALTER COLUMN created_by  TYPE text;
ALTER TABLE documents        ALTER COLUMN created_by  TYPE text;
ALTER TABLE activity_log     ALTER COLUMN user_id     TYPE text;

-- --------------------------------------------------------
-- 6. Recriar PK e FKs com os novos tipos
-- --------------------------------------------------------

ALTER TABLE profiles ADD PRIMARY KEY (id);

ALTER TABLE clients
  ADD CONSTRAINT clients_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE projects
  ADD CONSTRAINT projects_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE starred_projects
  ADD CONSTRAINT starred_projects_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE tasks
  ADD CONSTRAINT tasks_assigned_to_fkey
  FOREIGN KEY (assigned_to) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE tasks
  ADD CONSTRAINT tasks_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE documents
  ADD CONSTRAINT documents_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;

ALTER TABLE activity_log
  ADD CONSTRAINT activity_log_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE SET NULL;

-- --------------------------------------------------------
-- 7. Recriar RLS policies usando (auth.jwt()->>'sub')
--
--    auth.uid() faz cast do claim 'sub' para uuid — incompatível
--    com IDs do Clerk. (auth.jwt()->>'sub') retorna text diretamente.
-- --------------------------------------------------------

ALTER TABLE profiles         ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects         ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks            ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients          ENABLE ROW LEVEL SECURITY;
ALTER TABLE starred_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents        ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log     ENABLE ROW LEVEL SECURITY;

-- Profiles: todos autenticados podem ler; cada um edita apenas o próprio
CREATE POLICY "profiles: leitura autenticada"
  ON profiles FOR SELECT
  USING ((auth.jwt()->>'sub') IS NOT NULL);

CREATE POLICY "profiles: editar próprio"
  ON profiles FOR UPDATE
  USING ((auth.jwt()->>'sub') = id);

-- Workspace compartilhado: todos autenticados têm acesso total
CREATE POLICY "projects: acesso total autenticado"
  ON projects FOR ALL
  USING ((auth.jwt()->>'sub') IS NOT NULL);

CREATE POLICY "tasks: acesso total autenticado"
  ON tasks FOR ALL
  USING ((auth.jwt()->>'sub') IS NOT NULL);

CREATE POLICY "clients: acesso total autenticado"
  ON clients FOR ALL
  USING ((auth.jwt()->>'sub') IS NOT NULL);

CREATE POLICY "documents: acesso total autenticado"
  ON documents FOR ALL
  USING ((auth.jwt()->>'sub') IS NOT NULL);

-- Favoritos: cada usuário gerencia apenas os próprios
CREATE POLICY "starred: acesso ao próprio"
  ON starred_projects FOR ALL
  USING ((auth.jwt()->>'sub') = user_id);

-- Atividades: todos leem; cada usuário só insere com seu ID
CREATE POLICY "activity: leitura autenticada"
  ON activity_log FOR SELECT
  USING ((auth.jwt()->>'sub') IS NOT NULL);

CREATE POLICY "activity: inserir próprio"
  ON activity_log FOR INSERT
  WITH CHECK ((auth.jwt()->>'sub') = user_id);
