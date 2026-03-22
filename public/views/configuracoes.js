// VIEW: CONFIGURAÇÕES
window.VIEWS = window.VIEWS || {};
window.VIEWS['configuracoes'] = async function (container, { Auth, showToast }) {
  container.innerHTML = '<div class="page-loading-inner"><div class="spinner-md"></div></div>';

  const [profile, session] = await Promise.all([Auth.getCurrentProfile(), Auth.getSession()]);

  if (!profile) {
    container.innerHTML = `<div class="empty-state"><i class="ph ph-warning"></i><p>Perfil não encontrado.</p></div>`;
    return;
  }

  container.innerHTML = `
    <div class="page-header" style="margin-bottom:24px"><h1>Configurações</h1></div>
    <div class="settings-section">
      <h2><i class="ph ph-user" style="margin-right:8px"></i>Perfil</h2>
      <div class="settings-field"><label>Nome</label><input type="text" id="cfg-name" value="${profile.name || ''}"></div>
      <div class="settings-field"><label>URL do Avatar</label><input type="text" id="cfg-avatar" value="${profile.avatar_url || ''}" placeholder="https://exemplo.com/foto.jpg"></div>
      <div class="settings-field"><label>E-mail (somente leitura)</label><input type="email" value="${session?.user?.email || ''}" disabled></div>
      <div style="margin-top:8px;">
        <button class="btn-primary" id="cfg-save"><i class="ph ph-floppy-disk"></i> Salvar alterações</button>
      </div>
    </div>
    <div class="settings-section">
      <h2><i class="ph ph-shield-warning" style="margin-right:8px"></i>Conta</h2>
      <p style="font-size:0.875rem;color:var(--text-muted);margin-bottom:16px;">Conectado como <strong>${session?.user?.email || ''}</strong>.</p>
      <button class="btn-outline" id="cfg-logout" style="color:var(--red-text);border-color:var(--red-text);">
        <i class="ph ph-sign-out"></i> Sair da conta
      </button>
    </div>`;

  document.getElementById('cfg-save').addEventListener('click', async () => {
    const name = document.getElementById('cfg-name').value.trim();
    const avatar_url = document.getElementById('cfg-avatar').value.trim() || null;
    if (!name) { showToast('Nome não pode ser vazio', 'error'); return; }
    const btn = document.getElementById('cfg-save');
    btn.disabled = true;
    const { error } = await Auth.updateProfile({ name, avatar_url });
    btn.disabled = false;
    if (error) { showToast('Erro ao salvar: ' + error.message, 'error'); }
    else { showToast('Perfil atualizado com sucesso!'); }
  });

  document.getElementById('cfg-logout').addEventListener('click', () => {
    if (confirm('Deseja sair da conta?')) Auth.signOut();
  });
};
