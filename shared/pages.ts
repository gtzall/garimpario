import { CONDITION_LABEL, formatBRL, type Product } from "./types.js";

export const ORIGIN = "https://garimpario-demo.vercel.app";

export interface PageSeo {
  title: string;
  description: string;
  noindex?: boolean;
  /** a path of this site; the drawing of the shop when there is none */
  image?: string;
}

/** Every address that exists, with what a search result or a shared link shows of it. Pieces have their own, below. */
export const PAGES = {
  "/": { title: "Brechó online, uma peça de cada", description: "Brechó online com roupa, acessório, livro e coisa de casa. Uma peça de cada, com defeito anotado e pagamento por PIX." },
  "/arara": { title: "Arara completa", description: "Todas as peças do brechó: roupa, acessório, livro e decoração de segunda mão, uma de cada, com estado e defeitos descritos." },
  "/favoritas": { title: "Favoritas", description: "As peças que você marcou no Garimpário.", noindex: true },
  "/entrar": { title: "Entrar", description: "Entre ou crie sua conta no Garimpário pra fechar e acompanhar pedidos.", noindex: true },
  "/sacola": { title: "Sacola", description: "Sua sacola no Garimpário.", noindex: true },
  "/minha-conta": { title: "Minha conta", description: "Seus pedidos no Garimpário.", noindex: true },
  "/admin": { title: "Administração", description: "Área do administrador.", noindex: true },
  "/privacidade": { title: "Privacidade", description: "Quais dados o Garimpário guarda, por quê e como apagar." },
  "/termos": { title: "Termos de uso", description: "As regras do Garimpário: peças únicas, pagamento por PIX e o que acontece em cada etapa do pedido." },
} satisfies Record<string, PageSeo>;

export const ORDER_PAGE: PageSeo = { title: "Pedido", description: "Detalhes e pagamento do seu pedido.", noindex: true };
export const LOST_PAGE: PageSeo = { title: "Não achamos", description: "Essa página não existe ou a peça já saiu da arara.", noindex: true };

export const pieceSeo = (p: Product): PageSeo => ({
  title: p.title,
  description: `${p.title}. ${CONDITION_LABEL[p.condition]}${p.size && p.size !== "Único" ? `, tamanho ${p.size}` : ""}. ${formatBRL(p.price)} no Garimpário.`,
  image: p.images[0],
});

export const fullTitle = (title: string) => `${title} | Garimpário`;
