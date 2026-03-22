// VIEW: DOCUMENTOS
window.VIEWS = window.VIEWS || {};
window.VIEWS['documentos'] = async function (container, { DB, navigateTo, showToast }) {
  const typeIcons  = { link:'ph-link', pdf:'ph-file-pdf', figma:'ph-figma-logo', drive:'ph-google-drive-logo', notion:'ph-note', outro:'ph-file' };
  const typeColors = {
    link:   { bg:'var(--blue-bg)',   color:'var(--blue-text)' },
    pdf:    { bg:'var(--red-bg)',    color:'var(--red-text)' },
    figma:  { bg:'var(--purple-bg)', color:'var(--purple-text)' },
    drive:  { bg:'var(--green-bg)',  color:'var(--green-text)' },
    notion: { bg:'var(--gray-bg)',   color:'var(--gray-text)' },
    outro:  { bg:'var(--gray-bg)',   color:'var(--gray-text)' }
  };

  container.innerHTML = `
    <div class="page-header" style="margin-bottom:24px">
      <h1>Documentos</h1>
      <span id="docs-count" style="font-size:0.875rem;color:var(--text-muted)"></span>
    </div>
    <div id="docs-list"></div>
    <div id="doc-modal" class="modal-overlay" style="display:none;" role="dialog" aria-modal="true">
      <div class="modal-panel" style="max-width:440px;">
        <div class="modal-header">
          <h2>Adicionar Documento</h2>
          <button class="icon-button" id="doc-modal-close"><i class="ph ph-x"></i></button>
        </div>
        <div class="modal-body" style="display:flex;flex-direction:column;gap:14px;">
          <input type="hidden" id="doc-project-id">
          <div class="form-group"><label>Título <span class="required">*</span></label><input type="text" id="doc-title" placeholder="Ex: Briefing do projeto"></div>
          <div class="form-group"><label>URL <span class="required">*</span></label><input type="url" id="doc-url" placeholder="https://..."></div>
          <div class="form-group"><label>Tipo</label>
            <select id="doc-type">
              <option value="link">Link</option><option value="pdf">PDF</option>
              <option value="figma">Figma</option><option value="drive">Google Drive</option>
              <option value="notion">Notion</option><option value="outro">Outro</option>
            </select>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-outline" id="doc-modal-cancel">Cancelar</button>
          <button class="btn-primary" id="doc-modal-save"><i class="ph ph-plus"></i> Adicionar</button>
        </div>
      </div>
    </div>`;

  const modal = document.getElementById('doc-modal');
  const docsList = document.getElementById('docs-list');

  async function loadAndRender() {
    const docs = await DB.getAllDocuments();
    document.getElementById('docs-count').textContent = `${docs.length} documento${docs.length !== 1 ? 's' : ''}`;

    if (docs.length === 0) {
      docsList.innerHTML = `<div class="empty-state"><i class="ph ph-file-dashed"></i><p>Nenhum documento adicionado ainda.</p></div>`;
      return;
    }

    const groups = new Map();
    for (const d of docs) {
      const pid = d.project_id || '_sem';
      if (!groups.has(pid)) groups.set(pid, { project: d.projects, docs: [] });
      groups.get(pid).docs.push(d);
    }

    docsList.innerHTML = [...groups.values()].map(({ project, docs: pdocs }) => {
      const title = project ? `${project.emoji ? project.emoji + ' ' : ''}${project.title}` : 'Sem Projeto';
      const pid = project?.id || '';
      const docsHtml = pdocs.map(d => {
        const c = typeColors[d.type] || typeColors.outro;
        return `<div class="doc-item">
          <div class="doc-icon" style="background:${c.bg};color:${c.color}"><i class="ph ${typeIcons[d.type] || 'ph-file'}"></i></div>
          <div class="doc-info">
            <div class="doc-title">${d.title}</div>
            <div class="doc-project">${DB.timeAgo(d.created_at)}</div>
          </div>
          <div class="doc-actions">
            <a href="${d.url}" target="_blank" rel="noopener noreferrer" class="icon-btn" title="Abrir link"><i class="ph ph-arrow-square-out"></i></a>
            <button class="icon-btn" data-delete-doc="${d.id}" title="Remover" style="color:var(--red-text)"><i class="ph ph-trash"></i></button>
          </div>
        </div>`;
      }).join('');
      const addBtn = pid ? `<button class="btn-outline btn-sm" data-add-doc-project="${pid}" style="font-size:0.8rem;padding:4px 10px;"><i class="ph ph-plus"></i> Adicionar</button>` : '';
      return `<div style="margin-bottom:28px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
          <i class="ph ph-folder-notch" style="color:var(--primary)"></i>
          ${pid ? `<span style="font-weight:700;font-size:0.9rem;cursor:pointer" data-nav-project="${pid}">${title}</span>` : `<span style="font-weight:700;font-size:0.9rem">${title}</span>`}
          <span style="font-size:0.75rem;color:var(--text-muted)">(${pdocs.length})</span>
          <div style="margin-left:auto">${addBtn}</div>
        </div>
        <div class="doc-list">${docsHtml}</div>
      </div>`;
    }).join('');
  }

  function openModal(pid) {
    document.getElementById('doc-project-id').value = pid;
    document.getElementById('doc-title').value = '';
    document.getElementById('doc-url').value = '';
    document.getElementById('doc-type').value = 'link';
    modal.style.display = 'flex';
    setTimeout(() => document.getElementById('doc-title').focus(), 50);
  }
  function closeModal() { modal.style.display = 'none'; }

  document.getElementById('doc-modal-close').addEventListener('click', closeModal);
  document.getElementById('doc-modal-cancel').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  document.getElementById('doc-modal-save').addEventListener('click', async () => {
    const title = document.getElementById('doc-title').value.trim();
    const url   = document.getElementById('doc-url').value.trim();
    const type  = document.getElementById('doc-type').value;
    const pid   = document.getElementById('doc-project-id').value;
    if (!title) { showToast('Título é obrigatório', 'error'); return; }
    if (!url)   { showToast('URL é obrigatória', 'error'); return; }
    const saveBtn = document.getElementById('doc-modal-save');
    saveBtn.disabled = true;
    const { error } = await DB.createDocument(pid, title, url, type);
    saveBtn.disabled = false;
    if (error) { showToast('Erro: ' + error.message, 'error'); return; }
    showToast('Documento adicionado!');
    closeModal();
    await loadAndRender();
  });

  docsList.addEventListener('click', async (e) => {
    const navBtn = e.target.closest('[data-nav-project]');
    if (navBtn && navBtn.dataset.navProject) { navigateTo('detalhe', navBtn.dataset.navProject); return; }
    const addBtn = e.target.closest('[data-add-doc-project]');
    if (addBtn) { openModal(addBtn.dataset.addDocProject); return; }
    const delBtn = e.target.closest('[data-delete-doc]');
    if (delBtn) {
      if (!confirm('Remover este documento?')) return;
      const { error } = await DB.deleteDocument(delBtn.dataset.deleteDoc);
      if (error) { showToast('Erro ao remover', 'error'); return; }
      showToast('Documento removido.');
      await loadAndRender();
    }
  });

  await loadAndRender();
};
