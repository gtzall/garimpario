import { lazy, Suspense, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { Toaster } from "sonner";
import Layout from "@/components/Layout";
import Home from "./pages/Home";
import Catalog from "./pages/Catalog";
import ProductPage from "./pages/ProductPage";
import NotFound from "./pages/NotFound";

const Garimpo = lazy(() => import("./pages/Garimpo"));
const AuthPage = lazy(() => import("./pages/AuthPage"));
const CartPage = lazy(() => import("./pages/CartPage"));
const OrderPage = lazy(() => import("./pages/OrderPage"));
const AccountPage = lazy(() => import("./pages/AccountPage"));
const Admin = lazy(() => import("./pages/Admin"));
const Privacy = lazy(() => import("./pages/Legal").then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import("./pages/Legal").then((m) => ({ default: m.Terms })));

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } });

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function OldProduct() {
  const { id } = useParams();
  return <Navigate to={`/peca/${id}`} replace />;
}

const Fallback = () => <div className="min-h-[60dvh]" aria-busy="true" />;

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ScrollToTop />
        <Toaster position="bottom-center" toastOptions={{ style: { borderRadius: 2, background: "hsl(40 38% 95%)", color: "hsl(24 16% 10%)", border: "1px solid hsl(24 16% 10% / .2)" } }} />
        <Suspense fallback={<Fallback />}>
          <Routes>
            <Route path="/garimpo" element={<Garimpo />} />
            <Route
              path="*"
              element={
                <Layout>
                  <Suspense fallback={<Fallback />}>
                    <Routes>
                      <Route path="/" element={<Home />} />
                      <Route path="/arara" element={<Catalog />} />
                      <Route path="/peca/:id" element={<ProductPage />} />
                      <Route path="/entrar" element={<AuthPage />} />
                      <Route path="/sacola" element={<CartPage />} />
                      <Route path="/pedido/:id" element={<OrderPage />} />
                      <Route path="/minha-conta" element={<AccountPage />} />
                      <Route path="/admin" element={<Admin />} />
                      <Route path="/privacidade" element={<Privacy />} />
                      <Route path="/termos" element={<Terms />} />
                      {/* old v1 addresses */}
                      <Route path="/produtos" element={<Navigate to="/arara" replace />} />
                      <Route path="/produto/:id" element={<OldProduct />} />
                      <Route path="/carrinho" element={<Navigate to="/sacola" replace />} />
                      <Route path="/auth" element={<Navigate to="/entrar" replace />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </Suspense>
                </Layout>
              }
            />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
