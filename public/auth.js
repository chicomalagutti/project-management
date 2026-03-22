// ============================================================
// MÓDULO DE AUTENTICAÇÃO
// Depende de: config.js (supabase client global)
// ============================================================

const Auth = (() => {

  // Redireciona para login se não houver sessão
  async function requireAuth() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      window.location.href = 'login.html';
    }
    return session;
  }

  // Redireciona para o app se já estiver logado (usado no login.html)
  async function redirectIfLoggedIn() {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      window.location.href = 'index.html';
    }
  }

  // Login com email + senha
  async function signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    return { data, error };
  }

  // Cadastro: cria usuário e perfil (via trigger no banco)
  async function signUp(email, password, name) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name } }
    });
    return { data, error };
  }

  // Logout
  async function signOut() {
    await supabase.auth.signOut();
    window.location.href = 'login.html';
  }

  // Retorna o usuário da sessão atual
  async function getSession() {
    const { data: { session } } = await supabase.auth.getSession();
    return session;
  }

  // Retorna o perfil completo do usuário logado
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

  // Atualiza nome e/ou avatar_url do perfil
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

  // Ouve mudanças de sessão (login/logout)
  function onAuthStateChange(callback) {
    supabase.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
  }

  return { requireAuth, redirectIfLoggedIn, signIn, signUp, signOut, getSession, getCurrentProfile, updateProfile, onAuthStateChange };
})();
