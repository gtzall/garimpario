import type { ReactNode } from "react";
import { Seo } from "@/components/Seo";

function Doc({ title, path, description, children }: { title: string; path: string; description: string; children: ReactNode }) {
  return (
    <article className="container max-w-3xl pt-12">
      <Seo title={title} description={description} path={path} />
      <h1 className="display text-6xl md:text-8xl">{title}</h1>
      <p className="mt-4 text-[14px] text-ink/60">Atualizado em dezembro de 2026.</p>
      <div className="mt-10 space-y-6 text-[17px] leading-relaxed text-ink/85 [&_h2]:display [&_h2]:mt-12 [&_h2]:text-3xl [&_h2]:text-ink">{children}</div>
    </article>
  );
}

export function Privacy() {
  return (
    <Doc title="Privacidade" path="/privacidade" description="Quais dados o Garimpário guarda, por quê e como apagar.">
      <p>O Garimpário é uma loja de demonstração, feita como projeto de portfólio. Mesmo assim, tratamos os dados como se fosse de verdade, seguindo a LGPD.</p>
      <h2>O que guardamos</h2>
      <p>Na conta: nome, e-mail e a senha, que fica guardada só como hash (não dá pra ler de volta). No pedido: nome de quem recebe, telefone e endereço, porque sem isso não tem entrega. Também guardamos a sacola e o histórico de pedidos.</p>
      <h2>Como guardamos</h2>
      <p>Tudo fica num armazenamento privado da Vercel, e os registros de conta, sacola e pedido são criptografados antes de serem gravados. Ninguém além do administrador da loja vê pedidos, e ele vê só o necessário pra separar e enviar.</p>
      <h2>Cookies</h2>
      <p>Usamos um único cookie de sessão, que mantém você logado por até 7 dias. Não tem cookie de propaganda nem rastreamento de terceiros. As respostas do garimpo guiado ficam só no seu navegador.</p>
      <h2>Pagamento</h2>
      <p>O pagamento é por PIX direto do seu banco. A loja nunca recebe nem guarda dados de cartão ou de conta bancária.</p>
      <h2>Seus direitos</h2>
      <p>Você pode pedir pra ver, corrigir ou apagar seus dados. Como é um projeto de portfólio, o canal é o repositório público do projeto no GitHub (github.com/gtzall/garimpario).</p>
    </Doc>
  );
}

export function Terms() {
  return (
    <Doc title="Termos de uso" path="/termos" description="As regras do Garimpário: peças únicas, pagamento por PIX e o que acontece em cada etapa do pedido.">
      <p>Antes de tudo: esta é uma loja de demonstração. As peças são de teste, os pedidos não geram cobrança de verdade e nada é enviado. Não pague nenhum código PIX gerado aqui.</p>
      <h2>Peças únicas</h2>
      <p>Cada peça existe uma vez só. Colocar na sacola não reserva: a peça sai da arara quando o pedido é fechado. Se alguém fechar antes, ela some da sua sacola e avisamos.</p>
      <h2>Estado das peças</h2>
      <p>Toda peça é de segunda mão, a não ser que esteja marcada como nunca usada. Defeitos que a gente encontrou vão escritos na descrição. O preço riscado é uma estimativa de quanto custaria uma peça parecida nova.</p>
      <h2>Pagamento e envio</h2>
      <p>O pedido fica aguardando até o PIX cair. A conferência é manual, no banco, e pode levar algumas horas. Depois de pago, o frete é combinado por mensagem e o pedido muda pra enviado.</p>
      <h2>Cancelamento</h2>
      <p>Um pedido sem pagamento pode ser cancelado pela loja, e as peças voltam pra arara. Pelo Código de Defesa do Consumidor, compra online pode ser desistida em até 7 dias depois do recebimento.</p>
      <h2>Conta</h2>
      <p>Você é responsável pela sua senha. Contas usadas pra abuso podem ser removidas.</p>
    </Doc>
  );
}
