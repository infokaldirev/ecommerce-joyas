import React from 'react';
import { X, Gift, ShoppingBag, Check } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { resolveAssetUrl } from '../lib/cloudinary';
import { formatBs, calcDiscount } from '../lib/format';

export default function ComboDetailModal() {
  const { selectedCombo, setSelectedCombo, addToCart } = useStore();
  if (!selectedCombo) return null;

  const { hasDiscount, percent, savingsBs } = calcDiscount(
    selectedCombo.price_bs,
    selectedCombo.original_price_bs
  );
  const imgSrc = selectedCombo.displayImage
    ? resolveAssetUrl(selectedCombo.displayImage, { width: 900, quality: 'auto:best' })
    : '';

  return (
    <div
      className="klr-modal-backdrop"
      onClick={() => setSelectedCombo(null)}
      role="dialog"
      aria-modal="true"
      aria-label={selectedCombo.name}
    >
      <div
        className="klr-detail-modal"
        style={{ maxWidth: 780 }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="klr-modal-close"
          onClick={() => setSelectedCombo(null)}
          aria-label="Cerrar"
        >
          <X size={20} />
        </button>

        <div className="klr-detail-layout" style={{ gridTemplateColumns: 'minmax(0, 0.9fr) minmax(0, 1.1fr)' }}>
          <div className="klr-gallery-stage">
            {hasDiscount && (
              <span className="klr-discount-badge">-{percent}%</span>
            )}
            {imgSrc ? (
              <img src={imgSrc} alt={selectedCombo.name} />
            ) : (
              <div className="klr-card-placeholder">
                <Gift size={48} strokeWidth={1.3} />
                <span>Estuche de Regalo Kaldirev</span>
              </div>
            )}
          </div>

          <div className="klr-detail-info">
            <div className="klr-eyebrow">Set de Regalo • Plata Ley 925</div>
            <h2 className="klr-detail-title">{selectedCombo.name}</h2>
            <p className="klr-detail-tagline">{selectedCombo.description}</p>

            <div className="klr-detail-price-row">
              <span className="klr-detail-price">
                {formatBs(selectedCombo.price_bs)}
              </span>
              {hasDiscount && (
                <>
                  <span className="klr-price-old">
                    {formatBs(selectedCombo.original_price_bs)}
                  </span>
                  <span className="klr-savings-tag">
                    Ahorras {formatBs(savingsBs)}
                  </span>
                </>
              )}
            </div>

            {selectedCombo.products?.length > 0 && (
              <div className="klr-spec-box">
                <h4 style={{ marginBottom: 8 }}>Este set incluye:</h4>
                <ul className="klr-spec-list">
                  {selectedCombo.products.map((p) => (
                    <li key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Check size={15} color="#0F766E" />
                      <span>
                        <strong>{p.comboQuantity || 1}x</strong> {p.name} ({p.material})
                      </span>
                    </li>
                  ))}
                  <li style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Gift size={15} color="#9A7B3B" />
                    <span>Estuche de regalo y bolsa Kaldirev incluidos</span>
                  </li>
                </ul>
              </div>
            )}

            <button
              type="button"
              className="klr-btn-primary"
              style={{ minHeight: 48 }}
              onClick={() => {
                addToCart({ ...selectedCombo, type: 'combo' }, { openDrawer: true });
                setSelectedCombo(null);
              }}
            >
              <ShoppingBag size={17} />
              <span>Agregar Set al Carrito</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
