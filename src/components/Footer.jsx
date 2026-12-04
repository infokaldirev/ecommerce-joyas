import React from 'react';
import { useStore } from '../context/StoreContext';
import { formatBs } from '../lib/format';

/**
 * Footer elegante de Kaldirev Joyas.
 * Sin botones ni enlaces al panel administrador y sin botón flotante de WhatsApp.
 */
export default function Footer() {
  const { navigateTo, freeShippingMin } = useStore();

  return (
    <footer className="klr-footer">
      <div className="klr-container">
        <div className="klr-footer-grid">
          <div>
            <h4>Kaldirev Joyas</h4>
            <p>
              Joyería especializada en Plata Ley 925 garantizada, enchapado fino y
              sets de regalo listos para emocionar. Revisamos cada pieza antes del
              despacho y enviamos con total seguridad a los 9 departamentos de
              Bolivia.
            </p>
          </div>

          <div>
            <h4>Navegación</h4>
            <ul>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('shop')}
                  style={{ background: 'none', border: 'none', padding: 0, color: '#CBD5E1' }}
                >
                  Catálogo de Joyas
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('orders')}
                  style={{ background: 'none', border: 'none', padding: 0, color: '#CBD5E1' }}
                >
                  Mis Pedidos
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('about')}
                  style={{ background: 'none', border: 'none', padding: 0, color: '#CBD5E1' }}
                >
                  Sobre Nosotros
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('account')}
                  style={{ background: 'none', border: 'none', padding: 0, color: '#CBD5E1' }}
                >
                  Mi Cuenta
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4>Envíos y Garantía</h4>
            <ul>
              <li>✓ Plata Ley 925 con sello de autenticidad</li>
              <li>✓ Envío gratis en compras desde {formatBs(freeShippingMin)}</li>
              <li>✓ Entregas hoy en Santa Cruz (Delivery / Yango)</li>
              <li>✓ Pago al recibir o mediante QR Simple</li>
            </ul>
          </div>
        </div>

        <div className="klr-footer-bottom">
          <span>© {new Date().getFullYear()} Kaldirev Joyas — Bolivia. Todos los derechos reservados.</span>
          <span>Santa Cruz • La Paz • Cochabamba • Envíos a los 9 departamentos</span>
        </div>
      </div>
    </footer>
  );
}
