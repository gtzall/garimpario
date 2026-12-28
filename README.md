# Garimpário

Brechó online de demonstração (projeto de portfólio): arara com peças únicas, sacola por usuário, pedido pago por PIX com peças reservadas por 2 horas, e um bastidor para o administrador. A Filó, a menina que mora no armário e conhece cada peça, é a anfitriã: espia por cima das bordas da página, se abaixa atrás de uma e aparece em outra, comenta o que está na tela e some com um toque.

Site: https://garimpario-demo.vercel.app

## Stack

- React 18, TypeScript, Vite, Tailwind, TanStack Query
- three.js para os tecidos da arara, a peça na mão e a lâmpada, em um chunk separado, pedido depois da primeira pintura
- Portas, etiqueta, recibo, carimbo e Filó em CSS 3D, SVG e canvas, com molas próprias em um único relógio de animação
- Uma função Vercel em `api/index.ts` (assinatura `fetch`) que roteia toda a API de `server/app.ts`
- Vercel Blob privado como banco chave/valor; contas, sacolas, pedidos e admin são criptografados com AES-256-GCM antes do upload
- Vitest

## Rodando localmente

```bash
npm install
npm run dev        # http://localhost:5181, a API roda no mesmo servidor
npm run verify     # typecheck, lint, testes e build
npm run test:overlap  # Edge/Chrome de verdade: a Filó não cobre peça, preço, link nem botão
npm run preview    # o build final com os cabeçalhos de segurança de vercel.json
```

Sem `BLOB_READ_WRITE_TOKEN`, a API grava em `.data/` (ignorado pelo git). O catálogo de teste é criado sozinho na primeira requisição. A primeira visita a `/admin` cria o único administrador; depois disso a tela de criação fecha. Em produção ela só abre com a variável `ADMIN_SETUP_CODE` configurada, e pede esse código. `VITE_STORE_CONTACT` é o contato da loja; vazia, nenhuma página promete um.

## Comprar

A sacola enche sem conta. O fechamento abre a conta no mesmo formulário e guarda na aba o que foi digitado, menos a senha. O pedido mostra quando cada coisa aconteceu e o código de rastreio, se a loja informar.

Cada peça tem a sua lista de defeitos. As figurinhas do caderno, em Minha conta, vêm de coisas que aconteceram de verdade (`src/lib/stickers.ts`): não valem pontos nem vencem.

## Como a reserva funciona

Sacola não reserva. Fechar o pedido guarda as peças por 2 horas; sem PIX confirmado, elas voltam para a arara. Cada conta pode ter no máximo 2 pedidos em aberto e 4 peças guardadas. Quem marca o pedido como pago é o administrador, depois de conferir o banco.

## Movimento

- `src/lib/clock.ts` é o único `requestAnimationFrame` do site; para quando nada se mexe.
- `src/lib/moments.ts` guarda os tempos, em ms, de cada cena: abertura, sacola, fala da Filó, recibo e carimbo.
- Sem WebGL, com economia de dados, em aparelho fraco ou com renderização por software, as peças ficam nos recortes em SVG.
- Com `prefers-reduced-motion`, nada balança, voa ou abre. A lâmpada continua ligando e desligando a luz da loja.
- A corrente da lâmpada, a peça em 3D e a lanterna funcionam com arraste, toque e teclado.

## Imagens e fontes

- `public/seed/mesa.jpg` é a única foto do projeto. Já estava no repositório (commit f1d6614), parece gerada por IA e não tem origem nem licença registradas. Troque antes de qualquer uso comercial.
- Bolsa, óculos, relógio, livros e louças são recortes dessa foto, com os contornos de `src/lib/cutouts.ts`.
- As seis roupas são desenhos, não fotos: frente, costas e um detalhe de cada, feitos por `scripts/pecas/` com as silhuetas de `src/lib/garments.ts`. `npm run draw:pecas` desenha todas de novo; `npm run draw:pecas -- calca-jeans` só uma.
- A Filó (`src/filo/`, desenhada à mão em curvas SVG), os ícones, o favicon e a imagem de compartilhamento foram desenhados para o projeto.
- Caprasimo, Literata e Courier Prime vêm do pacote `@fontsource` (licença SIL Open Font) e são servidas pelo próprio site.

## Estrutura

```
api/index.ts       entrada da função na Vercel
server/            rotas, criptografia, store (Blob ou .data/), seed
shared/            tipos, total da sacola, gerador do PIX copia e cola
src/pages/         telas
src/components/    layout, card, recortes das peças, portas, lâmpada, lanterna, recibo, Filó, ícones
src/lib/           estado, física e tempos das animações, filtros, API do cliente
src/filo/          a Filó: desenho, poses, mistura de poses e o boneco que pinta o SVG
src/three/         cenas 3D: arara de tecido, peça na mão, lâmpada
```
