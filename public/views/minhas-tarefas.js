// VIEW: MINHAS TAREFAS
window.VIEWS = window.VIEWS || {};
window.VIEWS['minhas-tarefas'] = async function (container, { DB, navigateTo }) {
  container.innerHTML = '<div class="page-loading-inner"><div class="spinner-md"></div></div>';

  let tasks = await DB.getMyTasks();
  let activeTab = 'todas';

  function getVisibleTasks() {
    if (activeTab === 'pendentes') return tasks.filter(t => !t.done);
    if (activeTab === 'concluidas') return tasks.filter(t => t.done);
    return tasks;
  }

  function groupByProject(taskList) {
    const map = new Map();
    for (const t of taskList) {
      const pid = t.project_id || '_sem_projeto';
      if (!map.has(pid)) map.set(pid, { project: t.projects, tasks: [] });
      map.get(pid).tasks.push(t);
    }
    return [...map.values()];
  }

  function renderTaskList() {
    const visible = getVisibleTasks();
    const groups = groupByProject(visible);

    const tabs = [
      { key: 'todas',      label: 'Todas',     count: tasks.length },
      { key: 'pendentes',  label: 'Pendentes',  count: tasks.filter(t => !t.done).length },
      { key: 'concluidas', label: 'Concluídas', count: tasks.filter(t => t.done).length }
    ].map(t =>
      `<button class="my-tasks-tab ${activeTab === t.key ? 'active' : ''}" data-tab="${t.key}">${t.label} <span style="font-size:0.75rem;opacity:0.7">(${t.count})</span></button>`
    ).join('');

    let groupsHtml = groups.length === 0
      ? `<div class="empty-state"><i class="ph ph-clipboard-text"></i><p>Nenhuma tarefa encontrada.</p></div>`
      : groups.map(({ project, tasks: ptasks }) => {
          const title = project ? `${project.emoji ? project.emoji + ' ' : ''}${project.title}` : 'Sem Projeto';
          const pid = project?.id || '';
          const items = ptasks.map(t => `
            <div class="my-task-item ${t.done ? 'done' : ''}">
              <input type="checkbox" class="task-checkbox" data-task-toggle="${t.id}" ${t.done ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--primary);cursor:pointer;flex-shrink:0">
              <span class="my-task-title">${t.title}</span>
            </div>`).join('');
          return `<div class="my-tasks-group">
            <div class="my-tasks-group-title">
              <i class="ph ph-folder-notch"></i>
              ${pid ? `<span class="my-task-project" data-nav-project="${pid}" style="cursor:pointer">${title}</span>` : `<span class="my-task-project">${title}</span>`}
              <span style="color:var(--text-muted);font-weight:400">(${ptasks.length})</span>
            </div>
            ${items}
          </div>`;
        }).join('');

    container.innerHTML = `
      <div class="page-header" style="margin-bottom:24px"><h1>Minhas Tarefas</h1></div>
      <div class="my-tasks-tabs" id="my-tasks-tabs">${tabs}</div>
      <div id="my-tasks-list">${groupsHtml}</div>`;
  }

  // Listeners adicionados UMA ÚNICA VEZ
  container.addEventListener('click', function (e) {
    const tab = e.target.closest('[data-tab]');
    if (tab) { activeTab = tab.dataset.tab; renderTaskList(); return; }
    const navBtn = e.target.closest('[data-nav-project]');
    if (navBtn && navBtn.dataset.navProject) navigateTo('detalhe', navBtn.dataset.navProject);
  });

  container.addEventListener('change', async function (e) {
    const cb = e.target.closest('[data-task-toggle]');
    if (!cb) return;
    await DB.updateTask(cb.dataset.taskToggle, { done: cb.checked });
    tasks = await DB.getMyTasks();
    renderTaskList();
  });

  renderTaskList();
};
