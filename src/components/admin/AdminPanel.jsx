import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  LayoutDashboard,
  Gem,
  Image as ImageIcon,
  ShoppingCart,
  MapPin,
  Settings,
  Lock,
  LogOut,
  ExternalLink,
  AlertTriangle,
  Menu,
  X,
  TrendingUp,
  Clock,
  CheckCircle2,
  Receipt,
  PlusCircle,
  RefreshCw,
  ArrowRight,
  PackagePlus,
  Sparkles
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../context/StoreContext';
import { formatBs, ORDER_STATUS_META } from '../../lib/format';
import AdminCatalogTab from './AdminCatalogTab';
import AdminBannersTab from './AdminBannersTab';
import AdminOrdersTab from './AdminOrdersTab';
import AdminBranchesTab from './AdminBranchesTab';
import AdminContentTab from './AdminContentTab';
import '../../styles/admin.css';

const ADMIN_SESSION_KEY = 'kaldirev_admin_unlocked_v1';

const TAB_META = {
  stats: {
    title: 'Panel de Control',
    subtitle: 'Resumen general de ventas, pedidos activos y alertas de stock'
  },
  catalog: {
    title: 'Catálogo de Joyas y Sets',
    subtitle: 'Administra piezas, fotos/videos en Cloudinary, precios y categorías'
  },
  banners: {
    title: 'Banners de Portada',
    subtitle: 'Sube portadas horizontales (PC) y verticales (Celular) arrastrando archivos'
  },
  orders: {
    title: 'Pedidos y Despachos',
    subtitle: 'Controla estados en 1 clic y contacta al cliente por WhatsApp'
  },
  branches: {
    title: 'Sucursales e Inventario',
    subtitle: 'Ajusta tarifas de envío y stock rápido por ciudad'
  },
  content: {
    title: 'Opiniones, FAQs y Configuración',
    subtitle: 'WhatsApp oficial, envío gratis, anuncios, opiniones y preguntas frecuentes'
  }
};

