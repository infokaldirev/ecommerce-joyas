import React from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { StoreProvider, useStore } from './context/StoreContext';
import Header from './components/Header';
import HeroBannerCarousel from './components/HeroBannerCarousel';
import CatalogSection from './components/CatalogSection';
import ComboSection from './components/ComboSection';
import TestimonialsAndFaq from './components/TestimonialsAndFaq';
import ProductDetailModal from './components/ProductDetailModal';
import ComboDetailModal from './components/ComboDetailModal';
import CartDrawer from './components/CartDrawer';
import AboutView from './components/AboutView';
import OrdersView from './components/OrdersView';
import AccountView from './components/AccountView';
import MobileBottomNav from './components/MobileBottomNav';
import Footer from './components/Footer';
import AdminPanel from './components/admin/AdminPanel';

function StoreShell() {
  const { activeView, toast, storeError } = useStore();

  // Vista privada de Administración (#admin)
  if (activeView === 'admin') {
    return (
      <>
        <AdminPanel />
        {toast && (
          <div className="klr-toast" role="status">
            {toast.type === 'warning' ? (
              <AlertCircle size={17} color="#FBBF24" />
            ) : (
              <CheckCircle2 size={17} color="#34D399" />
            )}
            <span>{toast.message}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="klr-app-shell">
      <Header />

      <main className="klr-main">
        {storeError && activeView === 'shop' && (
          <div className="klr-container" style={{ marginTop: 12 }}>
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 10,
                background: '#FFF7ED',
                border: '1px solid #FED7AA',
                color: '#9A3412',
                fontSize: '0.84rem'
              }}
            >
              Aviso de conexión con catálogo: {storeError}. Asegúrate de haber
              ejecutado <code>supabase/schema_inicial.sql</code> en tu proyecto Supabase.
            </div>
          </div>
        )}

        {activeView === 'shop' && (
          <>
            <HeroBannerCarousel />
            <CatalogSection />
            <ComboSection />
            <TestimonialsAndFaq />
          </>
        )}

        {activeView === 'about' && <AboutView />}
        {activeView === 'orders' && <OrdersView />}
        {activeView === 'account' && <AccountView />}
      </main>

      <Footer />
      <MobileBottomNav />

      {/* Modales y Panel Lateral de Carrito */}
      <ProductDetailModal />
      <ComboDetailModal />
      <CartDrawer />

      {/* Toast Feedback */}
      {toast && (
        <div className="klr-toast" role="status">
          {toast.type === 'warning' ? (
            <AlertCircle size={17} color="#FBBF24" />
          ) : (
            <CheckCircle2 size={17} color="#34D399" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <StoreShell />
    </StoreProvider>
  );
}
