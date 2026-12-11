import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { Link } from "react-router-dom";
import heroImg from "@/assets/hero-brecho.jpg";

const ease = [0.22, 1, 0.36, 1] as const;
const lines = [
  { text: "Roupa boa", className: "" },
  { text: "não morre.", className: "italic text-primary" },
  { text: "Troca de dono.", className: "" },
];

const Hero = () => {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const imgY = useTransform(scrollYProgress, [0, 1], [reduce ? "0%" : "-12%", "0%"]);

  return (
    <section ref={ref} className="relative overflow-hidden">
      <div className="container grid min-h-[calc(100dvh-4rem)] grid-cols-12 content-center gap-x-6 gap-y-10 py-14 lg:py-10">
        <h1 className="col-span-12 self-end font-display font-light leading-[0.9] tracking-[-0.035em] text-[clamp(3.4rem,10vw,9.5rem)] lg:col-span-8 lg:row-start-1">
          {lines.map((l, i) => (
            <span key={l.text} className="block overflow-hidden pb-[0.06em]">
              <motion.span
                className={`block ${l.className}`}
                initial={reduce ? false : { y: "110%" }}
                animate={{ y: 0 }}
                transition={{ duration: 1, delay: 0.1 + i * 0.09, ease }}
              >
                {l.text}
              </motion.span>
            </span>
          ))}
        </h1>

        <figure className="relative col-span-12 sm:col-span-9 sm:col-start-4 lg:col-span-4 lg:col-start-9 lg:row-span-2 lg:row-start-1 lg:self-center">
          <motion.div
            className="aspect-[4/5] overflow-hidden bg-muted"
            initial={reduce ? false : { clipPath: "inset(100% 0 0 0)" }}
            animate={{ clipPath: "inset(0% 0 0 0)" }}
            transition={{ duration: 1.2, delay: 0.25, ease }}
          >
            <motion.img
              src={heroImg}
              alt="Bolsa de couro gasta, relógio de pulso, óculos de sol e uma pilha de camisas coloridas sobre linho cru"
              className="h-[115%] w-full object-cover object-[72%_50%]"
              style={{ y: imgY }}
            />
          </motion.div>
          <motion.figcaption
            initial={reduce ? false : { opacity: 0, rotate: -18, y: 10 }}
            animate={{ opacity: 1, rotate: -7, y: 0 }}
            transition={{ type: "spring", stiffness: 180, damping: 14, delay: 1.1 }}
            className="price-tag absolute -left-3 bottom-8 text-lg sm:-left-8">
            peça única
          </motion.figcaption>
        </figure>

        <motion.div
          className="col-span-12 flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between lg:col-span-7 lg:row-start-2"
          initial={reduce ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.55, ease }}
        >
          <p className="max-w-[34ch] text-lg leading-relaxed text-muted-foreground">
            Brechó online com uma peça de cada. Roupa, acessório, livro e decoração escolhidos à mão, com preço justo.
          </p>
          <div className="flex shrink-0 items-center gap-6">
            <Link to="/produtos" className="btn-ink">Garimpar agora</Link>
            <Link to="/sobre" className="link-underline text-sm">Como funciona</Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
};

export default Hero;
