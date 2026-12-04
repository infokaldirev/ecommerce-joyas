import React, { useState } from 'react';
import {
  X,
  Trash2,
  ShoppingBag,
  MessageCircle,
  Truck,
  Gem,
  MapPin
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { resolveAssetUrl } from '../lib/cloudinary';
import { formatBs } from '../lib/format';

export default function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateCartQty,
    updateCartItemSize,
    removeFromCart,
    cartSubtotal,
    freeShippingMin,
    qualifiesFreeShipping,
    freeShippingRemaining,
    freeShippingProgress,
    shippingCost,
    cartTotal,
    branches,
    selectedBranchId,
    setSelectedBranchId,
    selectedBranch,
    submitWhatsAppOrder
  } = useStore();

  const [submitting, setSubmitting] = useState(false);

  if (!cartOpen) return null;

  const handleCheckoutWhatsApp = async () => {
    if (submitting || cart.length === 0) return;
    setSubmitting(true);
    try {
      const result = await submitWhatsAppOrder();
      if (result?.whatsappUrl) {
        window.open(result.whatsappUrl, '_blank', 'noopener,noreferrer');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="klr-drawer-backdrop"
      onClick={() => setCartOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Tu carrito de compras"
    >
      <aside className="klr-drawer" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="klr-drawer-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <ShoppingBag size={19} color="#9A7B3B" />
            <h3>Tu Carrito ({cart.reduce((a, b) => a + b.quantity, 0)})</h3>
          </div>
          <button
            type="button"
            className="klr-search-clear"
            style={{ position: 'static' }}
            onClick={() => setCartOpen(false)}
            aria-label="Cerrar carrito"
          >
            <X size={21} />
          </button>
        </div>

        {/* Barra de progreso Envío Gratis */}
        <div className="klr-free-ship-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Truck size={16} color={qualifiesFreeShipping ? '#059669' : '#9A7B3B'} />
            {qualifiesFreeShipping ? (
              <strong style={{ color: '#059669' }}>
                ¡Tienes Envío Gratis desbloqueado! 🎉
              </strong>
            ) : (
              <span>
                Te faltan <strong>{formatBs(freeShippingRemaining)}</strong> para{' '}
                <strong>Envío Gratis</strong> (desde {formatBs(freeShippingMin)})
              </span>
            )}
          </div>
          <div className="klr-progress-track">
            <div
              className="klr-progress-fill"
              style={{ width: `${freeShippingProgress}%` }}
            />
          </div>
        </div>

        {/* Lista de joyas */}
        <div className="klr-drawer-items">
          {cart.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '50px 12px' }}>
              <Gem size={40} color="#C8A45D" style={{ margin: '0 auto 12px' }} />
              <h4 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif)' }}>
                Tu carrito está vacío
              </h4>
              <p style={{ margin: '0 0 18px', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                Descubre anillos, cadenas, aretes y sets de regalo en Plata Ley 925.
              </p>
              <button
                type="button"
                className="klr-btn-primary"
                style={{ width: 'auto', padding: '0 22px' }}
                onClick={() => setCartOpen(false)}
              >
                Explorar joyas
              </button>
            </div>
          ) : (
            cart.map((item) => {
              const thumb = item.image
                ? resolveAssetUrl(item.image, { width: 180, quality: 'auto:eco' })
                : '';

              return (
                <div key={item.cartKey} className="klr-cart-item">
                  <div className="klr-cart-thumb">
                    {thumb ? (
                      <img src={thumb} alt={item.name} />
                    ) : (
                      <div className="klr-card-placeholder" style={{ padding: 6 }}>
                        <Gem size={22} />
                      </div>
                    )}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                        alignItems: 'flex-start'
                      }}
                    >
                      <strong
                        style={{
                          fontSize: '0.88rem',
                          lineHeight: 1.3,
                          color: 'var(--ink-primary)'
                        }}
                      >
                        {item.name}
                      </strong>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.cartKey)}
                        aria-label={`Quitar ${item.name}`}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--ink-muted)',
                          padding: 2
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    <div
                      style={{
                        fontSize: '0.78rem',
                        color: 'var(--ink-muted)',
                        marginTop: 2
                      }}
                    >
                      {item.material}
                    </div>

                    {/* Selector de talla directo en el carrito si aplica */}
                    {Array.isArray(item.size_options) && item.size_options.length > 0 && (
                      <div style={{ marginTop: 6 }}>
                        <select
                          aria-label={`Talla para ${item.name}`}
                          value={item.selectedSize || item.size_options[0]}
                          onChange={(e) =>
                            updateCartItemSize(item.cartKey, e.target.value)
                          }
                          style={{
                            height: 28,
                            padding: '0 8px',
                            borderRadius: 6,
                            border: '1px solid var(--border-soft)',
                            fontSize: '0.78rem',
                            background: 'var(--bg-page)'
                          }}
                        >
                          {item.size_options.map((sz) => (
                            <option key={sz} value={sz}>
                              Medida: {sz}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginTop: 9
                      }}
                    >
                      <div className="klr-qty-ctrl">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.cartKey, -1)}
                          aria-label="Disminuir"
                        >
                          −
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.cartKey, 1)}
                          aria-label="Aumentar"
                        >
                          +
                        </button>
                      </div>

                      <strong style={{ fontSize: '0.94rem' }}>
                        {formatBs(item.price_bs * item.quantity)}
                      </strong>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer del carrito: 1 solo botón principal directo a WhatsApp */}
        {cart.length > 0 && (
          <div className="klr-drawer-foot">
            {branches.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 4
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: '0.82rem',
                    color: 'var(--ink-secondary)'
                  }}
                >
                  <MapPin size={14} color="#9A7B3B" />
                  Ciudad de entrega:
                </span>
                <select
                  className="klr-branch-select"
                  value={selectedBranchId || ''}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  aria-label="Ciudad de entrega"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="klr-summary-row">
              <span>Subtotal</span>
              <strong>{formatBs(cartSubtotal)}</strong>
            </div>
            <div className="klr-summary-row">
              <span>Envío ({selectedBranch?.name || 'Santa Cruz'})</span>
              <strong style={{ color: qualifiesFreeShipping ? '#059669' : undefined }}>
                {qualifiesFreeShipping ? 'GRATIS' : formatBs(shippingCost)}
              </strong>
            </div>
            <div className="klr-summary-row total">
              <span>Total</span>
              <span>{formatBs(cartTotal)}</span>
            </div>

            <button
              type="button"
              className="klr-btn-whatsapp"
              disabled={submitting}
              onClick={handleCheckoutWhatsApp}
            >
              <MessageCircle size={19} />
              <span>
                {submitting
                  ? 'Registrando pedido...'
                  : 'Pedir por WhatsApp (Pagar al Recibir / QR)'}
              </span>
            </button>
            <p
              style={{
                margin: 0,
                textAlign: 'center',
                fontSize: '0.74rem',
                color: 'var(--ink-muted)'
              }}
            >
              Sin formularios largos • Coordinamos tu ubicación por Yango o envío asegurado
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
