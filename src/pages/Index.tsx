import Header from "@/components/Header";
import Hero from "@/components/Hero";
import CategorySection from "@/components/CategorySection";
import FeaturedProducts from "@/components/FeaturedProducts";
import ValueProps from "@/components/ValueProps";
import Footer from "@/components/Footer";

const Index = () => {
  return (
    <>
      <Header />
      <main id="conteudo">
        <Hero />
        <CategorySection />
        <FeaturedProducts />
        <ValueProps />
      </main>
      <Footer />
    </>
  );
};

export default Index;
