// ============================================================
// CONFIGURAÇÃO DO SUPABASE
// Substitua os valores abaixo com as credenciais do seu projeto
// Encontre em: https://supabase.com/dashboard → Settings → API
// A anon key é PÚBLICA por design — o RLS protege os dados
// ============================================================

const SUPABASE_URL = 'https://qeeeualcblcndzgohghr.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFlZWV1YWxjYmxjbmR6Z29oZ2hyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQxMjAwMDEsImV4cCI6MjA4OTY5NjAwMX0.a7cpX9gphjKdTO2JdsED9UV-Ym_9h-GmxmQJCk5ySwA';

// Flag: true quando as credenciais reais foram preenchidas
const SUPABASE_CONFIGURED =
  SUPABASE_URL !== 'https://SEU_PROJECT_ID.supabase.co' &&
  !SUPABASE_ANON_KEY.includes('SUA_ANON_KEY_AQUI');

// Instância global do cliente Supabase (carregada via CDN)
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
