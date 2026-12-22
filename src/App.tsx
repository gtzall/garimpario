import { lazy, Suspense, useLayoutEffect, useRef } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType, useParams } from "react-router-dom";
import { Toaster } from "sonner";
import Layout from "@/components/Layout";
import { returnToPlace } from "@/lib/travel";
import Home from "./pages/Home";
import Catalog from "./pages/Catalog";
import ProductPage from "./pages/ProductPage";
import NotFound from "./pages/NotFound";

const AuthPage = lazy(() => import("./pages/AuthPage"));
const Favorites = lazy(() => import("./pages/Favorites"));
const CartPage = lazy(() => import("./pages/CartPage"));
const OrderPage = lazy(() => import("./pages/OrderPage"));
const AccountPage = lazy(() => import("./pages/AccountPage"));
const Admin = lazy(() => import("./pages/Admin"));
const Privacy = lazy(() => import("./pages/Legal").then((m) => ({ default: m.Privacy })));
const Terms = lazy(() => import("./pages/Legal").then((m) => ({ default: m.Terms })));

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } });

function ScrollToTop() {
  const { pathname, key } = useLocation();
  const back = useNavigationType() === "POP";
  const last = useRef(pathname);
  useLayoutEffect(() => {
    if (back) returnToPlace();
    // a filter only changes the query: the visitor stays where they are
    else if (pathname !== last.current) window.scrollTo(0, 0);
    last.current = pathname;
  }, [key, pathname, back]);
  return null;
}

function OldProduct() {
  const { id } = useParams();
  return <Navigate to={`/peca/${id}`} replace />;
}

const Fallback = () => <div className="min-h-dvh" aria-busy="true" />;

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter useTransitions={false}>
        <ScrollToTop />
        <Toaster position="bottom-center" mobileOffset={{ bottom: 92 }} toastOptions={{ style: { borderRadius: 6, background: "rgb(246 250 252)", color: "rgb(38 10 28)", border: "2px solid rgb(38 10 28)", fontFamily: "\"Literata Variable\", Georgia, serif", fontSize: 16 } }} />
        <Layout>
          <Suspense fallback={<Fallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/arara" element={<Catalog />} />
              <Route path="/peca/:id" element={<ProductPage />} />
              <Route path="/favoritas" element={<Favorites />} />
              <Route path="/entrar" element={<AuthPage />} />
              <Route path="/sacola" element={<CartPage />} />
              <Route path="/pedido/:id" element={<OrderPage />} />
              <Route path="/minha-conta" element={<AccountPage />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/privacidade" element={<Privacy />} />
              <Route path="/termos" element={<Terms />} />
              {/* old addresses */}
              <Route path="/garimpo" element={<Navigate to="/arara" replace />} />
              <Route path="/produtos" element={<Navigate to="/arara" replace />} />
              <Route path="/produto/:id" element={<OldProduct />} />
              <Route path="/carrinho" element={<Navigate to="/sacola" replace />} />
              <Route path="/auth" element={<Navigate to="/entrar" replace />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </Layout>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
