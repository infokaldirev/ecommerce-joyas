import React from 'react';
import { Store, Package, Sparkles, User, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export default function MobileBottomNav() {
  const { activeView, navigateTo, cartCount, setCartOpen } = useStore();

  return (
    <nav className="klr-mobile-nav" aria-label="Navegación móvil">
      <button
        type="button"
        className={`klr-mobile-nav-btn ${activeView === 'shop' ? 'is-active' : ''}`}
        onClick={() => navigateTo('shop')}
      >
        <Store size={20} />
        <span>Tienda</span>
      </button>

      <button
        type="button"
        className={`klr-mobile-nav-btn ${activeView === 'orders' ? 'is-active' : ''}`}
        onClick={() => navigateTo('orders')}
      >
        <Package size={20} />
        <span>Mis Pedidos</span>
      </button>

      <button
        type="button"
        className={`klr-mobile-nav-btn ${activeView === 'about' ? 'is-active' : ''}`}
        onClick={() => navigateTo('about')}
      >
        <Sparkles size={20} />
        <span>Nosotros</span>
      </button>

      <button
        type="button"
        className={`klr-mobile-nav-btn ${activeView === 'account' ? 'is-active' : ''}`}
        onClick={() => navigateTo('account')}
      >
        <User size={20} />
        <span>Mi Perfil</span>
      </button>

      <button
        type="button"
        className="klr-mobile-nav-btn"
        onClick={() => setCartOpen(true)}
        aria-label={`Carrito con ${cartCount} artículos`}
      >
        <ShoppingBag size={20} />
        {cartCount > 0 && <span className="klr-mobile-cart-dot">{cartCount}</span>}
        <span>Carrito</span>
      </button>
    </nav>
  );
}