export default function AdminPanel() {
  const {
    products,
    combos,
    banners,
    branches,
    settings,
    fetchStoreData,
    navigateTo,
    showToast
  } = useStore();

  const [unlocked, setUnlocked] = useState(
    () => sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true'
  );
  const [passwordInput, setPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState('stats');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickOpenProductModal, setQuickOpenProductModal] = useState(0);

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [restockingId, setRestockingId] = useState(null);

  const loadOrders = useCallback(async () => {
    if (!supabase) return;
    setOrdersLoading(true);
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) {
      setOrders(data);
    }
    setOrdersLoading(false);
  }, []);

  useEffect(() => {
    if (unlocked) {
      loadOrders();
    }
  }, [unlocked, loadOrders]);

  const handleUnlock = (e) => {
    e.preventDefault();
    const expected = settings.admin_password || 'kaldirev2025';
    if (passwordInput.trim() === expected) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
      setUnlocked(true);
      setAuthError('');
      showToast('Bienvenido al Panel Administrador');
    } else {
      setAuthError('Contraseña incorrecta. Verifica e intenta de nuevo.');
    }
  };

  const handleLogoutAdmin = () => {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setUnlocked(false);
    setPasswordInput('');
    navigateTo('shop');
  };

  const selectTab = (tabId) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  const handleQuickNewProduct = () => {
    setActiveTab('catalog');
    setMobileMenuOpen(false);
    setQuickOpenProductModal((n) => n + 1);
  };

  // Reposición rápida +5 unidades en la sucursal principal (Santa Cruz)
  const handleQuickRestock = async (product) => {
    if (!supabase || branches.length === 0) return;
    setRestockingId(product.id);
    try {
      const mainBranch =
        branches.find((b) => b.name.toLowerCase().includes('santa cruz')) ||
        branches[0];
      const currentQty = Number(product.stockByBranch?.[mainBranch.id] || 0);
      const { error } = await supabase.from('product_stock').upsert(
        {
          product_id: product.id,
          branch_id: mainBranch.id,
          stock: currentQty + 5
        },
        { onConflict: 'product_id,branch_id' }
      );
      if (error) {
        showToast(`Error al reponer stock: ${error.message}`, 'warning');
      } else {
        showToast(`+5 unidades agregadas a "${product.name}" (${mainBranch.name})`);
        await fetchStoreData({ silent: true });
      }
    } finally {
      setRestockingId(null);
    }
  };

  // Estadísticas KPI
  const kpis = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'cancelado');
    const totalSales = validOrders.reduce(
      (acc, o) => acc + Number(o.total_bs || 0),
      0
    );
    const pendingCount = orders.filter(
      (o) =>
        o.status === 'pendiente' ||
        o.status === 'confirmado' ||
        o.status === 'en_camino'
    ).length;
    const completedCount = orders.filter((o) => o.status === 'entregado').length;
    const avgTicket =
      validOrders.length > 0 ? totalSales / validOrders.length : 0;
    const lowStockProducts = products.filter((p) => p.totalStock <= 3);

    return {
      totalSales,
      pendingCount,
      completedCount,
      avgTicket,
      lowStockProducts,
      recentOrders: orders.slice(0, 5)
    };
  }, [orders, products]);

  // Pantalla de acceso privado
  if (!unlocked) {
    return (
      <div
        className="adm-layout"
        style={{
          display: 'grid',
          placeItems: 'center',
          padding: 20,
          background: 'linear-gradient(135deg, #0B1F3A 0%, #153E75 100%)'
        }}
      >
        <form
          onSubmit={handleUnlock}
          className="adm-card"
          style={{ width: '100%', maxWidth: 420, margin: 0 }}
        >
          <div className="adm-card-body" style={{ padding: 30 }}>
            <div style={{ textAlign: 'center', marginBottom: 22 }}>
              <div
                className="adm-brand-icon"
                style={{ width: 54, height: 54, margin: '0 auto 14px', borderRadius: 16 }}
              >
                <Lock size={24} />
              </div>
              <h2
                style={{
                  margin: '0 0 6px',
                  fontFamily: 'var(--font-serif)',
                  fontSize: '1.5rem'
                }}
              >
                Kaldirev Joyas Admin
              </h2>
              <p style={{ margin: 0, fontSize: '0.86rem', color: '#64748B' }}>
                Acceso privado para gestionar catálogo, banners, stock y pedidos.
              </p>
            </div>

            <div className="klr-field" style={{ marginBottom: 14 }}>
              <label>Contraseña maestra</label>
              <input
                type="password"
                className="klr-input"
                placeholder="Ingresa tu clave..."
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                autoFocus
                required
              />
            </div>

            {authError && (
              <div className="adm-alert adm-alert-danger" style={{ padding: '9px 12px' }}>
                <AlertTriangle size={16} />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              className="adm-btn adm-btn-primary"
              style={{ width: '100%', height: 44, marginBottom: 10 }}
            >
              <Lock size={16} />
              <span>Ingresar al Panel</span>
            </button>

            <button
              type="button"
              className="adm-btn adm-btn-outline"
              style={{ width: '100%', height: 42 }}
              onClick={() => navigateTo('shop')}
            >
              <ExternalLink size={15} />
              <span>Volver a la tienda</span>
            </button>
          </div>
        </form>
      </div>
    );
  }

  const currentMeta = TAB_META[activeTab] || TAB_META.stats;

  return (
    <div className="adm-layout">
      {/* Backdrop móvil para cerrar sidebar */}
      {mobileMenuOpen && (
        <div
          className="adm-sidebar-backdrop"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* SIDEBAR LATERAL ESTILO DASHBOARD */}
      <aside className={`adm-sidebar ${mobileMenuOpen ? 'is-open' : ''}`}>
        <div className="adm-sidebar-brand">
          <div className="adm-brand-icon">
            <Gem size={20} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="adm-brand-title">Kaldirev Joyas</div>
            <div className="adm-brand-sub">Admin Inteligente</div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="adm-menu-toggle"
            style={{
              background: 'rgba(255,255,255,0.08)',
              borderColor: 'rgba(255,255,255,0.16)',
              color: '#FFF',
              width: 32,
              height: 32
            }}
            aria-label="Cerrar menú"
          >
            <X size={17} />
          </button>
        </div>

        <nav className="adm-nav-list" aria-label="Menú administrador">
          <div className="adm-nav-group-label">Resumen</div>
          <button
            type="button"
            className={`adm-nav-item ${activeTab === 'stats' ? 'is-active' : ''}`}
            onClick={() => selectTab('stats')}
          >
            <span className="adm-nav-item-left">
              <LayoutDashboard size={18} />
              <span>Estadísticas</span>
            </span>
          </button>

          <div className="adm-nav-group-label">Tienda y Diseño</div>
          <button
            type="button"
            className={`adm-nav-item ${activeTab === 'catalog' ? 'is-active' : ''}`}
            onClick={() => selectTab('catalog')}
          >
            <span className="adm-nav-item-left">
              <Gem size={18} />
              <span>Catálogo y Sets</span>
            </span>
            <span className="adm-nav-pill">{products.length + combos.length}</span>
          </button>

          <button
            type="button"
            className={`adm-nav-item ${activeTab === 'banners' ? 'is-active' : ''}`}
            onClick={() => selectTab('banners')}
          >
            <span className="adm-nav-item-left">
              <ImageIcon size={18} />
              <span>Banners Portada</span>
            </span>
            <span className="adm-nav-pill is-gold">{banners.length}</span>
          </button>

          <div className="adm-nav-group-label">Operación Diaria</div>
          <button
            type="button"
            className={`adm-nav-item ${activeTab === 'orders' ? 'is-active' : ''}`}
            onClick={() => selectTab('orders')}
          >
            <span className="adm-nav-item-left">
              <ShoppingCart size={18} />
              <span>Pedidos</span>
            </span>
            {kpis.pendingCount > 0 ? (
              <span className="adm-nav-pill is-alert">{kpis.pendingCount}</span>
            ) : (
              <span className="adm-nav-pill">{orders.length}</span>
            )}
          </button>

          <button
            type="button"
            className={`adm-nav-item ${activeTab === 'branches' ? 'is-active' : ''}`}
            onClick={() => selectTab('branches')}
          >
            <span className="adm-nav-item-left">
              <MapPin size={18} />
              <span>Sucursales &amp; Stock</span>
            </span>
            {kpis.lowStockProducts.length > 0 && (
              <span className="adm-nav-pill is-alert">
                {kpis.lowStockProducts.length}
              </span>
            )}
          </button>

          <div className="adm-nav-group-label">Ajustes</div>
          <button
            type="button"
            className={`adm-nav-item ${activeTab === 'content' ? 'is-active' : ''}`}
            onClick={() => selectTab('content')}
          >
            <span className="adm-nav-item-left">
              <Settings size={18} />
              <span>Opiniones, FAQs y Config</span>
            </span>
          </button>
        </nav>

        <div className="adm-sidebar-foot">
          <button
            type="button"
            className="adm-foot-btn"
            onClick={() => navigateTo('shop')}
          >
            <ExternalLink size={15} />
            <span>Ver Tienda en Vivo</span>
          </button>
          <button
            type="button"
            className="adm-foot-btn danger"
            onClick={handleLogoutAdmin}
          >
            <LogOut size={15} />
            <span>Cerrar Sesión Admin</span>
          </button>
        </div>
      </aside>

      {/* ÁREA PRINCIPAL */}
      <div className="adm-main">
        {/* TOPBAR CONTEXTUAL */}
        <header className="adm-topbar">
          <div className="adm-topbar-left">
            <button
              type="button"
              className="adm-menu-toggle"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="adm-page-title">{currentMeta.title}</h1>
              <p className="adm-page-subtitle">{currentMeta.subtitle}</p>
            </div>
          </div>

          <div className="adm-topbar-actions">
            <button
              type="button"
              className="adm-btn adm-btn-outline"
              onClick={async () => {
                await Promise.all([fetchStoreData({ silent: true }), loadOrders()]);
                showToast('Datos sincronizados con Supabase ✓');
              }}
            >
              <RefreshCw size={15} className={ordersLoading ? 'spin' : ''} />
              <span>Sincronizar</span>
            </button>

            <button
              type="button"
              className="adm-btn adm-btn-gold"
              onClick={handleQuickNewProduct}
            >
              <PlusCircle size={16} />
              <span>Nueva Joya</span>
            </button>
          </div>
        </header>

        {/* CONTENIDO ACTIVO */}
        <main className="adm-content">
          {/* ============ PESTAÑA 1: DASHBOARD INTELIGENTE ============ */}
          {activeTab === 'stats' && (
            <>
              {/* Tarjetas KPI con íconos en color */}
              <div className="adm-kpi-grid">
                <div className="adm-kpi">
                  <div className="adm-kpi-icon emerald">
                    <TrendingUp size={22} />
                  </div>
                  <div>
                    <div className="adm-kpi-label">Ventas Activas</div>
                    <div className="adm-kpi-value">{formatBs(kpis.totalSales)}</div>
                    <div className="adm-kpi-hint">Sin incluir cancelados</div>
                  </div>
                </div>

                <div className="adm-kpi">
                  <div className="adm-kpi-icon amber">
                    <Clock size={22} />
                  </div>
                  <div>
                    <div className="adm-kpi-label">Por Atender</div>
                    <div className="adm-kpi-value">{kpis.pendingCount}</div>
                    <div className="adm-kpi-hint">Pendientes / en camino</div>
                  </div>
                </div>

                <div className="adm-kpi">
                  <div className="adm-kpi-icon blue">
                    <CheckCircle2 size={22} />
                  </div>
                  <div>
                    <div className="adm-kpi-label">Entregados</div>
                    <div className="adm-kpi-value">{kpis.completedCount}</div>
                    <div className="adm-kpi-hint">Pedidos completados</div>
                  </div>
                </div>

                <div className="adm-kpi">
                  <div className="adm-kpi-icon gold">
                    <Receipt size={22} />
                  </div>
                  <div>
                    <div className="adm-kpi-label">Ticket Promedio</div>
                    <div className="adm-kpi-value">{formatBs(kpis.avgTicket)}</div>
                    <div className="adm-kpi-hint">{products.length} joyas publicadas</div>
                  </div>
                </div>
              </div>

              {/* Accesos Rápidos 1 Clic */}
              <div className="adm-quick-grid">
                <button
                  type="button"
                  className="adm-quick-btn"
                  onClick={handleQuickNewProduct}
                >
                  <div className="adm-kpi-icon gold" style={{ width: 42, height: 42 }}>
                    <PlusCircle size={20} />
                  </div>
                  <div>
                    <strong style={{ display: 'block', fontSize: '0.9rem' }}>
                      Subir Nueva Joya
                    </strong>
                    <span style={{ fontSize: '0.76rem', color: '#64748B' }}>
                      Con fotos/video y tallas
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  className="adm-quick-btn"
                  onClick={() => selectTab('banners')}
                >
                  <div className="adm-kpi-icon blue" style={{ width: 42, height: 42 }}>
                    <ImageIcon size={20} />
                  </div>
                  <div>
                    <strong style={{ display: 'block', fontSize: '0.9rem' }}>
                      Subir Banner Portada
                    </strong>
                    <span style={{ fontSize: '0.76rem', color: '#64748B' }}>
                      PC + Celular Cloudinary
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  className="adm-quick-btn"
                  onClick={() => selectTab('orders')}
                >
                  <div className="adm-kpi-icon emerald" style={{ width: 42, height: 42 }}>
                    <ShoppingCart size={20} />
                  </div>
                  <div>
                    <strong style={{ display: 'block', fontSize: '0.9rem' }}>
                      Gestionar Pedidos
                    </strong>
                    <span style={{ fontSize: '0.76rem', color: '#64748B' }}>
                      Cambiar estado + WhatsApp
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  className="adm-quick-btn"
                  onClick={() => selectTab('branches')}
                >
                  <div className="adm-kpi-icon crimson" style={{ width: 42, height: 42 }}>
                    <PackagePlus size={20} />
                  </div>
                  <div>
                    <strong style={{ display: 'block', fontSize: '0.9rem' }}>
                      Controlar Inventario
                    </strong>
                    <span style={{ fontSize: '0.76rem', color: '#64748B' }}>
                      SCZ, La Paz, Cochabamba
                    </span>
                  </div>
                </button>
              </div>

              {/* 2 Columnas: Últimos Pedidos + Alertas de Stock con Reposición en 1 Clic */}
              <div className="adm-grid-2">
                <div className="adm-card">
                  <div className="adm-card-header">
                    <h3 className="adm-card-title">
                      <ShoppingCart size={17} color="#0F766E" />
                      Últimos Pedidos
                    </h3>
                    <button
                      type="button"
                      className="adm-btn adm-btn-sm adm-btn-outline"
                      onClick={() => selectTab('orders')}
                    >
                      Ver todos <ArrowRight size={13} />
                    </button>
                  </div>
                  <div className="adm-card-body">
                    {kpis.recentOrders.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: '24px 8px', color: '#64748B', fontSize: '0.88rem' }}>
                        <Sparkles size={26} color="#C8A45D" style={{ margin: '0 auto 8px' }} />
                        Aún no hay pedidos registrados. En cuanto un cliente pida por WhatsApp aparecerá aquí al instante.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {kpis.recentOrders.map((o) => {
                          const meta =
                            ORDER_STATUS_META[o.status] || ORDER_STATUS_META.pendiente;
                          return (
                            <div
                              key={o.id}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 10,
                                padding: '10px 12px',
                                borderRadius: 10,
                                background: '#F8FAFC',
                                border: '1px solid #E2E8F0'
                              }}
                            >
                              <div>
                                <strong style={{ fontSize: '0.88rem' }}>{o.order_code}</strong>
                                <div style={{ fontSize: '0.76rem', color: '#64748B' }}>
                                  {o.customer_name || 'Cliente WhatsApp'} • {o.city || 'Santa Cruz'}
                                </div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                <strong style={{ fontSize: '0.88rem' }}>{formatBs(o.total_bs)}</strong>
                                <span
                                  className="klr-badge"
                                  style={{ background: meta.bg, color: meta.color }}
                                >
                                  {meta.label}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div className="adm-card">
                  <div className="adm-card-header">
                    <h3 className="adm-card-title">
                      <AlertTriangle size={17} color="#BE123C" />
                      Alertas de Bajo Stock ({kpis.lowStockProducts.length})
                    </h3>
                    <button
                      type="button"
                      className="adm-btn adm-btn-sm adm-btn-outline"
                      onClick={() => selectTab('branches')}
                    >
                      Ver matriz <ArrowRight size={13} />
                    </button>
                  </div>
                  <div className="adm-card-body">
                    {kpis.lowStockProducts.length === 0 ? (
                      <div className="adm-alert adm-alert-success" style={{ margin: 0 }}>
                        <CheckCircle2 size={18} />
                        <span>¡Excelente! Todas tus joyas tienen stock saludable (más de 3 unidades).</span>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {kpis.lowStockProducts.map((p) => (
                          <div
                            key={p.id}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 10,
                              padding: '10px 12px',
                              borderRadius: 10,
                              background: '#FFF1F2',
                              border: '1px solid #FECDD3'
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <strong style={{ display: 'block', fontSize: '0.86rem' }}>
                                {p.name}
                              </strong>
                              <span style={{ fontSize: '0.75rem', color: '#9F1239' }}>
                                Quedan {p.totalStock} und. en total
                              </span>
                            </div>
                            <button
                              type="button"
                              className="adm-btn adm-btn-sm adm-btn-success"
                              disabled={restockingId === p.id}
                              onClick={() => handleQuickRestock(p)}
                            >
                              <PackagePlus size={14} />
                              <span>
                                {restockingId === p.id ? 'Sumando...' : '+5 stock'}
                              </span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ============ PESTAÑA 2: CATÁLOGO ============ */}
          {activeTab === 'catalog' && (
            <AdminCatalogTab quickOpenTrigger={quickOpenProductModal} />
          )}

          {/* ============ PESTAÑA 3: BANNERS ============ */}
          {activeTab === 'banners' && <AdminBannersTab />}

          {/* ============ PESTAÑA 4: PEDIDOS ============ */}
          {activeTab === 'orders' && (
            <AdminOrdersTab orders={orders} onReloadOrders={loadOrders} />
          )}

          {/* ============ PESTAÑA 5: SUCURSALES & STOCK ============ */}
          {activeTab === 'branches' && <AdminBranchesTab />}

          {/* ============ PESTAÑA 6: OPINIONES, FAQS & CONFIG ============ */}
          {activeTab === 'content' && <AdminContentTab />}
        </main>
      </div>
    </div>
  );
}
