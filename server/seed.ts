import type { Category, Product } from "../shared/types.js";

// Test data: every seeded product carries test: true and the UI says so.
// The pictures are demo art made for this project. An object is cut out of one still life (public/seed/mesa.jpg),
// which is its second picture. A garment is a drawing (npm run draw:pecas): front, back, and a close-up of what its description says.

export const SEED_CATEGORIES: Category[] = [
  { id: "roupas", name: "Roupas" },
  { id: "acessorios", name: "Acessórios" },
  { id: "livros", name: "Livros" },
  { id: "decoracao", name: "Decoração" },
];

type SeedRow = Omit<Product, "id" | "createdAt" | "test" | "images" | "status"> & { photo: string };

const rows: SeedRow[] = [
  { photo: "camisa-vermelha", title: "Camisa de sarja vermelha", description: "Sarja grossa, botões brancos na frente toda, caimento reto. Cor viva, sem desbotar nas costuras. Tem um fio puxado perto da barra, discreto.", price: 6900, originalPrice: 22000, condition: "otima", size: "M", brand: "Sem etiqueta", categoryId: "roupas", vibe: "rua", featured: true },
  { photo: "camisa-verde", title: "Camisa verde de algodão, gola padre", description: "Algodão encorpado, manga longa, três botões no peito. A cor segura bem a lavagem.", price: 5500, originalPrice: 18000, condition: "otima", size: "G", brand: "Sem etiqueta", categoryId: "roupas", vibe: "rua", featured: false },
  { photo: "polo-roxa", title: "Polo roxa de piquet", description: "Piquet macio, gola firme ainda. Um tom de roxo que não se acha mais fácil. Lavada e passada.", price: 4500, originalPrice: 14000, condition: "boa", size: "P", brand: "Sem etiqueta", categoryId: "roupas", vibe: "classico", featured: false },
  { photo: "camiseta-laranja", title: "Camiseta laranja de malha grossa", description: "Malha pesada, gola canelada. A cor dos anos 70 sem esforço. Leve marca de uso na barra.", price: 3500, originalPrice: 9000, condition: "marcas", size: "M", brand: "Sem etiqueta", categoryId: "roupas", vibe: "setentinha", featured: true },
  { photo: "blusa-mostarda", title: "Blusa de linho mostarda, decote V", description: "Linho com textura aberta, fresca pra verão. Amassa como linho amassa, e fica bonita assim.", price: 7900, originalPrice: 26000, condition: "otima", size: "GG", brand: "Sem etiqueta", categoryId: "roupas", vibe: "delicado", featured: false },
  { photo: "calca-jeans", title: "Calça jeans desbotada", description: "Jeans 100% algodão, cintura alta, perna reta. Desbotado natural de anos de uso, sem rasgo.", price: 8900, originalPrice: 30000, condition: "boa", size: "40", brand: "Sem etiqueta", categoryId: "roupas", vibe: "setentinha", featured: true },
  { photo: "bolsa-carteiro", title: "Bolsa carteiro de couro marrom", description: "Couro marrom com pátina de verdade, fivelas de latão funcionando. Arranhões no flap, que contam história. Forro inteiro.", price: 18900, originalPrice: 70000, condition: "marcas", size: "Único", brand: "Sem etiqueta", categoryId: "acessorios", vibe: "classico", featured: true },
  { photo: "oculos-aviador", title: "Óculos aviador com armação dourada", description: "Lente marrom sem riscos que atrapalhem, hastes firmes. Não tem grau.", price: 9500, originalPrice: 45000, condition: "otima", size: "Único", brand: "Sem marca visível", categoryId: "acessorios", vibe: "setentinha", featured: false },
  { photo: "relogio", title: "Relógio de pulso analógico, pulseira de couro", description: "Mostrador creme, caixa de aço, ponteiros finos. A pulseira tem dobra de uso.", price: 14900, originalPrice: 50000, condition: "boa", size: "Único", brand: "Sem marca visível", categoryId: "acessorios", vibe: "classico", featured: true },
  { photo: "livro-capa-escura", title: "Livro antigo de capa escura", description: "Encadernação de pano escuro, costura firme. Dedicatória a lápis na folha de rosto.", price: 3200, originalPrice: null, condition: "marcas", size: "Único", brand: "Sem editora visível", categoryId: "livros", vibe: "classico", featured: false },
  { photo: "livro-capa-clara", title: "Livro antigo de lombada clara", description: "Papel amarelado, cheiro de sebo. Algumas páginas com orelha dobrada, nenhuma solta.", price: 2500, originalPrice: null, condition: "marcas", size: "Único", brand: "Sem editora visível", categoryId: "livros", vibe: "delicado", featured: false },
  { photo: "xicara-azul", title: "Copinho de porcelana com pintura azul", description: "Porcelana clara com desenho azul-escuro em volta. Sem trinca nem lasca. Não tem alça.", price: 2800, originalPrice: null, condition: "otima", size: "Único", brand: "Sem marca", categoryId: "decoracao", vibe: "delicado", featured: true },
  { photo: "tigela-creme", title: "Tigela de cerâmica creme", description: "Cerâmica esmaltada com pintinhas, boa pra fruta ou pra chave na entrada. Fundo sem lasca.", price: 3900, originalPrice: null, condition: "otima", size: "Único", brand: "Sem marca", categoryId: "decoracao", vibe: "delicado", featured: false },
  { photo: "tigela-creme-funda", title: "Tigela rasa de cerâmica", description: "Esmalte creme com pintinhas, boca larga. Uma lasquinha na borda, de lado, quase não aparece.", price: 3400, originalPrice: null, condition: "marcas", size: "Único", brand: "Sem marca", categoryId: "decoracao", vibe: "rua", featured: false },
];

const STILL_LIFE = "/seed/mesa.jpg";
const picturesOf = (photo: string, categoryId: string) =>
  categoryId === "roupas" ? ["", "-costas", "-detalhe"].map((side) => `/seed/${photo}${side}.jpg`) : [`/seed/${photo}.jpg`, STILL_LIFE];
const GARMENTS = new Map(rows.filter((r) => r.categoryId === "roupas").map((r) => [`/seed/${r.photo}.jpg`, picturesOf(r.photo, r.categoryId)]));

// The first version of this seed put real brands on invented pieces, and stores created back then still hold them.
const FIRST_SEED_BRANDS = new Set(["Hering", "Lacoste (sem jacaré)", "Farm", "Levi's", "Orient", "Cerâmica de Cunha"]);

/**
 * Brings test pieces of older stores up to date; only the exact old values are touched. A test piece is
 * fictional, so it never carries the brand of somebody else, and a garment has its back and close-up instead of the still life.
 */
export function dropRealBrands(products: Product[]): void {
  for (const p of products) {
    if (!p.test) continue;
    if (FIRST_SEED_BRANDS.has(p.brand)) p.brand = "Sem etiqueta";
    if (p.images.length === 2 && p.images[1] === STILL_LIFE) p.images = [...(GARMENTS.get(p.images[0]) ?? p.images)];
  }
}

export function seedProducts(now = new Date()): Product[] {
  return rows
    .map((r, i) => {
      const { photo, ...rest } = r;
      return {
        ...rest,
        id: `teste-${String(i + 1).padStart(2, "0")}`,
        images: picturesOf(photo, r.categoryId),
        status: "available",
        createdAt: new Date(now.getTime() - i * 3600_000).toISOString(),
        test: true,
      };
    });
}
