# Garimpário

Brechó online de moda circular: vitrine de peças, carrinho, área do cliente e painel administrativo para cadastrar produtos.

Site: https://brecho-brown.vercel.app

## Stack

- React 18, TypeScript e Vite
- Tailwind CSS e componentes Radix
- TanStack Query e React Hook Form com Zod
- Supabase: autenticação, PostgreSQL e armazenamento das fotos
- Vitest e Testing Library

## Segurança no banco

As tabelas usam Row Level Security no PostgreSQL. A regra de administrador fica numa função `is_admin()` que consulta a tabela `user_roles`.

| Tabela | Leitura | Escrita |
| --- | --- | --- |
| `products` | pública | só administradores |
| `cart_items` | só o dono (`auth.uid() = user_id`) | só o dono |
| `profiles` | só o dono | só o dono |
| `categories`, `settings` | pública | só administradores |

O bucket `product-images` tem leitura pública e upload restrito a administradores.

## Rodando localmente

```bash
npm install
# ajuste o .env com a URL e a chave pública do seu projeto Supabase
npm run dev
```

Outros comandos: `npm run build`, `npm test`, `npm run lint`.

## Estrutura

```
src/
  pages/         telas (vitrine, produto, carrinho, login, painel)
  components/    componentes de interface
  integrations/  cliente do Supabase
  hooks/ lib/ utils/
supabase/        configuração do projeto
```
