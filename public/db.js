// ============================================================
// CAMADA DE DADOS — Todas as queries ao Supabase
// Depende de: config.js (supabase client global)
// ============================================================

const DB = (() => {

  // ============================================================
  // PROJETOS
  // ============================================================

  // Busca todos os projetos com contagem de tarefas
  async function getProjects() {
    const { data, error } = await supabase
      .from('projects')
      .select(`
        *,
        tasks(id, done),
        clients(id, name)
      `)
      .order('created_at', { ascending: false });
    if (error) { console.error('getProjects:', error); return []; }

    // Injeta contagens de tarefas no objeto do projeto
    return data.map(p => ({
      ...p,
      tasksTotal: p.tasks?.length ?? 0,
      tasksCompleted: p.tasks?.filter(t => t.done).length ?? 0,
      tasks: p.tasks ?? []
    }));
  }

  // Busca um projeto pelo ID com tarefas e documentos completos
  async function getProjectById(id) {
    const { data, error } = await supabase
      .from('projects')
      .select(`
        *,
        tasks(*, profiles!tasks_assigned_to_fkey(id, name, avatar_url)),
        documents(*),
        clients(id, name)
      `)
      .eq('id', id)
      .single();
    if (error) { console.error('getProjectById:', error); return null; }
    return {
      ...data,
      tasksTotal: data.tasks?.length ?? 0,
      tasksCompleted: data.tasks?.filter(t => t.done).length ?? 0
    };
  }

  async function createProject(projectData) {
    const session = await Auth.getSession();
    const { data, error } = await supabase
      .from('projects')
      .insert({ ...projectData, created_by: session?.user?.id })
      .select()
      .single();
    if (!error && data) {
      await logActivity('project_created', 'project', data.id, data.title, data.id);
    }
    return { data, error };
  }

  async function updateProject(id, updates) {
    const { data, error } = await supabase
      .from('projects')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    return { data, error };
  }

  async function deleteProject(id) {
    const { error } = await supabase.from('projects').delete().eq('id', id);
    return { error };
  }

  // ============================================================
  // FAVORITOS (por usuário)
  // ============================================================

  async function getStarredProjectIds() {
    const session = await Auth.getSession();
    if (!session) return [];
    const { data, error } = await supabase
      .from('starred_projects')
      .select('project_id')
      .eq('user_id', session.user.id);
    if (error) return [];
    return data.map(r => r.project_id);
  }

  async function starProject(projectId) {
    const session = await Auth.getSession();
    if (!session) return;
    await supabase.from('starred_projects').insert({ user_id: session.user.id, project_id: projectId });
  }

  async function unstarProject(projectId) {
    const session = await Auth.getSession();
    if (!session) return;
    await supabase.from('starred_projects')
      .delete()
      .eq('user_id', session.user.id)
      .eq('project_id', projectId);
  }

  // ============================================================
  // TAREFAS
  // ============================================================

  async function getTasksByProject(projectId) {
    const { data, error } = await supabase
      .from('tasks')
      .select('*, profiles!tasks_assigned_to_fkey(id, name, avatar_url)')
      .eq('project_id', projectId)
      .order('created_at', { ascending: true });
    if (error) { console.error('getTasksByProject:', error); return []; }
    return data;
  }

  async function createTask(projectId, title) {
    const session = await Auth.getSession();
    const { data, error } = await supabase
      .from('tasks')
      .insert({ project_id: projectId, title, created_by: session?.user?.id })
      .select()
      .single();
    if (!error && data) {
      await logActivity('task_added', 'task', data.id, data.title, projectId);
    }
    return { data, error };
  }

  async function updateTask(id, updates) {
    const { data, error } = await supabase
      .from('tasks')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (!error && data && updates.done !== undefined) {
      const action = updates.done ? 'task_done' : 'task_undone';
      await logActivity(action, 'task', data.id, data.title, data.project_id);
    }
    return { data, error };
  }

  async function deleteTask(id) {
    const { error } = await supabase.from('tasks').delete().eq('id', id);
    return { error };
  }

  // Busca tarefas do usuário atual (cross-project) com join no projeto
  async function getMyTasks() {
    const session = await Auth.getSession();
    if (!session) return [];
    const { data, error } = await supabase
      .from('tasks')
      .select('*, projects(id, title, emoji, status)')
      .or(`created_by.eq.${session.user.id},assigned_to.eq.${session.user.id}`)
      .order('created_at', { ascending: false });
    if (error) { console.error('getMyTasks:', error); return []; }
    return data;
  }

  // ============================================================
  // CLIENTES
  // ============================================================

  async function getClients() {
    const { data, error } = await supabase
      .from('clients')
      .select('*, projects(id)')
      .order('name', { ascending: true });
    if (error) { console.error('getClients:', error); return []; }
    return data.map(c => ({ ...c, projectCount: c.projects?.length ?? 0 }));
  }

  async function createClient(clientData) {
    const session = await Auth.getSession();
    const { data, error } = await supabase
      .from('clients')
      .insert({ ...clientData, created_by: session?.user?.id })
      .select()
      .single();
    if (!error && data) {
      await logActivity('client_created', 'client', data.id, data.name, null);
    }
    return { data, error };
  }

  async function updateClient(id, updates) {
    const { data, error } = await supabase
      .from('clients')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    return { data, error };
  }

  async function deleteClient(id) {
    const { error } = await supabase.from('clients').delete().eq('id', id);
    return { error };
  }

  // ============================================================
  // DOCUMENTOS
  // ============================================================

  async function getDocumentsByProject(projectId) {
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });
    if (error) { console.error('getDocumentsByProject:', error); return []; }
    return data;
  }

  async function getAllDocuments() {
    const { data, error } = await supabase
      .from('documents')
      .select('*, projects(id, title, emoji)')
      .order('created_at', { ascending: false });
    if (error) { console.error('getAllDocuments:', error); return []; }
    return data;
  }

  async function createDocument(projectId, title, url, type = 'link') {
    const session = await Auth.getSession();
    const { data, error } = await supabase
      .from('documents')
      .insert({ project_id: projectId, title, url, type, created_by: session?.user?.id })
      .select()
      .single();
    if (!error && data) {
      await logActivity('document_added', 'document', data.id, data.title, projectId);
    }
    return { data, error };
  }

  async function deleteDocument(id) {
    const { error } = await supabase.from('documents').delete().eq('id', id);
    return { error };
  }

  // ============================================================
  // LOG DE ATIVIDADES
  // ============================================================

  async function logActivity(action, entityType, entityId, entityTitle, projectId) {
    const session = await Auth.getSession();
    if (!session) return;
    await supabase.from('activity_log').insert({
      user_id: session.user.id,
      action,
      entity_type: entityType,
      entity_id: entityId,
      entity_title: entityTitle,
      project_id: projectId
    });
  }

  async function getRecentActivity(limit = 20) {
    const { data, error } = await supabase
      .from('activity_log')
      .select('*, profiles(id, name, avatar_url)')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) { console.error('getRecentActivity:', error); return []; }
    return data;
  }

  // ============================================================
  // PERFIS / EQUIPE
  // ============================================================

  async function getProfiles() {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('name', { ascending: true });
    if (error) { console.error('getProfiles:', error); return []; }
    return data;
  }

  // ============================================================
  // UTILITÁRIOS
  // ============================================================

  // Formata deadline ISO (YYYY-MM-DD) para exibição ("21 Fev, 2025")
  function formatDeadline(isoDate) {
    if (!isoDate) return 'Sem prazo';
    const d = new Date(isoDate + 'T00:00:00');
    const months = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
    return `${d.getDate()} ${months[d.getMonth()]}, ${d.getFullYear()}`;
  }

  // Timestamp relativo ("há 2 horas", "há 3 dias")
  function timeAgo(isoTimestamp) {
    const diff = Date.now() - new Date(isoTimestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    if (minutes < 1) return 'agora';
    if (minutes < 60) return `há ${minutes}min`;
    if (hours < 24) return `há ${hours}h`;
    if (days < 7) return `há ${days}d`;
    return formatDeadline(isoTimestamp.split('T')[0]);
  }

  return {
    getProjects, getProjectById, createProject, updateProject, deleteProject,
    getStarredProjectIds, starProject, unstarProject,
    getTasksByProject, createTask, updateTask, deleteTask, getMyTasks,
    getClients, createClient, updateClient, deleteClient,
    getDocumentsByProject, getAllDocuments, createDocument, deleteDocument,
    logActivity, getRecentActivity,
    getProfiles,
    formatDeadline, timeAgo
  };
})();
