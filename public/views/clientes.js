// VIEW: CLIENTES
window.VIEWS = window.VIEWS || {};
window.VIEWS['clientes'] = async function (container, { DB, showToast }) {
  let clients = [];

  container.innerHTML = `
    <div class="page-header" style="margin-bottom:24px">
      <h1>Clientes</h1>
      <button class="btn-primary" id="btn-novo-cliente"><i class="ph ph-plus"></i> Novo Cliente</button>
    </div>
    <div style="overflow-x:auto;">
      <table class="client-table">
        <thead>
          <tr><th>Nome</th><th>E-mail</th><th>Telefone</th><th>Projetos</th><th></th></tr>
        </thead>
        <tbody id="clients-tbody"></tbody>
      </table>
    </div>
    <div id="client-modal" class="modal-overlay" style="display:none;" role="dialog" aria-modal="true">
      <div class="modal-panel" style="max-width:440px;">
        <div class="modal-header">
          <h2 id="client-modal-title">Novo Cliente</h2>
          <button class="icon-button" id="client-modal-close"><i class="ph ph-x"></i></button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:14px;">
          <input type="hidden" id="client-id">
          <div class="form-group"><label>Nome <span class="required">*</span></label><input type="text" id="client-name" placeholder="Nome do cliente"></div>
          <div class="form-group"><label>E-mail</label><input type="email" id="client-email" placeholder="contato@empresa.com"></div>
          <div class="form-group"><label>Telefone</label><input type="text" id="client-phone" placeholder="(11) 99999-9999"></div>
          <div class="form-group"><label>Website</label><input type="text" id="client-website" placeholder="https://empresa.com"></div>
          <div class="form-group"><label>Observações</label><input type="text" id="client-notes" placeholder="Anotações"></div>
        </div>
        <div class="modal-footer">
          <button class="btn-outline" id="client-modal-cancel">Cancelar</button>
          <button class="btn-primary" id="client-modal-save">Salvar</button>
        </div>
      </div>
    </div>`;

  const modal = document.getElementById('client-modal');
  const tbody = document.getElementById('clients-tbody');

  function renderTable() {
    tbody.innerHTML = clients.length === 0
      ? `<tr><td colspan="5" style="text-align:center;padding:40px;color:var(--text-muted)">Nenhum cliente cadastrado ainda.</td></tr>`
      : clients.map(c => `<tr>
          <td><strong>${c.name}</strong></td>
          <td>${c.email || '—'}</td>
          <td>${c.phone || '—'}</td>
          <td><span style="font-size:0.8rem;background:var(--blue-bg);color:var(--blue-text);padding:2px 8px;border-radius:99px">${c.projectCount} projeto${c.projectCount !== 1 ? 's' : ''}</span></td>
          <td><div style="display:flex;gap:8px;">
            <button class="icon-btn" data-edit-client="${c.id}" title="Editar"><i class="ph ph-pencil-simple"></i></button>
            <button class="icon-btn" data-delete-client="${c.id}" data-client-name="${c.name}" title="Remover" style="color:var(--red-text)"><i class="ph ph-trash"></i></button>
          </div></td>
        </tr>`).join('');
  }

  async function loadData() { clients = await DB.getClients(); renderTable(); }

  function openModal(client = null) {
    document.getElementById('client-id').value    = client?.id || '';
    document.getElementById('client-name').value  = client?.name || '';
    document.getElementById('client-email').value = client?.email || '';
    document.getElementById('client-phone').value = client?.phone || '';
    document.getElementById('client-website').value = client?.website || '';
    document.getElementById('client-notes').value = client?.notes || '';
    document.getElementById('client-modal-title').textContent = client ? 'Editar Cliente' : 'Novo Cliente';
    modal.style.display = 'flex';
    setTimeout(() => document.getElementById('client-name').focus(), 50);
  }
  function closeModal() { modal.style.display = 'none'; }

  document.getElementById('btn-novo-cliente').addEventListener('click', () => openModal());
  document.getElementById('client-modal-close').addEventListener('click', closeModal);
  document.getElementById('client-modal-cancel').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  document.getElementById('client-modal-save').addEventListener('click', async () => {
    const name = document.getElementById('client-name').value.trim();
    if (!name) { showToast('Nome é obrigatório', 'error'); return; }
    const id = document.getElementById('client-id').value;
    const payload = {
      name,
      email:   document.getElementById('client-email').value.trim() || null,
      phone:   document.getElementById('client-phone').value.trim() || null,
      website: document.getElementById('client-website').value.trim() || null,
      notes:   document.getElementById('client-notes').value.trim() || null
    };
    const saveBtn = document.getElementById('client-modal-save');
    saveBtn.disabled = true; saveBtn.textContent = 'Salvando...';
    const { error } = id ? await DB.updateClient(id, payload) : await DB.createClient(payload);
    saveBtn.disabled = false; saveBtn.textContent = 'Salvar';
    if (error) { showToast('Erro: ' + error.message, 'error'); return; }
    showToast(id ? 'Cliente atualizado!' : 'Cliente criado!');
    closeModal();
    await loadData();
  });

  tbody.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-edit-client]');
    if (editBtn) { const c = clients.find(x => x.id === editBtn.dataset.editClient); if (c) openModal(c); return; }
    const delBtn = e.target.closest('[data-delete-client]');
    if (delBtn) {
      if (!confirm(`Remover "${delBtn.dataset.clientName}"?`)) return;
      const { error } = await DB.deleteClient(delBtn.dataset.deleteClient);
      if (error) { showToast('Erro ao remover', 'error'); return; }
      showToast('Cliente removido.');
      await loadData();
    }
  });

  await loadData();
};
