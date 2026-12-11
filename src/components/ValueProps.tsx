const items = [
  {
    lead: "Escolhido peça por peça.",
    text: "Nada entra no site sem passar pela mão de alguém. Se tem defeito, a gente fala na descrição.",
  },
  {
    lead: "Uma de cada.",
    text: "Quando alguém compra, a peça sai do site. Não tem reposição, então se gostou não deixa pra depois.",
  },
  {
    lead: "Preço de brechó.",
    text: "O valor leva em conta estado e marca. Quando existe preço de loja, ele aparece riscado do lado.",
  },
];

const ValueProps = () => (
  <section aria-labelledby="como-title" className="container py-24 md:py-36">
    <div className="grid grid-cols-12 gap-x-6 gap-y-14">
      <h2
        id="como-title"
        className="col-span-12 font-display text-[clamp(2.4rem,5.5vw,4.5rem)] font-light leading-[1.02] tracking-[-0.025em] lg:col-span-6"
      >
        Comprar usado é escolher o que <em className="text-primary">já existe.</em>
      </h2>
      <dl className="col-span-12 space-y-10 lg:col-span-5 lg:col-start-8 lg:pt-3">
        {items.map((it) => (
          <div key={it.lead} className="border-t border-foreground/15 pt-5">
            <dt className="font-display text-xl">{it.lead}</dt>
            <dd className="mt-2 max-w-[44ch] text-muted-foreground">{it.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  </section>
);

export default ValueProps;
