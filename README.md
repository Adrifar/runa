# Runa · Mesa de RPG (Mindspyre)

Mesa virtual de RPG compatível com a 5ª edição (SRD 5.1, CC BY 4.0): mapas animados, fichas, bestiário, grimório em português, dados 3D e jogo em tempo real.

- `public/`: o jogo (HTML, CSS e JS, sem etapa de build).
- `netlify/functions/config.mjs`: entrega `SUPABASE_URL` e `SUPABASE_ANON_KEY` (variáveis de ambiente do Netlify) para o modo online via Supabase Realtime. Sem elas, o jogo funciona no modo local e solo.
