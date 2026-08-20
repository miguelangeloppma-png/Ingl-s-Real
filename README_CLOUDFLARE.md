# Inglês Real — versão para Cloudflare Pages

Esta versão foi adaptada para implantação externa no Cloudflare Pages como aplicação React/Vite estática.
Ela não depende dos scripts internos do ambiente ChatGPT Sites (`sites-env.sh`, `build-verified.sh`) para compilar.

## Configuração no Cloudflare Pages

- Framework preset: Vite (ou None)
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: `/` (raiz do repositório)
- Node.js: 22

O app usa `localStorage` para progresso e Web Speech API do navegador para áudio. Os 30 volumes ficam em `public/data/` e são copiados para `dist/data/` no build.
