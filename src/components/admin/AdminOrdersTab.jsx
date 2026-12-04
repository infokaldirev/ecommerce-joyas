import React, { useState, useMemo } from 'react';
import {
  Search,
  RefreshCw,
  ArrowRightCircle,
  MessageCircle,
  Eye,
  ShoppingCart,
  AlertCircle
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../context/StoreContext';
import { formatBs, ORDER_STATUS_META } from '../../lib/format';

const NEXT_STATUS = {
  pendiente: { next: 'confirmado', label: 'Confirmar' },
  confirmado: { next: 'en_camino', label: 'Enviar' },
  en_camino: { next: 'entregado', label: 'Entregar' }
};

export default function AdminOrdersTab({ orders, onReloadOrders }) {
  const { showToast } = useStore();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedId, setExpandedId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const counts = useMemo(() => {
    const map = { all: orders.length };
    Object.keys(ORDER_STATUS_META).forEach((k) => {
      map[k] = orders.filter((o) => o.status === k).length;
    });
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (q) {
        const hay = [o.order_code, o.customer_name, o.customer_phone, o.city]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, query, statusFilter]);

  const handleStatusChange = async (orderId, newStatus) => {
    setErrorMsg('');
    const { error } = await supabase
      .from('orders')
      .update({ status: newStatus })
      .eq('id', orderId);

    if (error) {
      setErrorMsg(`Error actualizando estado: ${error.message}`);
      return;
    }
    showToast(`Estado actualizado → ${ORDER_STATUS_META[newStatus]?.label || newStatus}`);
    await onReloadOrders();
  };

  const openCustomerWhatsApp = (order) => {
    const cleanPhone = String(order.customer_phone || '').replace(/[^\d]/g, '');
    if (!cleanPhone) {
      showToast('Este pedido no tiene teléfono guardado en perfil', 'warning');
      return;
    }
    const statusLabel = ORDER_STATUS_META[order.status]?.label || order.status;
    const msg = encodeURIComponent(
      `Hola ${order.customer_name || ''} ✨, te escribimos de *Kaldirev Joyas* respecto a tu pedido *${order.order_code}* (Total: ${formatBs(order.total_bs)}). Estado actual: *${statusLabel}*.`
    );
    window.open(`https://wa.me/${cleanPhone}?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div>
      {/* Pills de estado clicables con contadores */}
      <div className="adm-status-bar">
        <button
          type="button"
          className={`adm-status-pill ${statusFilter === 'all' ? 'is-active' : ''}`}
          onClick={() => setStatusFilter('all')}
        >
          <span>Todos</span>
          <span className="adm-count-dot">{counts.all}</span>
        </button>

        {Object.entries(ORDER_STATUS_META).map(([key, meta]) => (
          <button
            key={key}
            type="button"
            className={`adm-status-pill ${statusFilter === key ? 'is-active' : ''}`}
            onClick={() => setStatusFilter(key)}
          >
            <span>{meta.label}</span>
            <span className="adm-count-dot">{counts[key] || 0}</span>
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="adm-alert adm-alert-danger">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="adm-card">
        <div className="adm-card-header">
          <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 380 }}>
            <Search size={16} className="klr-search-icon" />
            <input
              type="search"
              className="klr-input"
              style={{ paddingLeft: 36, height: 38 }}
              placeholder="Buscar por código KLR-, cliente o ciudad..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="adm-btn adm-btn-outline"
            onClick={onReloadOrders}
          >
            <RefreshCw size={15} />
            <span>Actualizar lista</span>
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="adm-card-body" style={{ textAlign: 'center', padding: 36, color: '#64748B' }}>
            <ShoppingCart size={32} color="#CBD5E1" style={{ margin: '0 auto 10px' }} />
            No hay pedidos en esta categoría todavía.
          </div>
        ) : (
          <div className="klr-table-wrap">
            <table className="klr-table">
              <thead>
                <tr>
                  <th>Código / Fecha</th>
                  <th>Cliente / Ciudad</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th style={{ textAlign: 'right' }}>Acción Rápida</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((order) => {
                  const isExpanded = expandedId === order.id;
                  const nextAction = NEXT_STATUS[order.status];
                  const meta =
                    ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pendiente;

                  return (
                    <React.Fragment key={order.id}>
                      <tr>
                        <td>
                          <strong>{order.order_code}</strong>
                          <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                            {order.created_at
                              ? new Date(order.created_at).toLocaleDateString('es-BO', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })
                              : '-'}
                          </div>
                        </td>
                        <td>
                          <strong>{order.customer_name || 'Cliente WhatsApp'}</strong>
                          <div style={{ fontSize: '0.76rem', color: '#64748B' }}>
                            {order.city || 'Santa Cruz'}
                            {order.customer_phone ? ` • ${order.customer_phone}` : ''}
                          </div>
                        </td>
                        <td>
                          <strong>{formatBs(order.total_bs)}</strong>
                          <div style={{ fontSize: '0.74rem', color: '#64748B' }}>
                            {(order.items || []).length} ítem(s)
                          </div>
                        </td>
                        <td>
                          <select
                            className="klr-select"
                            style={{
                              minWidth: 132,
                              padding: '5px 8px',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              background: meta.bg,
                              color: meta.color,
                              borderColor: 'transparent'
                            }}
                            value={order.status}
                            onChange={(e) => handleStatusChange(order.id, e.target.value)}
                          >
                            {Object.entries(ORDER_STATUS_META).map(([k, m]) => (
                              <option key={k} value={k}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                            {nextAction && (
                              <button
                                type="button"
                                className="adm-btn adm-btn-sm adm-btn-success"
                                onClick={() => handleStatusChange(order.id, nextAction.next)}
                              >
                                <ArrowRightCircle size={14} />
                                <span>{nextAction.label}</span>
                              </button>
                            )}
                            {order.customer_phone && (
                              <button
                                type="button"
                                className="adm-btn adm-btn-icon adm-btn-success-soft"
                                title="Escribir al cliente por WhatsApp"
                                onClick={() => openCustomerWhatsApp(order)}
                              >
                                <MessageCircle size={15} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="adm-btn adm-btn-sm adm-btn-outline"
                              onClick={() => setExpandedId(isExpanded ? null : order.id)}
                            >
                              <Eye size={14} />
                              <span>{isExpanded ? 'Ocultar' : 'Detalle'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr>
                          <td colSpan={5} style={{ background: '#F8FAFC' }}>
                            <div style={{ padding: '8px 6px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                              <strong style={{ fontSize: '0.84rem' }}>Joyas del pedido:</strong>
                              {(order.items || []).map((item, idx) => (
                                <div key={idx} style={{ fontSize: '0.85rem' }}>
                                  • <strong>{item.quantity}x</strong> {item.name}
                                  {item.selectedSize ? ` — Medida: ${item.selectedSize}` : ''} ({formatBs(item.price_bs)} c/u)
                                </div>
                              ))}
                              <div style={{ fontSize: '0.82rem', color: '#475569', marginTop: 4 }}>
                                Subtotal: {formatBs(order.subtotal_bs)} • Envío:{' '}
                                {Number(order.shipping_bs) === 0
                                  ? 'GRATIS'
                                  : formatBs(order.shipping_bs)}{' '}
                                • Total: <strong>{formatBs(order.total_bs)}</strong>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
