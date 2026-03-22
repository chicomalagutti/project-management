// ============================================================
// APP PRINCIPAL — Gerenciador de Projetos
// Depende de: config.js, auth.js, db.js (carregados via <script> no HTML)
// ============================================================

document.addEventListener('DOMContentLoaded', async () => {

  // ============================================================
  // VERIFICAÇÃO DE CONFIGURAÇÃO DO SUPABASE
  // ============================================================
  if (!SUPABASE_CONFIGURED) {
    document.querySelector('.page-content').innerHTML = `
      <div style="max-width:540px;margin:60px auto;background:var(--surface-panel);border:1px solid var(--border-light);border-radius:var(--radius-lg);padding:40px;">
        <div style="font-size:2rem;margin-bottom:16px;">⚙️</div>
        <h1 style="font-size:1.3rem;font-weight:700;margin-bottom:8px;">Configuração necessária</h1>
        <p style="color:var(--text-muted);font-size:0.9rem;margin-bottom:24px;">Para usar o app, preencha as credenciais do Supabase no arquivo <code style="background:var(--surface-app);padding:2px 6px;border-radius:4px;">config.js</code>.</p>
        <ol style="color:var(--text-muted);font-size:0.875rem;line-height:2;padding-left:20px;">
          <li>Acesse <strong>supabase.com</strong> e crie um projeto gratuito</li>
          <li>Vá em <strong>Settings → API</strong></li>
          <li>Copie o <strong>Project URL</strong> e a <strong>anon public key</strong></li>
          <li>Cole os valores em <code style="background:var(--surface-app);padding:2px 6px;border-radius:4px;">config.js</code> substituindo os placeholders</li>
          <li>Execute o arquivo <code style="background:var(--surface-app);padding:2px 6px;border-radius:4px;">schema.sql</code> no SQL Editor do Supabase</li>
          <li>Recarregue esta página</li>
        </ol>
      </div>`;
    return;
  }

  // ============================================================
  // GUARD DE AUTENTICAÇÃO
  // ============================================================
  const session = await Auth.requireAuth();
  if (!session) return; // requireAuth já redireciona para login.html

  // ============================================================
  // ESTADO CENTRAL
  // ============================================================
  const state = {
    projects: [],
    starredIds: [],         // IDs dos projetos favoritos do usuário atual
    currentUser: null,      // Perfil do usuário logado
    activeFilter: 'todos',
    searchQuery: '',
    advancedFilters: { prioridades: [], categorias: [], prazoAte: null },
    currentView: 'projetos',
    currentProjectId: null
  };

  // ============================================================
  // INICIALIZAÇÃO: carregar dados e perfil
  // ============================================================
  async function init() {
    showPageLoading(true);
    try {
      [state.currentUser, state.projects, state.starredIds] = await Promise.all([
        Auth.getCurrentProfile(),
        DB.getProjects(),
        DB.getStarredProjectIds()
      ]);
      updateTopbarUser();
      renderProjects(getVisibleProjects());
      updateFilterCounts();
      updateFavoritesSidebar();
    } catch (err) {
      console.error('Erro ao inicializar:', err);
      showToast('Erro ao carregar dados. Verifique sua conexão.', 'error');
    } finally {
      showPageLoading(false);
    }
  }

  // ============================================================
  // RENDER HELPERS
  // ============================================================
  function renderAssignees(assignees) {
    if (!assignees || assignees.length === 0) return '<span style="font-size:0.75rem;color:var(--text-muted)">—</span>';
    const maxVisible = 2;
    const visible = assignees.slice(0, maxVisible);
    const extra = assignees.length - maxVisible;
    let html = visible.map(a => {
      if (a.type === 'img' || a.avatar_url) {
        const src = a.src || a.avatar_url;
        return `<img src="${src}" alt="${a.alt || a.name || ''}" class="avatar-sm">`;
      }
      return `<div class="avatar-sm text-avatar" style="background-color:${a.bg || '#e2e8f0'};color:${a.color || '#475569'}">${(a.text || (a.name || '?')[0]).toUpperCase()}</div>`;
    }).join('');
    if (extra > 0) html += `<div class="avatar-sm more-avatar">+${extra}</div>`;
    return html;
  }

  function getTaskCounts(project) {
    const hasTasks = project.tasks && project.tasks.length > 0;
    const done = hasTasks ? project.tasks.filter(t => t.done).length : (project.tasksCompleted ?? 0);
    const total = hasTasks ? project.tasks.length : (project.tasksTotal ?? 0);
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { done, total, pct };
  }

  function renderCard(project) {
    const { done, total, pct } = getTaskCounts(project);
    const isStarred = state.starredIds.includes(project.id);
    const starClass = isStarred ? 'icon-btn active' : 'icon-btn';
    const starIcon = isStarred ? 'ph-fill ph-star' : 'ph ph-star';
    const starStyle = isStarred ? 'style="color:#facc15"' : '';
    const lockHtml = project.locked ? '<i class="ph-fill ph-lock-key" style="color:#94a3b8;margin-left:4px;"></i>' : '';
    const emojiHtml = project.emoji ? `<span class="icon-emoji">${project.emoji}</span>` : '';
    const tagsHtml = (project.tags || []).map(t => `<span class="tag tag-${t.color}">${t.label}</span>`).join('');
    const deadlineDisplay = DB.formatDeadline(project.deadline);

    return `
      <div class="project-card" data-project-id="${project.id}">
        <div class="card-header">
          <div class="card-title card-title-link" data-open-project="${project.id}">
            ${emojiHtml}<h3>${project.title}</h3>${lockHtml}
          </div>
          <div class="card-actions">
            <button class="${starClass}" data-star="${project.id}">
              <i class="${starIcon}" ${starStyle}></i>
            </button>
            <button class="icon-btn"><i class="ph ph-dots-three-vertical"></i></button>
          </div>
        </div>
        <div class="card-progress">
          <div class="progress-info">
            <span><i class="ph ph-list-checks"></i> ${done}/${total}</span>
            <span>(${pct}% concluído)</span>
          </div>
          <div class="progress-bar">
            <div class="progress-fill" style="width:${pct}%;"></div>
          </div>
        </div>
        <div class="card-meta">
          <div class="meta-item">
            <span class="meta-label">Atribuído a:</span>
            <div class="avatar-group">${renderAssignees(project.assignees)}</div>
          </div>
          <div class="meta-item">
            <span class="meta-label">Prazo final:</span>
            <div class="date"><i class="ph ph-calendar-blank"></i> ${deadlineDisplay}</div>
          </div>
        </div>
        <div class="card-tags">${tagsHtml}</div>
      </div>`;
  }

  function renderProjects(list) {
    const grid = document.querySelector('.projects-grid');
    if (!grid) return;
    if (list.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <i class="ph ph-folder-open"></i>
          <p>Nenhum projeto encontrado</p>
        </div>`;
      return;
    }
    grid.innerHTML = list.map(renderCard).join('');
  }

  // ============================================================
  // FILTROS COMPOSTOS
  // ============================================================
  const PRIORIDADES = new Set(['Alta', 'Média', 'Baixa']);
  const STATUS_LABELS = new Set(['Em andamento', 'Pausado', 'Concluído', 'Arquivado']);

  function getUniqueCategories() {
    const cats = new Set();
    state.projects.forEach(p =>
      (p.tags || []).forEach(t => {
        if (!PRIORIDADES.has(t.label) && !STATUS_LABELS.has(t.label)) cats.add(t.label);
      })
    );
    return [...cats].sort();
  }

  function getVisibleProjects() {
    let list = state.projects;
    if (state.activeFilter === 'fixados') {
      list = list.filter(p => state.starredIds.includes(p.id));
    } else if (state.activeFilter !== 'todos') {
      list = list.filter(p => p.status === state.activeFilter);
    }
    if (state.searchQuery) {
      const q = state.searchQuery.toLowerCase();
      list = list.filter(p =>
        p.title.toLowerCase().includes(q) ||
        (p.tags || []).some(t => t.label.toLowerCase().includes(q))
      );
    }
    const af = state.advancedFilters;
    if (af.prioridades.length > 0) list = list.filter(p => (p.tags || []).some(t => af.prioridades.includes(t.label)));
    if (af.categorias.length > 0) list = list.filter(p => (p.tags || []).some(t => af.categorias.includes(t.label)));
    if (af.prazoAte) {
      const cutoff = new Date(af.prazoAte + 'T23:59:59');
      list = list.filter(p => !p.deadline || new Date(p.deadline) <= cutoff);
    }
    return list;
  }

  function updateFilterCounts() {
    const counts = {
      todos: state.projects.length,
      fixados: state.starredIds.length,
      'em-andamento': state.projects.filter(p => p.status === 'em-andamento').length,
      concluido: state.projects.filter(p => p.status === 'concluido').length,
      pausado: state.projects.filter(p => p.status === 'pausado').length,
      arquivado: state.projects.filter(p => p.status === 'arquivado').length
    };
    document.querySelectorAll('.filter-tab[data-filter]').forEach(tab => {
      const filter = tab.dataset.filter;
      let countEl = tab.querySelector('.count');
      if (!countEl) { countEl = document.createElement('span'); countEl.className = 'count'; tab.appendChild(countEl); }
      const n = counts[filter] || 0;
      countEl.textContent = n;
      countEl.style.display = n > 0 ? '' : 'none';
    });
  }

  function updateFavoritesSidebar() {
    const favList = document.getElementById('favorites-list');
    if (!favList) return;
    const starred = state.projects.filter(p => state.starredIds.includes(p.id));
    const dotColors = ['red', 'blue', 'green', 'purple', 'orange', 'yellow'];
    if (starred.length === 0) {
      favList.innerHTML = '<span class="favorites-empty">Nenhum favorito</span>';
      return;
    }
    favList.innerHTML = starred.map((p, i) => `
      <a href="#" class="nav-item favorite" data-open-project-nav="${p.id}">
        <span class="color-dot ${dotColors[i % dotColors.length]}"></span>
        <span>${p.title}</span>
      </a>`).join('');
  }

  function updateTopbarUser() {
    if (!state.currentUser) return;
    const nameEl = document.querySelector('.user-name');
    const avatarEl = document.querySelector('.topbar .avatar');
    if (nameEl) nameEl.textContent = state.currentUser.name;
    if (avatarEl && state.currentUser.avatar_url) avatarEl.src = state.currentUser.avatar_url;
    if (avatarEl && !state.currentUser.avatar_url) {
      // Gera initial avatar com cor baseada no nome
      avatarEl.style.display = 'none';
      const initials = state.currentUser.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
      avatarEl.insertAdjacentHTML('afterend', `<div class="avatar-initials">${initials}</div>`);
    }
  }

  function updateFilterBadge() {
    const af = state.advancedFilters;
    const active = af.prioridades.length + af.categorias.length + (af.prazoAte ? 1 : 0);
    const badge = document.getElementById('filter-badge');
    const btn = document.getElementById('btn-filtrar');
    if (badge) { badge.textContent = active > 0 ? active : ''; badge.style.display = active > 0 ? 'inline-flex' : 'none'; }
    if (btn) btn.classList.toggle('active', active > 0);
  }

  // ============================================================
  // FEEDBACK: SPINNER + TOAST
  // ============================================================
  function showPageLoading(show) {
    const loader = document.getElementById('page-loader');
    if (loader) loader.style.display = show ? 'flex' : 'none';
  }

  function showToast(msg, type = 'success') {
    const existing = document.getElementById('app-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.id = 'app-toast';
    toast.className = `app-toast app-toast-${type}`;
    toast.innerHTML = `<i class="ph ${type === 'error' ? 'ph-x-circle' : 'ph-check-circle'}"></i> ${msg}`;
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add('visible'), 10);
    setTimeout(() => { toast.classList.remove('visible'); setTimeout(() => toast.remove(), 300); }, 3000);
  }

  // ============================================================
  // ROTEADOR DE VIEWS
  // ============================================================
  async function navigateTo(view, projectId) {
    const viewProjetos = document.getElementById('view-projetos');
    const viewDetalhe = document.getElementById('view-detalhe');
    const viewGenerico = document.getElementById('view-generico');

    viewProjetos.style.display = 'none';
    viewDetalhe.style.display = 'none';
    viewGenerico.style.display = 'none';

    state.currentView = view;
    state.currentProjectId = null;

    if (view === 'projetos') {
      viewProjetos.style.display = '';
      state.currentView = 'projetos';
      renderProjects(getVisibleProjects());
      updateFilterCounts();

    } else if (view === 'detalhe' && projectId) {
      viewDetalhe.style.display = '';
      state.currentView = 'detalhe';
      state.currentProjectId = projectId;
      renderDetailView(projectId);

    } else if (window.VIEWS && window.VIEWS[view]) {
      viewGenerico.style.display = '';
      viewGenerico.innerHTML = '<div class="page-loading-inner"><div class="spinner-md"></div></div>';
      try {
        await window.VIEWS[view](viewGenerico, { state, DB, Auth, navigateTo, showToast });
      } catch (err) {
        console.error(`Erro ao carregar view "${view}":`, err);
        viewGenerico.innerHTML = `<div class="empty-state"><i class="ph ph-warning"></i><p>Erro ao carregar esta seção.</p></div>`;
      }
    }
  }

  // ============================================================
  // VIEW DE DETALHE DO PROJETO
  // ============================================================
  async function renderDetailView(projectId) {
    document.getElementById('view-detalhe').innerHTML = '<div class="page-loading-inner"><div class="spinner-md"></div></div>';
    const project = await DB.getProjectById(projectId);
    if (!project) { navigateTo('projetos'); return; }

    const { done, total, pct } = getTaskCounts(project);
    const isStarred = state.starredIds.includes(project.id);
    const emojiHtml = project.emoji ? `<span class="icon-emoji" style="font-size:1.5rem">${project.emoji}</span>` : '';
    const lockHtml = project.locked ? '<i class="ph-fill ph-lock-key" style="color:#94a3b8"></i>' : '';
    const starClass = isStarred ? 'icon-btn active' : 'icon-btn';
    const starIcon = isStarred ? 'ph-fill ph-star' : 'ph ph-star';
    const starStyle = isStarred ? 'style="color:#facc15"' : '';
    const tagsHtml = (project.tags || []).map(t => `<span class="tag tag-${t.color}">${t.label}</span>`).join('');
    const tasks = project.tasks || [];
    const tasksListHtml = tasks.length === 0
      ? `<div class="tasks-empty"><i class="ph ph-clipboard-text"></i><p>Nenhuma tarefa ainda. Adicione a primeira!</p></div>`
      : tasks.map(t => `
          <div class="task-item ${t.done ? 'done' : ''}" data-task-id="${t.id}">
            <label class="task-checkbox-label">
              <input type="checkbox" class="task-checkbox" data-check="${t.id}" ${t.done ? 'checked' : ''}>
              <span class="checkmark"></span>
            </label>
            <span class="task-title">${t.title}</span>
            <button class="icon-btn task-delete-btn" data-delete-task="${t.id}" title="Remover tarefa">
              <i class="ph ph-trash"></i>
            </button>
          </div>`).join('');

    document.getElementById('view-detalhe').innerHTML = `
      <div class="detail-view">
        <div class="detail-breadcrumb">
          <button class="btn-back" data-action="back"><i class="ph ph-arrow-left"></i> Projetos</button>
          <span class="breadcrumb-sep">/</span>
          <span class="breadcrumb-current">${project.title}</span>
        </div>
        <div class="detail-header">
          <div class="detail-title-row">${emojiHtml}<h1 class="detail-project-title">${project.title}</h1>${lockHtml}</div>
          <div class="detail-header-actions">
            <button class="${starClass}" data-star="${project.id}"><i class="${starIcon}" ${starStyle}></i></button>
          </div>
        </div>
        <div class="detail-meta-grid">
          <div class="detail-meta-item">
            <span class="meta-label">Atribuído a:</span>
            <div class="avatar-group">${renderAssignees(project.assignees)}</div>
          </div>
          <div class="detail-meta-item">
            <span class="meta-label">Prazo Final:</span>
            <div class="date"><i class="ph ph-calendar-blank"></i> ${DB.formatDeadline(project.deadline)}</div>
          </div>
          <div class="detail-meta-item">
            <span class="meta-label">Tags:</span>
            <div class="card-tags" style="margin-top:0">${tagsHtml}</div>
          </div>
        </div>
        <div class="detail-progress-section">
          <div class="detail-progress-header">
            <span class="detail-progress-label">Progresso geral</span>
            <span class="detail-progress-pct">${pct}%</span>
          </div>
          <div class="progress-bar detail-progress-bar"><div class="progress-fill" style="width:${pct}%;"></div></div>
          <div class="detail-progress-sub">${done} de ${total} tarefas concluídas</div>
        </div>
        <div class="detail-tasks-section">
          <div class="detail-tasks-header">
            <h2><i class="ph ph-list-checks"></i> Tarefas</h2>
            <span class="tasks-count-badge">${done}/${total}</span>
          </div>
          <div class="task-list" id="task-list">${tasksListHtml}</div>
          <div class="task-add-row">
            <i class="ph ph-plus task-add-icon"></i>
            <input type="text" id="input-nova-tarefa" class="task-add-input" placeholder="Adicionar tarefa e pressionar Enter...">
          </div>
        </div>
      </div>`;
  }

  // ============================================================
  // RENDER INICIAL
  // ============================================================
  await init();

  // ============================================================
  // EVENT DELEGATION: GRID
  // ============================================================
  document.querySelector('.projects-grid').addEventListener('click', async function (e) {
    const starBtn = e.target.closest('[data-star]');
    if (starBtn) {
      const id = starBtn.dataset.star;
      const isStarred = state.starredIds.includes(id);
      if (isStarred) {
        state.starredIds = state.starredIds.filter(sid => sid !== id);
        await DB.unstarProject(id);
      } else {
        state.starredIds.push(id);
        await DB.starProject(id);
      }
      renderProjects(getVisibleProjects());
      updateFilterCounts();
      updateFavoritesSidebar();
      return;
    }
    const openBtn = e.target.closest('[data-open-project]');
    if (openBtn) navigateTo('detalhe', openBtn.dataset.openProject);
  });

  // ============================================================
  // EVENT DELEGATION: FAVORITES SIDEBAR
  // ============================================================
  document.getElementById('favorites-list').addEventListener('click', function (e) {
    e.preventDefault();
    const link = e.target.closest('[data-open-project-nav]');
    if (link) navigateTo('detalhe', link.dataset.openProjectNav);
  });

  // ============================================================
  // EVENT DELEGATION: VIEW DETALHE
  // ============================================================
  document.getElementById('view-detalhe').addEventListener('click', async function (e) {
    if (e.target.closest('[data-action="back"]')) {
      navigateTo('projetos');
      return;
    }
    const starBtn = e.target.closest('[data-star]');
    if (starBtn) {
      const id = starBtn.dataset.star;
      const isStarred = state.starredIds.includes(id);
      if (isStarred) {
        state.starredIds = state.starredIds.filter(sid => sid !== id);
        await DB.unstarProject(id);
      } else {
        state.starredIds.push(id);
        await DB.starProject(id);
      }
      updateFavoritesSidebar();
      renderDetailView(state.currentProjectId);
      return;
    }
    const deleteBtn = e.target.closest('[data-delete-task]');
    if (deleteBtn) {
      const { error } = await DB.deleteTask(deleteBtn.dataset.deleteTask);
      if (error) { showToast('Erro ao remover tarefa', 'error'); return; }
      renderDetailView(state.currentProjectId);
      // Atualiza contagem no card da lista
      state.projects = await DB.getProjects();
    }
  });

  document.getElementById('view-detalhe').addEventListener('change', async function (e) {
    const checkbox = e.target.closest('.task-checkbox');
    if (!checkbox || !checkbox.dataset.check) return;
    const { error } = await DB.updateTask(checkbox.dataset.check, { done: checkbox.checked });
    if (error) { showToast('Erro ao atualizar tarefa', 'error'); return; }
    renderDetailView(state.currentProjectId);
    state.projects = await DB.getProjects();
  });

  document.getElementById('view-detalhe').addEventListener('keydown', async function (e) {
    if (e.key !== 'Enter' || e.target.id !== 'input-nova-tarefa') return;
    const title = e.target.value.trim();
    if (!title || !state.currentProjectId) return;
    e.target.value = '';
    const { error } = await DB.createTask(state.currentProjectId, title);
    if (error) { showToast('Erro ao criar tarefa', 'error'); return; }
    renderDetailView(state.currentProjectId);
    state.projects = await DB.getProjects();
    setTimeout(() => document.getElementById('input-nova-tarefa')?.focus(), 0);
  });

  // ============================================================
  // FILTROS DE STATUS
  // ============================================================
  document.querySelectorAll('.filter-tab[data-filter]').forEach(tab => {
    tab.addEventListener('click', function () {
      document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
      this.classList.add('active');
      state.activeFilter = this.dataset.filter;
      renderProjects(getVisibleProjects());
    });
  });

  // ============================================================
  // BUSCA
  // ============================================================
  const searchMini = document.querySelector('.search-mini input');
  const searchTopbar = document.querySelector('.search-container input');

  function applySearch(query) {
    state.searchQuery = query;
    if (searchMini) searchMini.value = query;
    if (searchTopbar) searchTopbar.value = query;
    renderProjects(getVisibleProjects());
  }

  if (searchMini) searchMini.addEventListener('input', function () { applySearch(this.value.trim()); });
  if (searchTopbar) searchTopbar.addEventListener('input', function () { applySearch(this.value.trim()); });
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); if (searchTopbar) searchTopbar.focus(); }
  });

  // ============================================================
  // TOGGLE DE VISUALIZAÇÃO
  // ============================================================
  const viewButtons = document.querySelectorAll('.view-toggle .toggle-btn');
  const grid = document.querySelector('.projects-grid');
  viewButtons.forEach(btn => {
    btn.addEventListener('click', function () {
      viewButtons.forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      grid.classList.toggle('list-view', this.textContent.trim().startsWith('Lista'));
    });
  });

  // ============================================================
  // NAV SIDEBAR + ROTEAMENTO
  // ============================================================
  document.querySelectorAll('.sidebar .nav-item[data-view]').forEach(item => {
    item.addEventListener('click', function (e) {
      e.preventDefault();
      document.querySelectorAll('.sidebar .nav-item').forEach(n => n.classList.remove('active'));
      this.classList.add('active');
      navigateTo(this.dataset.view);
      closeMobileSidebar();
    });
  });

  // ============================================================
  // FILTROS AVANÇADOS
  // ============================================================
  function rebuildFilterDropdown() {
    const cats = getUniqueCategories();
    const af = state.advancedFilters;
    document.getElementById('filter-dropdown').innerHTML = `
      <div class="filter-dropdown-inner">
        <div class="filter-dropdown-section">
          <h4 class="filter-dropdown-title">Prioridade</h4>
          ${['Alta', 'Média', 'Baixa'].map(p => `
            <label class="filter-checkbox-label">
              <input type="checkbox" name="prioridade" value="${p}" ${af.prioridades.includes(p) ? 'checked' : ''}><span>${p}</span>
            </label>`).join('')}
        </div>
        ${cats.length > 0 ? `
        <div class="filter-dropdown-section">
          <h4 class="filter-dropdown-title">Categoria</h4>
          ${cats.map(c => `
            <label class="filter-checkbox-label">
              <input type="checkbox" name="categoria" value="${c}" ${af.categorias.includes(c) ? 'checked' : ''}><span>${c}</span>
            </label>`).join('')}
        </div>` : ''}
        <div class="filter-dropdown-section">
          <h4 class="filter-dropdown-title">Prazo Final (até)</h4>
          <input type="date" id="filter-prazo-ate" class="filter-date-input" value="${af.prazoAte || ''}">
        </div>
        <div class="filter-dropdown-footer">
          <button class="btn-outline btn-sm" id="filter-limpar">Limpar tudo</button>
          <button class="btn-primary btn-sm" id="filter-aplicar">Aplicar</button>
        </div>
      </div>`;
  }

  document.getElementById('btn-filtrar').addEventListener('click', function (e) {
    e.stopPropagation();
    const dropdown = document.getElementById('filter-dropdown');
    if (dropdown.style.display !== 'block') { rebuildFilterDropdown(); dropdown.style.display = 'block'; }
    else dropdown.style.display = 'none';
  });

  document.getElementById('filter-dropdown').addEventListener('click', function (e) {
    e.stopPropagation();
    if (e.target.id === 'filter-aplicar') {
      state.advancedFilters = {
        prioridades: [...document.querySelectorAll('#filter-dropdown input[name="prioridade"]:checked')].map(i => i.value),
        categorias:  [...document.querySelectorAll('#filter-dropdown input[name="categoria"]:checked')].map(i => i.value),
        prazoAte: document.getElementById('filter-prazo-ate')?.value || null
      };
      renderProjects(getVisibleProjects()); updateFilterBadge();
      document.getElementById('filter-dropdown').style.display = 'none';
    }
    if (e.target.id === 'filter-limpar') {
      state.advancedFilters = { prioridades: [], categorias: [], prazoAte: null };
      renderProjects(getVisibleProjects()); updateFilterBadge();
      document.getElementById('filter-dropdown').style.display = 'none';
    }
  });

  document.addEventListener('click', function (e) {
    const wrapper = document.querySelector('.filter-btn-wrapper');
    const dropdown = document.getElementById('filter-dropdown');
    if (wrapper && dropdown && !wrapper.contains(e.target)) dropdown.style.display = 'none';
  });

  // ============================================================
  // MODAL: NOVO PROJETO
  // ============================================================
  const modal = document.getElementById('modal-novo-projeto');
  const form = document.getElementById('form-novo-projeto');

  function openModal() {
    modal.style.display = 'flex';
    requestAnimationFrame(() => document.getElementById('input-titulo').focus());
  }
  function closeModal() { modal.style.display = 'none'; form.reset(); }

  document.querySelector('.btn-novo-projeto').addEventListener('click', openModal);
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-cancel').addEventListener('click', closeModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modal.style.display === 'flex') closeModal();
  });

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    const titulo = document.getElementById('input-titulo').value.trim();
    if (!titulo) return;
    const btnSubmit = form.closest('.modal-panel').querySelector('[type="submit"]');
    btnSubmit.disabled = true;
    const statusValue = document.getElementById('input-status').value;
    const prazoRaw = document.getElementById('input-prazo').value;
    const { error } = await DB.createProject({
      title: titulo,
      emoji: document.getElementById('input-emoji').value.trim() || null,
      status: statusValue,
      deadline: prazoRaw || null,
      tags: buildTagsFromForm(),
      assignees: []
    });
    btnSubmit.disabled = false;
    if (error) { showToast('Erro ao criar projeto: ' + error.message, 'error'); return; }
    state.projects = await DB.getProjects();
    renderProjects(getVisibleProjects());
    updateFilterCounts();
    updateFavoritesSidebar();
    showToast('Projeto criado com sucesso!');
    closeModal();
  });

  function buildTagsFromForm() {
    const tags = [];
    const prioridade = document.getElementById('input-prioridade').value;
    const categoria = document.getElementById('input-categoria').value;
    const status = document.getElementById('input-status').value;
    const prioridadeColor = { Alta: 'red', Média: 'yellow', Baixa: 'green' };
    const categoriaColor = { Site: 'green', 'App Mobile': 'purple', 'Redes Sociais': 'orange', Branding: 'blue', Design: 'purple', Outro: 'gray' };
    const statusTag = { 'em-andamento': { label: 'Em andamento', color: 'blue' }, pausado: { label: 'Pausado', color: 'gray' }, concluido: { label: 'Concluído', color: 'green' }, arquivado: { label: 'Arquivado', color: 'gray' } };
    if (prioridade) tags.push({ label: prioridade, color: prioridadeColor[prioridade] || 'gray' });
    if (categoria) tags.push({ label: categoria, color: categoriaColor[categoria] || 'gray' });
    if (status && statusTag[status]) tags.push(statusTag[status]);
    return tags;
  }

  // ============================================================
  // LOGOUT (dropdown do perfil)
  // ============================================================
  document.querySelector('.user-profile').addEventListener('click', function () {
    const existing = document.getElementById('user-dropdown');
    if (existing) { existing.remove(); return; }
    const dropdown = document.createElement('div');
    dropdown.id = 'user-dropdown';
    dropdown.className = 'user-dropdown';
    dropdown.innerHTML = `
      <div class="user-dropdown-header">
        <div style="font-weight:600;font-size:0.9rem">${state.currentUser?.name || ''}</div>
        <div style="font-size:0.75rem;color:var(--text-muted)">${session.user.email}</div>
      </div>
      <button class="user-dropdown-item" id="btn-logout"><i class="ph ph-sign-out"></i> Sair</button>`;
    this.style.position = 'relative';
    this.appendChild(dropdown);
    document.getElementById('btn-logout').addEventListener('click', () => Auth.signOut());
    setTimeout(() => document.addEventListener('click', function handler(e) {
      if (!dropdown.contains(e.target) && !document.querySelector('.user-profile').contains(e.target)) {
        dropdown.remove(); document.removeEventListener('click', handler);
      }
    }), 0);
  });

  // ============================================================
  // MOBILE SIDEBAR DRAWER
  // ============================================================
  function closeMobileSidebar() {
    document.querySelector('.sidebar').classList.remove('open');
    document.getElementById('sidebar-overlay').classList.remove('visible');
  }

  const btnMenuToggle = document.getElementById('btn-menu-toggle');
  if (btnMenuToggle) {
    btnMenuToggle.addEventListener('click', function () {
      document.querySelector('.sidebar').classList.toggle('open');
      document.getElementById('sidebar-overlay').classList.toggle('visible');
    });
  }
  document.getElementById('sidebar-overlay').addEventListener('click', closeMobileSidebar);

});
