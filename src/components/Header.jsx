import React from 'react';
import {
  Search,
  ShoppingBag,
  User,
  X,
  Gem
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBs } from '../lib/format';

export default function Header() {
  const {
    activeView,
    navigateTo,
    searchQuery,
    setSearchQuery,
    cartCount,
    setCartOpen,
    freeShippingMin,
    settings,
    user
  } = useStore();

  const announcementText =
    settings.announcement_bar ||
    `Envío gratis desde ${formatBs(freeShippingMin)} • Entregas hoy en Santa Cruz por delivery / Yango • Envíos asegurados a toda Bolivia`;

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    if (activeView !== 'shop' && value.trim()) {
      navigateTo('shop');
    }
  };

  return (
    <>
      {/* Barra superior de anuncios */}
      <div className="klr-announcement" role="status">
        <span>✨ {announcementText}</span>
      </div>

      {/* Header principal */}
      <header className="klr-header">
        <div className="klr-container klr-header-inner">
          {/* Logo Kaldirev Joyas */}
          <button
            type="button"
            className="klr-brand"
            onClick={() => navigateTo('shop')}
            aria-label="Ir al inicio de Kaldirev Joyas"
          >
            <span className="klr-brand-mark" aria-hidden="true">
              <Gem size={18} strokeWidth={1.8} />
            </span>
            <span className="klr-brand-text">
              <span className="klr-brand-name">Kaldirev Joyas</span>
              <span className="klr-brand-sub">Plata Ley 925 • Bolivia</span>
            </span>
          </button>

          {/* Enlaces directos Desktop */}
          <nav className="klr-nav-desktop" aria-label="Navegación principal">
            <button
              type="button"
              className={`klr-nav-link ${activeView === 'shop' ? 'is-active' : ''}`}
              onClick={() => navigateTo('shop')}
            >
              Tienda
            </button>
            <button
              type="button"
              className={`klr-nav-link ${activeView === 'orders' ? 'is-active' : ''}`}
              onClick={() => navigateTo('orders')}
            >
              Mis Pedidos
            </button>
            <button
              type="button"
              className={`klr-nav-link ${activeView === 'about' ? 'is-active' : ''}`}
              onClick={() => navigateTo('about')}
            >
              Nosotros
            </button>
          </nav>

          {/* Buscador elegante Desktop */}
          <div className="klr-search-desktop">
            <Search size={17} className="klr-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="klr-search-input"
              placeholder="Buscar anillos, cadenas, aretes, sets..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              aria-label="Buscar joyas"
            />
            {searchQuery && (
              <button
                type="button"
                className="klr-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar búsqueda"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Acciones Desktop & Mobile Cart */}
          <div className="klr-header-actions">
            <button
              type="button"
              className="klr-icon-btn klr-account-btn-desktop"
              onClick={() => navigateTo('account')}
            >
              <User size={17} />
              <span>{user ? 'Mi Cuenta' : 'Mi Cuenta'}</span>
            </button>

            <button
              type="button"
              className="klr-cart-btn"
              onClick={() => setCartOpen(true)}
              aria-label={`Abrir carrito (${cartCount} artículos)`}
            >
              <ShoppingBag size={17} />
              <span>Carrito</span>
              {cartCount > 0 && <span className="klr-cart-badge">{cartCount}</span>}
            </button>
          </div>
        </div>
      </header>

      {/* Buscador tipo cápsula integrado en móvil (solo en tienda) */}
      {activeView === 'shop' && (
        <div className="klr-mobile-search-wrap">
          <div style={{ position: 'relative' }}>
            <Search size={17} className="klr-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="klr-search-input"
              placeholder="Buscar anillos, cadenas, plata 925..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              aria-label="Buscar joyas en celular"
            />
            {searchQuery && (
              <button
                type="button"
                className="klr-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar búsqueda"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
