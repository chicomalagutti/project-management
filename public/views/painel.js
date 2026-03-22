// VIEW: PAINEL
window.VIEWS = window.VIEWS || {};
window.VIEWS['painel'] = async function (container, { DB, navigateTo }) {
  container.innerHTML = '<div class="page-loading-inner"><div class="spinner-md"></div></div>';

  const [projects, activity] = await Promise.all([
    DB.getProjects(),
    DB.getRecentActivity(6)
  ]);

  const total = projects.length;
  const emAndamento = projects.filter(p => p.status === 'em-andamento').length;
  const concluidos = projects.filter(p => p.status === 'concluido').length;
  const tarefasPendentes = projects.reduce((acc, p) => {
    const tot = p.tasksTotal ?? 0;
    const done = p.tasksCompleted ?? 0;
    return acc + (tot - done);
  }, 0);

  const hoje = new Date();
  const em14dias = new Date(hoje);
  em14dias.setDate(hoje.getDate() + 14);

  const proximos = projects
    .filter(p => p.deadline && p.status !== 'concluido' && p.status !== 'arquivado')
    .map(p => ({ ...p, _dl: new Date(p.deadline + 'T00:00:00') }))
    .filter(p => p._dl >= hoje && p._dl <= em14dias)
    .sort((a, b) => a._dl - b._dl);

  const actionLabels = {
    project_created: 'criou o projeto',  project_updated: 'atualizou o projeto',
    project_deleted: 'removeu o projeto', task_added: 'adicionou a tarefa',
    task_done: 'concluiu a tarefa',       task_undone: 'reabriu a tarefa',
    task_deleted: 'removeu a tarefa',     client_created: 'adicionou o cliente',
    document_added: 'adicionou o documento'
  };
  const actionIcons = {
    project_created: 'ph-folder-plus', project_updated: 'ph-pencil-simple',
    project_deleted: 'ph-trash',        task_added: 'ph-plus',
    task_done: 'ph-check',              task_undone: 'ph-arrow-counter-clockwise',
    task_deleted: 'ph-trash',           client_created: 'ph-user-plus',
    document_added: 'ph-file-plus'
  };

  const activityHtml = activity.length === 0
    ? '<p style="font-size:0.85rem;color:var(--text-muted)">Nenhuma atividade ainda.</p>'
    : activity.map(a => {
        const icon = actionIcons[a.action] || 'ph-bell';
        const label = actionLabels[a.action] || a.action;
        const name = a.profiles?.name || 'Alguém';
        const title = a.entity_title ? `"${a.entity_title}"` : '';
        const clickable = a.project_id ? `data-project-id="${a.project_id}" style="cursor:pointer"` : '';
        return `<div class="activity-item" ${clickable}>
          <div class="activity-icon"><i class="ph ${icon}"></i></div>
          <div class="activity-text"><strong>${name}</strong> ${label} ${title}</div>
          <div class="activity-time">${DB.timeAgo(a.created_at)}</div>
        </div>`;
      }).join('');

  const prazosHtml = proximos.length === 0
    ? '<p style="font-size:0.85rem;color:var(--text-muted)">Nenhum prazo nos próximos 14 dias.</p>'
    : proximos.map(p => {
        const diff = Math.ceil((p._dl - hoje) / 86400000);
        const urgente = diff <= 3;
        return `<div class="activity-item" data-project-id="${p.id}" style="cursor:pointer">
          <div class="activity-icon" style="background:${urgente ? 'var(--red-bg)' : 'var(--yellow-bg)'};color:${urgente ? 'var(--red-text)' : 'var(--yellow-text)'}">
            <i class="ph ph-calendar-blank"></i>
          </div>
          <div class="activity-text"><strong>${p.emoji ? p.emoji + ' ' : ''}${p.title}</strong></div>
          <div class="activity-time" style="${urgente ? 'color:var(--red-text);font-weight:600' : ''}">
            ${diff === 0 ? 'Hoje' : diff === 1 ? 'Amanhã' : `${diff}d`}
          </div>
        </div>`;
      }).join('');

  container.innerHTML = `
    <div class="page-header" style="margin-bottom:24px"><h1>Painel</h1></div>
    <div class="kpi-grid">
      <div class="kpi-card"><div class="kpi-label">Total de Projetos</div><div class="kpi-value">${total}</div></div>
      <div class="kpi-card"><div class="kpi-label">Em Andamento</div><div class="kpi-value" style="color:var(--blue-text)">${emAndamento}</div></div>
      <div class="kpi-card"><div class="kpi-label">Concluídos</div><div class="kpi-value" style="color:var(--green-text)">${concluidos}</div></div>
      <div class="kpi-card"><div class="kpi-label">Tarefas Pendentes</div><div class="kpi-value" style="color:var(--orange-text)">${tarefasPendentes}</div></div>
    </div>
    <div class="two-col">
      <div class="panel-section">
        <div class="panel-section-title"><i class="ph ph-calendar-check"></i> Próximos Prazos (14 dias)</div>
        ${prazosHtml}
      </div>
      <div class="panel-section">
        <div class="panel-section-title"><i class="ph ph-activity"></i> Atividade Recente</div>
        ${activityHtml}
      </div>
    </div>`;

  container.addEventListener('click', (e) => {
    const el = e.target.closest('[data-project-id]');
    if (el) navigateTo('detalhe', el.dataset.projectId);
  });
};
