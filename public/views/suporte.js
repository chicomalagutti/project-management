// VIEW: SUPORTE
window.VIEWS = window.VIEWS || {};
window.VIEWS['suporte'] = function (container) {
  const faqs = [
    { q: 'Como criar um novo projeto?', a: 'Clique no botão "Novo projeto" no canto superior direito da página de Projetos. Preencha o título (obrigatório), emoji, status e prazo, então clique em "Criar Projeto".' },
    { q: 'Como adicionar tarefas a um projeto?', a: 'Abra o projeto clicando no título do card. Na tela de detalhe, role até a seção "Tarefas" e use o campo "Adicionar tarefa..." no final da lista. Pressione Enter para criar.' },
    { q: 'Como favoritar um projeto?', a: 'Clique no ícone de estrela (⭐) em qualquer card de projeto ou na página de detalhe. Projetos favoritados aparecem na seção "FAVORITOS" da barra lateral esquerda.' },
    { q: 'Como funciona o filtro de projetos?', a: 'Use as abas de status (Todos, Em Andamento, Concluídos, etc.) para filtrar por status. Clique em "Filtrar" para opções avançadas: prioridade, categoria e prazo final.' },
    { q: 'Como adicionar documentos e links a um projeto?', a: 'Acesse a seção "Documentos" na barra lateral. Cada grupo de projeto tem um botão "+ Adicionar" para incluir novos links.' },
    { q: 'Como convidar membros para o workspace?', a: 'Cada usuário precisa criar sua própria conta na tela de login. Use a aba "Criar conta" e compartilhe o link do app com sua equipe.' },
    { q: 'Como alterar meu nome ou foto de perfil?', a: 'Acesse "Configurações" na parte inferior da barra lateral. Edite o nome e a URL do avatar e clique em "Salvar alterações".' },
    { q: 'Os dados são seguros?', a: 'Sim. Os dados são armazenados no Supabase (PostgreSQL) com Row Level Security ativado. Apenas usuários autenticados podem acessar o workspace.' }
  ];

  const faqHtml = faqs.map((f, i) => `
    <div class="faq-item" id="faq-${i}">
      <button class="faq-question" data-faq="${i}">${f.q}<i class="ph ph-caret-down"></i></button>
      <div class="faq-answer">${f.a}</div>
    </div>`).join('');

  container.innerHTML = `
    <div class="page-header" style="margin-bottom:24px"><h1>Suporte</h1></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-bottom:32px;">
      <div class="panel-section" style="display:flex;align-items:center;gap:16px;">
        <div style="width:44px;height:44px;background:var(--blue-bg);color:var(--blue-text);border-radius:var(--radius-md);display:flex;align-items:center;justify-content:center;font-size:1.4rem;flex-shrink:0;">
          <i class="ph ph-envelope"></i>
        </div>
        <div>
          <div style="font-weight:700;font-size:0.9rem">E-mail</div>
          <a href="mailto:suporte@agenciadesign.com" style="font-size:0.85rem;color:var(--primary);text-decoration:none;">suporte@agenciadesign.com</a>
        </div>
      </div>
      <div class="panel-section" style="display:flex;align-items:center;gap:16px;">
        <div style="width:44px;height:44px;background:var(--green-bg);color:var(--green-text);border-radius:var(--radius-md);display:flex;align-items:center;justify-content:center;font-size:1.4rem;flex-shrink:0;">
          <i class="ph ph-chat-circle-dots"></i>
        </div>
        <div>
          <div style="font-weight:700;font-size:0.9rem">Feedback</div>
          <div style="font-size:0.85rem;color:var(--text-muted)">Relate problemas ou sugestões</div>
        </div>
      </div>
    </div>
    <div style="margin-bottom:16px;">
      <div style="font-size:1rem;font-weight:700;margin-bottom:16px;">Perguntas Frequentes</div>
      <div class="faq-list" id="faq-list">${faqHtml}</div>
    </div>`;

  document.getElementById('faq-list').addEventListener('click', function (e) {
    const btn = e.target.closest('[data-faq]');
    if (!btn) return;
    const item = document.getElementById('faq-' + btn.dataset.faq);
    const isOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item.open').forEach(el => el.classList.remove('open'));
    if (!isOpen) item.classList.add('open');
  });
};
