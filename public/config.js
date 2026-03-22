// ============================================================
// CONFIGURAÇÃO DO SUPABASE
// Substitua os valores abaixo com as credenciais do seu projeto
// Encontre em: https://supabase.com/dashboard → Settings → API
// A anon key é PÚBLICA por design — o RLS protege os dados
// ============================================================

const SUPABASE_URL = 'https://qeeeualcblcndzgohghr.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFlZWV1YWxjYmxjbmR6Z29oZ2hyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxMjAwMDEsImV4cCI6MjA4OTY5NjAwMX0.a7cpX9gphjKdTO2JdsED9UV-Ym_9h-GmxmQJCk5ySwA';

// ============================================================
// CONFIGURAÇÃO DO CLERK
// Encontre em: https://dashboard.clerk.com → seu app → API Keys
// ============================================================

const CLERK_PUBLISHABLE_KEY = 'pk_test_bGFzdGluZy10YXJwb24tODguY2xlcmsuYWNjb3VudHMuZGV2JA';

// Flag: true quando as credenciais reais foram preenchidas
const SUPABASE_CONFIGURED =
  SUPABASE_URL !== 'https://SEU_PROJECT_ID.supabase.co' &&
  !SUPABASE_ANON_KEY.includes('SUA_ANON_KEY_AQUI');

// ============================================================
// CLIENTE SUPABASE com injeção automática do JWT do Clerk
//
// O custom fetch injeta o token do Clerk em cada request ao Supabase,
// permitindo que o RLS use (auth.jwt()->>'sub') para identificar o usuário.
// window.Clerk é lido em runtime (lazy), então funciona mesmo que o Clerk
// ainda não esteja inicializado no momento em que este arquivo é carregado.
// ============================================================

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  global: {
    fetch: async (url, options = {}) => {
      const token = await window.Clerk?.session?.getToken({ template: 'supabase' });
      const headers = new Headers(options?.headers);
      if (token) headers.set('Authorization', `Bearer ${token}`);
      return fetch(url, { ...options, headers });
    }
  }
});
