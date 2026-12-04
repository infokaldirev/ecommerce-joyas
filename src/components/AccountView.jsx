import React, { useState } from 'react';
import {
  Package,
  Store,
  Sparkles,
  Bell,
  LogOut,
  Mail,
  Chrome,
  ShoppingBag,
  CheckCircle2
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBs, ORDER_STATUS_META } from '../lib/format';

/**
 * Vista "Mi Cuenta / Perfil" (klr-account-*)
 * Panel ejecutivo sin formularios pesados:
 * - Tarjeta de identidad a la izquierda
 * - Resumen de Mis Pedidos y Envíos, accesos rápidos a Nosotros y Tienda,
 *   notificaciones y login opcional con Google / correo.
 * - NUNCA muestra botones ni referencias al Panel Administrador.
 */
export default function AccountView() {
  const {
    user,
    profile,
    authLoading,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    myOrders,
    navigateTo,
    setCartOpen,
    cartCount,
    showToast
  } = useStore();

  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [authError, setAuthError] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  const displayName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Cliente Invitado';

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!email.trim() || !password.trim()) {
      setAuthError('Ingresa tu correo y contraseña.');
      return;
    }

    const res =
      authMode === 'login'
        ? await signInWithEmail(email.trim(), password)
        : await signUpWithEmail(email.trim(), password, fullName.trim());

    if (res?.error) {
      setAuthError(res.error.message);
    } else {
      showToast(
        authMode === 'login'
          ? '¡Bienvenido(a) a Kaldirev Joyas!'
          : 'Cuenta creada. Revisa tu correo si se requiere confirmación.'
      );
      setShowEmailForm(false);
      setPassword('');
    }
  };

  const recentOrders = myOrders.slice(0, 3);

  return (
    <section className="klr-account-wrap klr-container">
      <div className="klr-section-head">
        <div>
          <div className="klr-eyebrow">Espacio Personal</div>
          <h1 className="klr-section-title">Mi Cuenta</h1>
        </div>
      </div>

      <div className="klr-account-grid">
        {/* Izquierda: Tarjeta de Identidad */}
        <aside className="klr-account-identity">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="klr-account-avatar">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={displayName}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                initials || 'KJ'
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <strong style={{ display: 'block', fontSize: '1.08rem' }}>
                {displayName}
              </strong>
              <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                {user?.email || 'Compra rápida sin registro obligatorio'}
              </span>
            </div>
          </div>

          <div
            style={{
              padding: '12px 14px',
              background: 'var(--bg-page)',
              borderRadius: '10px',
              border: '1px solid var(--border-soft)',
              fontSize: '0.84rem',
              display: 'flex',
              justifyContent: 'space-between'
            }}
          >
            <span style={{ color: 'var(--ink-secondary)' }}>Pedidos realizados</span>
            <strong>{myOrders.length}</strong>
          </div>

          {user ? (
            <button
              type="button"
              className="klr-btn-secondary"
              onClick={signOut}
            >
              <LogOut size={16} />
              <span>Cerrar sesión</span>
            </button>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.82rem',
                  color: 'var(--ink-secondary)'
                }}
              >
                Opcional: inicia sesión para sincronizar tus pedidos en cualquier
                dispositivo.
              </p>

              <button
                type="button"
                className="klr-btn-primary"
                disabled={authLoading}
                onClick={async () => {
                  const res = await signInWithGoogle();
                  if (res?.error) setAuthError(res.error.message);
                }}
              >
                <Chrome size={16} />
                <span>Continuar con Google</span>
              </button>

              <button
                type="button"
                className="klr-btn-secondary"
                onClick={() => setShowEmailForm((s) => !s)}
              >
                <Mail size={16} />
                <span>{showEmailForm ? 'Ocultar acceso con correo' : 'Ingresar con correo'}</span>
              </button>

              {showEmailForm && (
                <form
                  onSubmit={handleEmailSubmit}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    marginTop: 6,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border-soft)'
                  }}
                >
                  {authMode === 'register' && (
                    <input
                      type="text"
                      className="klr-input"
                      placeholder="Nombre completo"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  )}
                  <input
                    type="email"
                    className="klr-input"
                    placeholder="tu@correo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <input
                    type="password"
                    className="klr-input"
                    placeholder="Contraseña"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  {authError && (
                    <span style={{ color: 'var(--crimson)', fontSize: '0.8rem' }}>
                      {authError}
                    </span>
                  )}
                  <button
                    type="submit"
                    className="klr-btn-primary"
                    disabled={authLoading}
                  >
                    {authMode === 'login' ? 'Entrar' : 'Crear cuenta'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAuthMode((m) => (m === 'login' ? 'register' : 'login'))
                    }
                    style={{
                      background: 'none',
                      border: 'none',
                      fontSize: '0.8rem',
                      color: 'var(--gold-dark)',
                      fontWeight: 600
                    }}
                  >
                    {authMode === 'login'
                      ? '¿Nuevo aquí? Crear cuenta rápida'
                      : '¿Ya tienes cuenta? Iniciar sesión'}
                  </button>
                </form>
              )}
            </div>
          )}
        </aside>

        {/* Derecha: Panel Ejecutivo */}
        <div className="klr-account-panel">
          {/* Accesos rápidos */}
          <div className="klr-account-card">
            <h3 style={{ margin: '0 0 12px', fontFamily: 'var(--font-serif)', fontSize: '1.18rem' }}>
              Accesos Rápidos
            </h3>
            <div className="klr-account-shortcuts">
              <button
                type="button"
                className="klr-shortcut-btn"
                onClick={() => navigateTo('shop')}
              >
                <Store size={20} color="#9A7B3B" />
                <strong>Ir a la Tienda</strong>
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                  Anillos, cadenas y sets
                </span>
              </button>

              <button
                type="button"
                className="klr-shortcut-btn"
                onClick={() => navigateTo('orders')}
              >
                <Package size={20} color="#0F766E" />
                <strong>Mis Pedidos</strong>
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                  Estado de tus envíos
                </span>
              </button>

              <button
                type="button"
                className="klr-shortcut-btn"
                onClick={() => navigateTo('about')}
              >
                <Sparkles size={20} color="#9A7B3B" />
                <strong>Nosotros</strong>
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                  Garantía Plata Ley 925
                </span>
              </button>

              <button
                type="button"
                className="klr-shortcut-btn"
                onClick={() => setCartOpen(true)}
              >
                <ShoppingBag size={20} color="#141519" />
                <strong>Mi Carrito ({cartCount})</strong>
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                  Finalizar por WhatsApp
                </span>
              </button>
            </div>
          </div>

          {/* Resumen de Mis Pedidos y Envíos */}
          <div className="klr-account-card">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12
              }}
            >
              <h3 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.18rem' }}>
                Mis Pedidos y Envíos Recientes
              </h3>
              {myOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => navigateTo('orders')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--gold-dark)',
                    fontWeight: 600,
                    fontSize: '0.84rem'
                  }}
                >
                  Ver todos →
                </button>
              )}
            </div>

            {recentOrders.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
                Todavía no has realizado pedidos. Agrega tus piezas favoritas al
                carrito y pídelas en segundos por WhatsApp.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {recentOrders.map((o) => {
                  const meta =
                    ORDER_STATUS_META[o.status] || ORDER_STATUS_META.pendiente;
                  return (
                    <div
                      key={o.order_code}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: 'var(--bg-page)',
                        border: '1px solid var(--border-soft)',
                        gap: 10,
                        flexWrap: 'wrap'
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: '0.9rem' }}>{o.order_code}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                          {o.city || 'Santa Cruz'} • {(o.items || []).length} ítem(s)
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <strong>{formatBs(o.total_bs)}</strong>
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

          {/* Notificaciones */}
          <div
            className="klr-account-card"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 14
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Bell size={20} color="#9A7B3B" />
              <div>
                <strong style={{ display: 'block', fontSize: '0.92rem' }}>
                  Notificaciones de novedades y envíos
                </strong>
                <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  Avisos sobre nuevas colecciones en Plata Ley 925 y ofertas
                </span>
              </div>
            </div>
            <button
              type="button"
              className={notificationsEnabled ? 'klr-btn-primary' : 'klr-btn-secondary'}
              style={{ width: 'auto', padding: '0 14px', minHeight: 36 }}
              onClick={() => {
                setNotificationsEnabled((n) => !n);
                showToast(
                  notificationsEnabled
                    ? 'Notificaciones pausadas'
                    : 'Notificaciones activadas'
                );
              }}
            >
              {notificationsEnabled ? (
                <>
                  <CheckCircle2 size={15} /> Activas
                </>
              ) : (
                'Activar'
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
