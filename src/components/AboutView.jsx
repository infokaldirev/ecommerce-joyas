import React from 'react';
import {
  ShieldCheck,
  Gift,
  Truck,
  Sparkles,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatBs } from '../lib/format';

/**
 * Vista "Nosotros" (klr-about-*)
 * Diseño editorial en 2 columnas en PC y apilado limpio en celular.
 */
export default function AboutView() {
  const { navigateTo, freeShippingMin } = useStore();

  return (
    <section className="klr-about-wrap klr-container">
      {/* Bloque Editorial 2 Columnas */}
      <div className="klr-about-hero">
        <div>
          <div className="klr-eyebrow">Nuestra Historia y Estándar</div>
          <h1 className="klr-about-title">
            Joyería auténtica en Plata Ley 925 pensada para durar toda la vida.
          </h1>
          <p className="klr-about-lead">
            En <strong>Kaldirev Joyas</strong> creemos que una buena joya no debe
            ser inaccesible ni incierta. Seleccionamos y revisamos pieza por pieza
            cada anillo, cadena, pulsera, arete y set de regalo para que recibas
            brillo real, acabado fino y una presentación impecable desde el primer
            momento.
          </p>
          <button
            type="button"
            className="klr-btn-primary"
            style={{ width: 'auto', padding: '0 22px' }}
            onClick={() => navigateTo('shop')}
          >
            <span>Explorar colección</span>
            <ArrowRight size={16} />
          </button>
        </div>

        <div className="klr-about-seal-card">
          <div className="klr-eyebrow" style={{ color: 'var(--gold-accent)' }}>
            Garantía Kaldirev Bolivia
          </div>
          <h3
            style={{
              margin: 0,
              fontFamily: 'var(--font-serif)',
              fontSize: '1.4rem',
              lineHeight: 1.25
            }}
          >
            Cada pieza pasa por un control manual antes de salir a tus manos.
          </h3>
          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              fontSize: '0.88rem',
              color: '#E2E8F0'
            }}
          >
            <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={16} color="#C8A45D" />
              <span>Plata Ley 925 verificada con sello de pureza</span>
            </li>
            <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={16} color="#C8A45D" />
              <span>Revisión de broches, engastes y brillo espejo</span>
            </li>
            <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={16} color="#C8A45D" />
              <span>Estuche protector y empaque listo para regalar</span>
            </li>
            <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={16} color="#C8A45D" />
              <span>Envío gratis desde {formatBs(freeShippingMin)}</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Pilares de Valor (2 Columnas PC / 1 Columna Celular) */}
      <div className="klr-about-pillars">
        <article className="klr-about-card">
          <div className="klr-about-icon">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif)', fontSize: '1.15rem' }}>
              Autenticidad Plata Ley 925
            </h3>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
              Trabajamos con Plata Ley 925 hipoalergénica y acabados en baño de
              rodio o enchapado fino claramente especificados en cada ficha.
            </p>
          </div>
        </article>

        <article className="klr-about-card">
          <div className="klr-about-icon">
            <Sparkles size={22} />
          </div>
          <div>
            <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif)', fontSize: '1.15rem' }}>
              Inspección Pieza por Pieza
            </h3>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
              Antes de cada envío verificamos tallas, cierre de argollas, sujeción
              de zirconias y pulido final para garantizar tu tranquilidad.
            </p>
          </div>
        </article>

        <article className="klr-about-card">
          <div className="klr-about-icon">
            <Gift size={22} />
          </div>
          <div>
            <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif)', fontSize: '1.15rem' }}>
              Empaque Premium de Regalo
            </h3>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
              Todas nuestras joyas y sets llegan en estuche elegante listo para
              entregar en aniversarios, cumpleaños o fechas especiales.
            </p>
          </div>
        </article>

        <article className="klr-about-card">
          <div className="klr-about-icon">
            <Truck size={22} />
          </div>
          <div>
            <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif)', fontSize: '1.15rem' }}>
              Envíos Asegurados a los 9 Departamentos
            </h3>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
              Entregas hoy mismo en Santa Cruz mediante delivery o Yango (pago al
              recibir o QR Simple) y despachos rápidos a La Paz, Cochabamba y todo
              el país.
            </p>
          </div>
        </article>
      </div>
    </section>
  );
}
