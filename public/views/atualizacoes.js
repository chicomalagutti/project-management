// VIEW: ATUALIZAÇÕES
window.VIEWS = window.VIEWS || {};
window.VIEWS['atualizacoes'] = async function (container, { DB, navigateTo }) {
  container.innerHTML = '<div class="page-loading-inner"><div class="spinner-md"></div></div>';

  const activity = await DB.getRecentActivity(50);

  const actionLabels = {
    project_created: 'criou o projeto',  project_updated: 'atualizou o projeto',
    project_deleted: 'removeu o projeto', task_added: 'adicionou a tarefa',
    task_done: 'concluiu a tarefa',       task_undone: 'reabriu a tarefa',
    task_deleted: 'removeu a tarefa',     client_created: 'adicionou o cliente',
    document_added: 'adicionou o documento'
  };

  function dayLabel(isoTimestamp) {
    const d = new Date(isoTimestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const same = (a, b) => a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
    if (same(d, today)) return 'Hoje';
    if (same(d, yesterday)) return 'Ontem';
    const months = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  const groups = [];
  const seenDays = new Map();
  for (const item of activity) {
    const label = dayLabel(item.created_at);
    if (!seenDays.has(label)) { seenDays.set(label, []); groups.push({ label, items: seenDays.get(label) }); }
    seenDays.get(label).push(item);
  }

  const groupsHtml = groups.map(g => {
    const itemsHtml = g.items.map(a => {
      const label = actionLabels[a.action] || a.action;
      const name = a.profiles?.name || 'Alguém';
      const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
      const title = a.entity_title ? `<strong>"${a.entity_title}"</strong>` : '';
      const clickable = a.project_id ? `data-project-id="${a.project_id}" style="cursor:pointer;padding:14px 0" title="Ver projeto"` : 'style="padding:14px 0"';
      return `<div class="activity-item" ${clickable}>
        <div style="width:32px;height:32px;background:var(--blue-bg);color:var(--blue-text);font-weight:700;font-size:0.75rem;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0">${initials}</div>
        <div class="activity-text"><strong>${name}</strong> ${label} ${title}</div>
        <div class="activity-time">${DB.timeAgo(a.created_at)}</div>
      </div>`;
    }).join('');
    return `<div style="margin-bottom:28px;">
      <div style="font-size:0.75rem;font-weight:700;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:4px;">${g.label}</div>
      <div style="background:var(--surface-panel);border:1px solid var(--border-light);border-radius:var(--radius-md);padding:0 16px;">${itemsHtml}</div>
    </div>`;
  }).join('');

  container.innerHTML = `
    <div class="page-header" style="margin-bottom:24px"><h1>Atualizações</h1></div>
    ${groups.length === 0 ? '<div class="empty-state"><i class="ph ph-bell-slash"></i><p>Nenhuma atividade registrada ainda.</p></div>' : groupsHtml}`;

  container.addEventListener('click', (e) => {
    const el = e.target.closest('[data-project-id]');
    if (el) navigateTo('detalhe', el.dataset.projectId);
  });
};
