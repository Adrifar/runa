// Entrega ao navegador o endereço público do Supabase (Realtime) definido nas variáveis do Netlify
export default async () => new Response(JSON.stringify({ supabaseUrl: process.env.SUPABASE_URL || null, supabaseAnonKey: process.env.SUPABASE_ANON_KEY || null }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export const config = { path: '/api/config' };
