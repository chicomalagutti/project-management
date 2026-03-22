// VIEW: EQUIPES
window.VIEWS = window.VIEWS || {};
window.VIEWS['equipes'] = async function (container, { DB, Auth }) {
  container.innerHTML = '<div class="page-loading-inner"><div class="spinner-md"></div></div>';

  const [profiles, session] = await Promise.all([DB.getProfiles(), Auth.getSession()]);
  const currentId = session?.user?.id;

  const membersHtml = profiles.length === 0
    ? `<div class="empty-state"><i class="ph ph-users"></i><p>Nenhum membro cadastrado ainda.</p></div>`
    : `<div class="team-grid">${profiles.map(p => {
        const isMe = p.id === currentId;
        const initials = p.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
        const avatarHtml = p.avatar_url
          ? `<img src="${p.avatar_url}" alt="${p.name}" class="team-avatar">`
          : `<div class="team-avatar-initials">${initials}</div>`;
        return `<div class="team-card">
          ${avatarHtml}
          <div class="team-name">${p.name}${isMe ? ' <span class="team-badge">Você</span>' : ''}</div>
          <div class="team-email">Membro desde ${DB.formatDeadline(p.created_at?.split('T')[0])}</div>
        </div>`;
      }).join('')}</div>`;

  container.innerHTML = `
    <div class="page-header" style="margin-bottom:24px">
      <h1>Equipe</h1>
      <span style="font-size:0.875rem;color:var(--text-muted)">${profiles.length} membro${profiles.length !== 1 ? 's' : ''}</span>
    </div>
    ${membersHtml}`;
};
