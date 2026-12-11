# Garimpário

Brechó online de demonstração (projeto de portfólio): arara com peças únicas, sacola por usuário, pedido pago por PIX, garimpo guiado em formato de vídeo e um bastidor para o administrador.

Site: https://brecho-brown.vercel.app

## Stack

- React 18, TypeScript, Vite, Tailwind, framer-motion, TanStack Query
- three.js com @react-three/fiber (etiqueta 3D da home, carregada sob demanda)
- Uma função Vercel em `api/index.ts` (assinatura `fetch`) que roteia toda a API de `server/app.ts`
- Vercel Blob privado como banco chave/valor; contas, sacolas, pedidos e admin são criptografados com AES-256-GCM antes do upload
- Vitest

## Rodando localmente

```bash
npm install
npm run dev        # http://localhost:5181, a API roda no mesmo servidor
npm run verify     # typecheck, lint, testes e build
```

Sem `BLOB_READ_WRITE_TOKEN`, a API grava em `.data/` (ignorado pelo git). O catálogo de teste é criado sozinho na primeira requisição. A primeira visita a `/admin` cria o único administrador; depois disso a tela de criação fecha.

## Estrutura

```
api/index.ts       entrada da função na Vercel
server/            rotas, criptografia, store (Blob ou .data/), seed
shared/            tipos, total da sacola, gerador do PIX copia e cola
src/pages/         telas
src/components/    layout, card, etiqueta 3D, ícones
```
