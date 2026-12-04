import React from 'react';
import { Gift, ShoppingBag, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { resolveAssetUrl } from '../lib/cloudinary';
import { formatBs, calcDiscount } from '../lib/format';

export default function ComboSection() {
  const { activeCombos, addToCart, setSelectedCombo } = useStore();

  if (activeCombos.length === 0) return null;

  return (
    <section className="klr-section klr-container" aria-label="Sets y Regalos Listos">
      <div className="klr-section-head">
        <div>
          <div className="klr-eyebrow">Presentación Premium Incluida</div>
          <h2 className="klr-section-title">Sets &amp; Regalos Listos</h2>
        </div>
        <span className="klr-section-meta">
          Estuche de regalo + bolsa Kaldirev
        </span>
      </div>

      <div className="klr-combos-grid">
        {activeCombos.map((combo) => {
          const { hasDiscount, percent, savingsBs } = calcDiscount(
            combo.price_bs,
            combo.original_price_bs
          );
          const imgSrc = combo.displayImage
            ? resolveAssetUrl(combo.displayImage, { width: 640, quality: 'auto:good' })
            : '';

          return (
            <article key={combo.id} className="klr-combo-card">
              <div
                className="klr-combo-media"
                onClick={() => setSelectedCombo(combo)}
              >
                {hasDiscount && (
                  <span className="klr-discount-badge">-{percent}%</span>
                )}
                {imgSrc ? (
                  <img src={imgSrc} alt={combo.name} loading="lazy" />
                ) : (
                  <div className="klr-card-placeholder">
                    <Gift size={36} strokeWidth={1.4} />
                    <span>Estuche de Regalo</span>
                  </div>
                )}
              </div>

              <div className="klr-combo-body">
                <span className="klr-combo-pill">
                  <Sparkles size={12} />
                  {combo.badge || 'Set de Regalo'}
                </span>

                <h3
                  className="klr-combo-title"
                  onClick={() => setSelectedCombo(combo)}
                >
                  {combo.name}
                </h3>

                {combo.description && (
                  <p className="klr-combo-desc">{combo.description}</p>
                )}

                {combo.products && combo.products.length > 0 && (
                  <div className="klr-combo-includes">
                    {combo.products.map((p) => (
                      <span key={p.id} className="klr-combo-chip">
                        • {p.name}
                      </span>
                    ))}
                  </div>
                )}

                <div className="klr-card-pricing" style={{ marginTop: 4 }}>
                  <span className="klr-price-current">
                    {formatBs(combo.price_bs)}
                  </span>
                  {hasDiscount && (
                    <span className="klr-price-old">
                      {formatBs(combo.original_price_bs)}
                    </span>
                  )}
                  {hasDiscount && (
                    <span className="klr-savings-tag">
                      Ahorras {formatBs(savingsBs)}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 6 }}>
                  <button
                    type="button"
                    className="klr-btn-primary"
                    onClick={() => addToCart({ ...combo, type: 'combo' })}
                  >
                    <ShoppingBag size={15} />
                    <span>Agregar set al carrito</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
