// ============================================================
// MÓDULO DE AUTENTICAÇÃO — Clerk
// Depende de: config.js (supabase client global, CLERK_PUBLISHABLE_KEY)
//             Clerk JS CDN (window.Clerk) — carregado antes deste arquivo
//
// Interface pública idêntica à versão anterior (Supabase Auth):
//   requireAuth, redirectIfLoggedIn, signIn, signUp, signOut,
//   getSession, getCurrentProfile, updateProfile, onAuthStateChange
// ============================================================

const Auth = (() => {

  // Inicia o carregamento do Clerk imediatamente quando auth.js é executado.
  // CLERK_PUBLISHABLE_KEY é definida em config.js, carregado antes deste arquivo.
  // window.Clerk.load() é idempotente — seguro chamar mesmo se já inicializado.
  const _clerkReady = window.Clerk.load({ publishableKey: CLERK_PUBLISHABLE_KEY });

  // Aguarda o Clerk estar pronto e retorna a instância global
  async function _clerk() {
    await _clerkReady;
    return window.Clerk;
  }

  // Sincroniza (upsert) o perfil do usuário Clerk na tabela profiles do Supabase.
  // Chamado após login/signup e no requireAuth, garantindo que o perfil exista
  // mesmo para usuários criados antes da migração ou em outros dispositivos.
  async function _syncProfile(clerkUser) {
    if (!clerkUser) return;
    await supabase.from('profiles').upsert({
      id: clerkUser.id,
      name: clerkUser.fullName || clerkUser.firstName || 'Usuário',
      avatar_url: clerkUser.imageUrl || null
    }, { onConflict: 'id' });
  }

  // ============================================================
  // GUARDS DE NAVEGAÇÃO
  // ============================================================

  // Redireciona para login se não houver usuário autenticado no Clerk
  async function requireAuth() {
    const c = await _clerk();
    if (!c.user) {
      window.location.href = 'login.html';
      return null;
    }
    await _syncProfile(c.user);
    return c.session;
  }

  // Redireciona para o app se já estiver logado (usado no login.html)
  async function redirectIfLoggedIn() {
    const c = await _clerk();
    if (c.user) window.location.href = 'index.html';
  }

  // ============================================================
  // LOGIN / CADASTRO / LOGOUT
  // ============================================================

  // Login com email + senha via Clerk
  async function signIn(email, password) {
    try {
      const c = await _clerk();
      const result = await c.client.signIn.create({
        identifier: email,
        password,
        strategy: 'password'
      });
      if (result.status === 'complete') {
        await c.setActive({ session: result.createdSessionId });
        await _syncProfile(c.user);
        return { data: result, error: null };
      }
      return { data: null, error: { message: 'Falha no login. Tente novamente.' } };
    } catch (err) {
      return { data: null, error: { message: err.errors?.[0]?.message || err.message } };
    }
  }

  // Cadastro: cria usuário no Clerk e sincroniza perfil no Supabase
  async function signUp(email, password, name) {
    try {
      const c = await _clerk();
      const firstName = name?.split(' ')[0] || name || '';
      const lastName = name?.split(' ').slice(1).join(' ') || '';
      const result = await c.client.signUp.create({
        emailAddress: email,
        password,
        firstName,
        lastName
      });
      if (result.status === 'complete') {
        await c.setActive({ session: result.createdSessionId });
        await _syncProfile(c.user);
        // Retorna { data: { session: result } } para compatibilidade com login.html:
        // o código verifica data?.session para redirecionar imediatamente
        return { data: { session: result }, error: null };
      }
      // Email verification required: session ainda não existe
      return { data: { session: null }, error: null };
    } catch (err) {
      return { data: null, error: { message: err.errors?.[0]?.message || err.message } };
    }
  }

  // Logout via Clerk e redireciona para login
  async function signOut() {
    const c = await _clerk();
    await c.signOut();
    window.location.href = 'login.html';
  }

  // ============================================================
  // SESSÃO E PERFIL
  // ============================================================

  // Retorna objeto com shape compatível com o código anterior:
  // { user: { id: string, email: string } } ou null
  async function getSession() {
    const c = await _clerk();
    if (!c.user) return null;
    return {
      user: {
        id: c.user.id,
        email: c.user.primaryEmailAddress?.emailAddress || ''
      }
    };
  }

  // Retorna o perfil completo do usuário logado (tabela profiles no Supabase)
  async function getCurrentProfile() {
    const session = await getSession();
    if (!session) return null;
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single();
    if (error) { console.error('Erro ao buscar perfil:', error); return null; }
    return data;
  }

  // Atualiza nome e/ou avatar_url do perfil no Supabase
  async function updateProfile({ name, avatar_url }) {
    const session = await getSession();
    if (!session) return { error: { message: 'Não autenticado' } };
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (avatar_url !== undefined) updates.avatar_url = avatar_url;
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', session.user.id)
      .select()
      .single();
    return { data, error };
  }

  // Stub de compatibilidade — não utilizado em nenhuma view do projeto.
  // Para ouvir mudanças de sessão com Clerk, use: window.Clerk.addListener(callback)
  function onAuthStateChange(callback) {
    console.warn('Auth.onAuthStateChange: não implementado com Clerk. Use window.Clerk.addListener()');
  }

  return {
    requireAuth, redirectIfLoggedIn,
    signIn, signUp, signOut,
    getSession, getCurrentProfile, updateProfile,
    onAuthStateChange
  };
})();
