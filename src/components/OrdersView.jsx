import React, { useEffect, useState } from 'react';
import { Package, RefreshCw, ShoppingBag, MapPin, Calendar } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBs, ORDER_STATUS_META } from '../lib/format';

export default function OrdersView() {
  const { myOrders, refreshMyOrders, navigateTo } = useStore();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    refreshMyOrders();
  }, []);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refreshMyOrders();
    setRefreshing(false);
  };

  return (
    <section className="klr-container" style={{ padding: '28px 20px 44px' }}>
      <div className="klr-section-head">
        <div>
          <div className="klr-eyebrow">Seguimiento en Tiempo Real</div>
          <h1 className="klr-section-title">Mis Pedidos y Envíos</h1>
        </div>
        <button
          type="button"
          className="klr-btn-secondary"
          onClick={handleRefresh}
          disabled={refreshing}
        >
          <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
          <span>{refreshing ? 'Actualizando...' : 'Actualizar estado'}</span>
        </button>
      </div>

      {myOrders.length === 0 ? (
        <div
          className="klr-admin-card"
          style={{ textAlign: 'center', padding: '48px 20px' }}
        >
          <Package size={40} color="#C8A45D" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif)' }}>
            Aún no tienes pedidos registrados aquí
          </h3>
          <p
            style={{
              margin: '0 0 18px',
              color: 'var(--ink-secondary)',
              fontSize: '0.92rem'
            }}
          >
            Cuando confirmes tu compra por WhatsApp desde el carrito, tu código y
            estado de envío aparecerán automáticamente en esta sección.
          </p>
          <button
            type="button"
            className="klr-btn-primary"
            style={{ width: 'auto', padding: '0 22px' }}
            onClick={() => navigateTo('shop')}
          >
            <ShoppingBag size={16} />
            <span>Ir a la Tienda</span>
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {myOrders.map((order) => {
            const meta =
              ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pendiente;
            const dateStr = order.created_at
              ? new Date(order.created_at).toLocaleDateString('es-BO', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })
              : '';

            return (
              <article key={order.order_code} className="klr-admin-card" style={{ margin: 0 }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 10,
                    paddingBottom: 12,
                    borderBottom: '1px solid var(--border-soft)'
                  }}
                >
                  <div>
                    <strong style={{ fontSize: '1.02rem' }}>{order.order_code}</strong>
                    <div
                      style={{
                        display: 'flex',
                        gap: 14,
                        fontSize: '0.8rem',
                        color: 'var(--ink-muted)',
                        marginTop: 3,
                        flexWrap: 'wrap'
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Calendar size={13} />
                        {dateStr}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <MapPin size={13} />
                        {order.city || 'Santa Cruz'}
                      </span>
                    </div>
                  </div>

                  <span
                    className="klr-badge"
                    style={{ background: meta.bg, color: meta.color }}
                  >
                    {meta.label}
                  </span>
                </div>

                <div style={{ padding: '12px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(order.items || []).map((item, idx) => (
                    <div
                      key={`${order.order_code}-${idx}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        fontSize: '0.88rem'
                      }}
                    >
                      <span>
                        {item.quantity}x {item.name}
                        {item.selectedSize ? ` (${item.selectedSize})` : ''}
                      </span>
                      <strong>{formatBs(item.price_bs * item.quantity)}</strong>
                    </div>
                  ))}
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    paddingTop: 10,
                    borderTop: '1px dashed var(--border-soft)',
                    fontSize: '0.94rem'
                  }}
                >
                  <span style={{ color: 'var(--ink-secondary)' }}>
                    Envío: {Number(order.shipping_bs) === 0 ? 'GRATIS' : formatBs(order.shipping_bs)}
                  </span>
                  <strong style={{ fontSize: '1.06rem' }}>
                    Total: {formatBs(order.total_bs)}
                  </strong>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
