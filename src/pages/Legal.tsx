import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { PAGES } from "@shared/pages";
import { useFiloLine } from "@/lib/filoStore";
import { Seo } from "@/components/Seo";

function Doc({ path, children }: { path: "/privacidade" | "/termos"; children: ReactNode }) {
  const { title } = PAGES[path];
  useFiloLine(null);
  return (
    <article className="container pt-12">
      <Seo {...PAGES[path]} path={path} />
      <h1 className="display text-[clamp(3rem,12vw,8rem)]">{title}</h1>
      <div data-perch="0.92" className="mt-12 h-3 bg-ink" aria-hidden />
      <p className="mt-4 text-[15px] text-ink/80">Atualizado em dezembro de 2026.</p>
      <div className="mt-10 max-w-[68ch] space-y-5 text-[18px] leading-relaxed [&_h2]:display [&_h2]:mt-12 [&_h2]:text-3xl [&_h2]:text-ink">{children}</div>
    </article>
  );
}

export function Privacy() {
  return (
    <Doc path="/privacidade">
      <p>O Garimpário é uma loja de demonstração, feita como projeto de portfólio. Mesmo assim, tratamos os dados como se fosse de verdade, seguindo a LGPD.</p>
      <h2>O que guardamos</h2>
      <p>Na conta: nome, e-mail e a senha, que fica guardada só como hash (não dá pra ler de volta). No pedido: nome de quem recebe, telefone e endereço, porque sem isso não tem entrega. Também guardamos a sacola e o histórico de pedidos. Pra barrar quem tenta adivinhar senhas, contamos as tentativas por endereço de rede, sem guardar o endereço em si.</p>
      <h2>Como guardamos</h2>
      <p>Tudo fica num armazenamento privado da Vercel, e os registros de conta, sacola e pedido são criptografados antes de serem gravados. Ninguém além do administrador da loja vê pedidos, e ele vê só o necessário pra separar e enviar.</p>
      <h2>Cookies</h2>
      <p>Usamos um único cookie de sessão, que mantém você logado por até 7 dias. Não tem cookie de propaganda nem rastreamento de terceiros. A sacola de quem ainda não entrou, as favoritas e a escolha de dispensar a Filó ficam só no seu navegador. O que você digita pra entrega fica na aba até fechar o pedido, menos a senha. As fontes do site são servidas por ele mesmo.</p>
      <h2>Pagamento</h2>
      <p>O pagamento é por PIX direto do seu banco. A loja nunca recebe nem guarda dados de cartão ou de conta bancária.</p>
      <h2>Seus direitos</h2>
      <p>Você apaga a conta sozinho em <Link to="/minha-conta" className="underline">Minha conta</Link>: somem o cadastro, a sacola e os pedidos, e o que estava reservado volta pra arara. Só não dá enquanto um pedido pago ainda não foi enviado. Pra ver ou corrigir seus dados, o canal é o repositório público do projeto no GitHub (github.com/gtzall/garimpario).</p>
    </Doc>
  );
}

export function Terms() {
  return (
    <Doc path="/termos">
      <p>Antes de tudo: esta é uma loja de demonstração. As peças são de teste, os pedidos não geram cobrança de verdade e nada é enviado. Não pague nenhum código PIX gerado aqui.</p>
      <h2>Peças únicas</h2>
      <p>Cada peça existe uma vez só. Colocar na sacola não reserva: a peça sai da arara quando o pedido é fechado. Se alguém fechar antes, a sacola avisa.</p>
      <h2>Estado das peças</h2>
      <p>Toda peça é de segunda mão, a não ser que esteja marcada como nunca usada. Defeitos que a gente encontrou vão escritos na descrição.</p>
      <h2>Pagamento e envio</h2>
      <p>O pedido guarda as peças por 2 horas. Sem PIX nesse prazo ele expira e elas voltam pra arara. Cada conta pode ter 2 pedidos e 4 peças esperando pagamento. A conferência é manual, no banco. Um PIX conferido depois do prazo ainda vale se a peça não tiver saído em outro pedido. Depois de pago, o frete é combinado por mensagem e o pedido muda pra enviado.</p>
      <h2>Cancelamento</h2>
      <p>Um pedido sem pagamento pode ser cancelado por você ou pela loja, e as peças voltam pra arara. Pelo Código de Defesa do Consumidor, compra online pode ser desistida em até 7 dias depois do recebimento.</p>
      <h2>Conta</h2>
      <p>Você é responsável pela sua senha. Contas usadas pra abuso podem ser removidas.</p>
    </Doc>
  );
}
