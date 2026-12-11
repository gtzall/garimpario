import type { Category, Product } from "../shared/types.js";

// Test data: every seeded product carries test: true and the UI says so.
// Photos are crops of one flat-lay (public/seed/mesa.jpg), so each item shows the piece itself plus the table it came from.

export const SEED_CATEGORIES: Category[] = [
  { id: "roupas", name: "Roupas" },
  { id: "acessorios", name: "Acessórios" },
  { id: "livros", name: "Livros" },
  { id: "decoracao", name: "Decoração" },
];

type SeedRow = Omit<Product, "id" | "createdAt" | "test" | "images" | "status"> & { photo: string };

const rows: SeedRow[] = [
  { photo: "camisa-vermelha", title: "Camisa de sarja vermelha", description: "Sarja grossa, botão de pressão branco, caimento reto. Cor viva, sem desbotar nas costuras. Tem um fio puxado perto do bolso, discreto.", price: 6900, originalPrice: 22000, condition: "otima", size: "M", brand: "Sem etiqueta", categoryId: "roupas", vibe: "rua", featured: true },
  { photo: "camisa-verde", title: "Camisa verde-bandeira de algodão", description: "Algodão encorpado, manga longa, gola padre. Veio de um lote de fábrica que fechou em Americana.", price: 5500, originalPrice: 18000, condition: "otima", size: "G", brand: "Hering", categoryId: "roupas", vibe: "rua", featured: false },
  { photo: "polo-roxa", title: "Polo roxa de piquet", description: "Piquet macio, gola firme ainda. Um tom de roxo que não se acha mais fácil. Lavada e passada.", price: 4500, originalPrice: 14000, condition: "boa", size: "P", brand: "Lacoste (sem jacaré)", categoryId: "roupas", vibe: "classico", featured: false },
  { photo: "camiseta-laranja", title: "Camiseta laranja de malha grossa", description: "Malha pesada, gola canelada. A cor dos anos 70 sem esforço. Leve marca de uso na barra.", price: 3500, originalPrice: 9000, condition: "marcas", size: "M", brand: "Sem etiqueta", categoryId: "roupas", vibe: "setentinha", featured: true },
  { photo: "blusa-mostarda", title: "Blusa de linho mostarda", description: "Linho com textura aberta, fresca pra verão. Amassa como linho amassa, e fica bonita assim.", price: 7900, originalPrice: 26000, condition: "otima", size: "GG", brand: "Farm", categoryId: "roupas", vibe: "delicado", featured: false },
  { photo: "calca-jeans", title: "Calça jeans de lavagem clara", description: "Jeans 100% algodão, cintura alta, perna reta. Desbotado natural de anos de uso, sem rasgo.", price: 8900, originalPrice: 30000, condition: "boa", size: "40", brand: "Levi's", categoryId: "roupas", vibe: "setentinha", featured: true },
  { photo: "bolsa-carteiro", title: "Bolsa carteiro de couro legítimo", description: "Couro marrom com pátina de verdade, fivelas de latão funcionando. Arranhões no flap, que contam história. Forro inteiro.", price: 18900, originalPrice: 70000, condition: "marcas", size: "Único", brand: "Artesanal", categoryId: "acessorios", vibe: "classico", featured: true },
  { photo: "oculos-aviador", title: "Óculos aviador com armação dourada", description: "Lente marrom sem riscos que atrapalhem, hastes firmes. Não tem grau.", price: 9500, originalPrice: 45000, condition: "otima", size: "Único", brand: "Sem marca visível", categoryId: "acessorios", vibe: "setentinha", featured: false },
  { photo: "relogio", title: "Relógio de pulso analógico, pulseira de couro", description: "Mostrador creme, caixa de aço. Funcionando, trocamos a pilha. A pulseira tem dobra de uso.", price: 14900, originalPrice: 50000, condition: "boa", size: "Único", brand: "Orient", categoryId: "acessorios", vibe: "classico", featured: true },
  { photo: "livros-pilha", title: "Lote de três livros antigos encadernados", description: "Três volumes de capa dura, lombada gasta, páginas amareladas e inteiras. Bom pra estante ou pra ler devagar.", price: 6000, originalPrice: null, condition: "marcas", size: "Lote", brand: "Edições diversas", categoryId: "livros", vibe: "classico", featured: false },
  { photo: "livro-capa-escura", title: "Livro de capa dura escura, edição antiga", description: "Encadernação de pano escuro, costura firme. Dedicatória a lápis na folha de rosto.", price: 3200, originalPrice: null, condition: "marcas", size: "Único", brand: "Sem editora visível", categoryId: "livros", vibe: "classico", featured: false },
  { photo: "livro-capa-clara", title: "Livro de lombada clara, papel jornal", description: "Papel amarelado, cheiro de sebo. Algumas páginas com orelha dobrada, nenhuma solta.", price: 2500, originalPrice: null, condition: "marcas", size: "Único", brand: "Sem editora visível", categoryId: "livros", vibe: "delicado", featured: false },
  { photo: "xicara-azul", title: "Xícara de porcelana pintada à mão", description: "Porcelana fina com pintura azul. Sem trinca nem lasca. Só a xícara, sem pires.", price: 2800, originalPrice: null, condition: "otima", size: "Único", brand: "Sem marca", categoryId: "decoracao", vibe: "delicado", featured: true },
  { photo: "tigela-creme", title: "Tigela de cerâmica creme", description: "Cerâmica esmaltada com pintinhas, boa pra fruta ou pra chave na entrada. Fundo sem lasca.", price: 3900, originalPrice: null, condition: "otima", size: "Único", brand: "Cerâmica de Cunha", categoryId: "decoracao", vibe: "delicado", featured: false },
  { photo: "tigela-creme-funda", title: "Tigela funda de cerâmica", description: "Mesmo esmalte creme, mais funda. Uma lasquinha na borda, de lado, quase não aparece.", price: 3400, originalPrice: null, condition: "marcas", size: "Único", brand: "Cerâmica de Cunha", categoryId: "decoracao", vibe: "rua", featured: false },
];

export function seedProducts(now = new Date()): Product[] {
  return rows
    .map((r, i) => {
      const { photo, ...rest } = r;
      return {
        ...rest,
        id: `teste-${String(i + 1).padStart(2, "0")}`,
        images: [`/seed/${photo}.jpg`, "/seed/mesa.jpg"],
        status: "available",
        createdAt: new Date(now.getTime() - i * 3600_000).toISOString(),
        test: true,
      };
    });
}
