import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Play,
  ShoppingBag,
  Check,
  Gift,
  Truck,
  ShieldCheck,
  CreditCard,
  Gem,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  resolveAssetUrl,
  isVideoUrl,
  getVideoPosterUrl
} from '../lib/cloudinary';
import {
  formatBs,
  calcDiscount,
  sortProductMediaVideoFirst,
  formatWeight
} from '../lib/format';

export default function ProductDetailModal() {
  const {
    selectedProduct,
    setSelectedProduct,
    branches,
    selectedBranchId,
    setSelectedBranchId,
    selectedBranch,
    addToCart,
    faqs
  } = useStore();

  const mediaList = useMemo(
    () => sortProductMediaVideoFirst(selectedProduct?.images || []),
    [selectedProduct]
  );

  const [activeIdx, setActiveIdx] = useState(0);
  const [failedVideoIds, setFailedVideoIds] = useState({});
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);
  const [openFaqId, setOpenFaqId] = useState(null);

  useEffect(() => {
    if (!selectedProduct) return;
    setActiveIdx(0);
    setFailedVideoIds({});
    setQty(1);
    setSelectedSize(
      Array.isArray(selectedProduct.size_options) &&
        selectedProduct.size_options.length > 0
        ? selectedProduct.size_options[0]
        : ''
    );
  }, [selectedProduct]);

  useEffect(() => {
    if (!selectedProduct) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setSelectedProduct(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedProduct, setSelectedProduct]);

  if (!selectedProduct) return null;

  const { hasDiscount, percent, savingsBs } = calcDiscount(
    selectedProduct.price_bs,
    selectedProduct.original_price_bs
  );

  const currentMedia = mediaList[activeIdx] || null;
  const currentIsVideo =
    currentMedia &&
    Boolean(currentMedia.is_video || isVideoUrl(currentMedia.url)) &&
    !failedVideoIds[currentMedia.id || activeIdx];

  // Si un video falla al cargar, cambiar automáticamente a la primera foto
  const handleVideoError = (mediaItem, idx) => {
    setFailedVideoIds((prev) => ({ ...prev, [mediaItem?.id || idx]: true }));
    const firstPhotoIdx = mediaList.findIndex(
      (m) => !(m.is_video || isVideoUrl(m.url))
    );
    if (firstPhotoIdx >= 0) {
      setActiveIdx(firstPhotoIdx);
    }
  };

  const branchStock =
    selectedBranch?.id && selectedProduct.stockByBranch
      ? selectedProduct.stockByBranch[selectedBranch.id] ?? 0
      : null;

  const hasStockRecords = Object.keys(selectedProduct.stockByBranch || {}).length > 0;
  const isOutOfStock = hasStockRecords && selectedProduct.totalStock === 0;

  const productFaqs = faqs.filter((f) => f.is_active !== false).slice(0, 4);

  const handleAdd = (openDrawer = false) => {
    addToCart(selectedProduct, {
      quantity: qty,
      selectedSize,
      openDrawer
    });
    if (openDrawer) {
      setSelectedProduct(null);
    }
  };

  return (
    <div
      className="klr-modal-backdrop"
      onClick={() => setSelectedProduct(null)}
      role="dialog"
      aria-modal="true"
      aria-label={selectedProduct.name}
    >
      <div
        className="klr-detail-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="klr-modal-close"
          onClick={() => setSelectedProduct(null)}
          aria-label="Cerrar detalle"
        >
          <X size={20} />
        </button>

        <div className="klr-detail-layout">
          {/* Columna de Galería (min-width: 0; max-width: 100% para cero desbordamiento móvil) */}
          <div className="klr-gallery-col">
            <div className="klr-gallery-stage">
              {hasDiscount && (
                <span className="klr-discount-badge">-{percent}%</span>
              )}

              {currentMedia ? (
                currentIsVideo ? (
                  <video
                    key={currentMedia.url}
                    src={currentMedia.url}
                    poster={getVideoPosterUrl(currentMedia.url, { width: 900 })}
                    autoPlay
                    muted
                    loop
                    playsInline
                    controls
                    preload="metadata"
                    onError={() => handleVideoError(currentMedia, activeIdx)}
                  />
                ) : (
                  <img
                    src={resolveAssetUrl(currentMedia.url, {
                      width: 1080,
                      quality: 'auto:best'
                    })}
                    alt={selectedProduct.name}
                  />
                )
              ) : (
                <div className="klr-card-placeholder">
                  <Gem size={48} strokeWidth={1.3} />
                  <span>{selectedProduct.material || 'Plata Ley 925'}</span>
                </div>
              )}
            </div>

            {mediaList.length > 1 && (
              <div className="klr-thumbs-strip" aria-label="Galería de la joya">
                {mediaList.map((item, idx) => {
                  const isVid = Boolean(item.is_video || isVideoUrl(item.url));
                  const thumbUrl = isVid
                    ? getVideoPosterUrl(item.url, { width: 220 })
                    : resolveAssetUrl(item.url, { width: 220, quality: 'auto:eco' });

                  return (
                    <button
                      key={item.id || `${item.url}-${idx}`}
                      type="button"
                      className={`klr-thumb-btn ${idx === activeIdx ? 'is-active' : ''}`}
                      onClick={() => setActiveIdx(idx)}
                      aria-label={isVid ? `Ver video ${idx + 1}` : `Ver foto ${idx + 1}`}
                    >
                      {thumbUrl ? (
                        <img src={thumbUrl} alt="" loading="lazy" />
                      ) : (
                        <div className="klr-card-placeholder" style={{ padding: 4 }}>
                          <Gem size={18} />
                        </div>
                      )}
                      {isVid && (
                        <span className="klr-thumb-play" aria-hidden="true">
                          <Play size={18} fill="#FFFFFF" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Columna de Información y Compra */}
          <div className="klr-detail-info">
            <div>
              <div className="klr-eyebrow">
                {selectedProduct.category?.name || 'Joyería'} •{' '}
                {selectedProduct.material || 'Plata Ley 925'}
              </div>
              <h2 className="klr-detail-title">{selectedProduct.name}</h2>
              {selectedProduct.tagline && (
                <p className="klr-detail-tagline">{selectedProduct.tagline}</p>
              )}
            </div>

            {/* Precio y ahorro */}
            <div className="klr-detail-price-row">
              <span className="klr-detail-price">
                {formatBs(selectedProduct.price_bs)}
              </span>
              {hasDiscount && (
                <>
                  <span className="klr-price-old" style={{ fontSize: '1rem' }}>
                    {formatBs(selectedProduct.original_price_bs)}
                  </span>
                  <span className="klr-savings-tag">
                    Ahorras {formatBs(savingsBs)}
                  </span>
                </>
              )}
            </div>

            {/* Disponibilidad y Sucursal */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
                padding: '10px 12px',
                borderRadius: '10px',
                background: 'var(--bg-page)',
                border: '1px solid var(--border-soft)'
              }}
            >
              <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                {isOutOfStock ? (
                  <span style={{ color: 'var(--crimson)' }}>
                    Agotado temporalmente
                  </span>
                ) : branchStock !== null && branchStock > 0 ? (
                  <span style={{ color: 'var(--emerald)' }}>
                    ✓ Disponible en {selectedBranch?.name} ({branchStock} und.)
                  </span>
                ) : (
                  <span style={{ color: 'var(--emerald)' }}>
                    ✓ Disponible para despacho inmediato
                  </span>
                )}
              </div>

              {branches.length > 0 && (
                <select
                  className="klr-branch-select"
                  value={selectedBranchId || ''}
                  onChange={(e) => setSelectedBranchId(e.target.value)}
                  aria-label="Seleccionar sucursal"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} (Envío Bs. {Number(b.shipping_cost_bs)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Selector de talla / largo */}
            {Array.isArray(selectedProduct.size_options) &&
              selectedProduct.size_options.length > 0 && (
                <div className="klr-size-group">
                  <span className="klr-size-label">
                    Elige tu talla / medida:{' '}
                    <strong style={{ color: 'var(--gold-dark)' }}>
                      {selectedSize}
                    </strong>
                  </span>
                  <div className="klr-size-options">
                    {selectedProduct.size_options.map((size) => (
                      <button
                        key={size}
                        type="button"
                        className={`klr-size-btn ${
                          selectedSize === size ? 'is-active' : ''
                        }`}
                        onClick={() => setSelectedSize(size)}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              )}

            {/* Cantidad + Botones de compra */}
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <div className="klr-qty-ctrl" aria-label="Cantidad">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Disminuir cantidad"
                >
                  −
                </button>
                <span>{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  aria-label="Aumentar cantidad"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                className="klr-btn-primary"
                style={{ flex: 1, minHeight: 46 }}
                disabled={isOutOfStock}
                onClick={() => handleAdd(true)}
              >
                <ShoppingBag size={17} />
                <span>
                  {isOutOfStock ? 'Agotado' : 'Agregar al carrito y pedir'}
                </span>
              </button>
            </div>

            {/* Sellos de confianza de joyería */}
            <div className="klr-trust-grid">
              <div className="klr-trust-item">
                <ShieldCheck size={16} color="#0F766E" />
                <span>Plata Ley 925 Garantizada</span>
              </div>
              {selectedProduct.gift_box_included !== false && (
                <div className="klr-trust-item">
                  <Gift size={16} color="#9A7B3B" />
                  <span>Incluye Estuche de Regalo</span>
                </div>
              )}
              <div className="klr-trust-item">
                <CreditCard size={16} color="#0F766E" />
                <span>Pagas al Recibir o QR Simple</span>
              </div>
              <div className="klr-trust-item">
                <Truck size={16} color="#141519" />
                <span>Entrega hoy en Santa Cruz</span>
              </div>
            </div>

            {/* Highlights rápidos */}
            {Array.isArray(selectedProduct.highlights) &&
              selectedProduct.highlights.length > 0 && (
                <ul
                  style={{
                    listStyle: 'none',
                    margin: 0,
                    padding: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6
                  }}
                >
                  {selectedProduct.highlights.map((h, i) => (
                    <li
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: '0.86rem',
                        color: 'var(--ink-secondary)'
                      }}
                    >
                      <Check size={15} color="#0F766E" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        </div>

        {/* Secciones limpias: Detalles, Material y Dimensiones, Cuidados, FAQs */}
        <div className="klr-detail-sections">
          <div className="klr-spec-box">
            <h4>Detalles de la Pieza</h4>
            <p
              style={{
                margin: 0,
                fontSize: '0.88rem',
                color: 'var(--ink-secondary)',
                lineHeight: 1.6
              }}
            >
              {selectedProduct.description ||
                'Pieza seleccionada por Kaldirev Joyas con acabado fino y revisión de calidad individual antes del despacho.'}
            </p>
          </div>

          <div className="klr-spec-box">
            <h4>Material y Dimensiones</h4>
            <ul className="klr-spec-list">
              <li className="klr-spec-row">
                <span>Material</span>
                <strong>{selectedProduct.material || 'Plata Ley 925'}</strong>
              </li>
              {selectedProduct.weight_grams && (
                <li className="klr-spec-row">
                  <span>Peso aproximado</span>
                  <strong>{formatWeight(selectedProduct.weight_grams)}</strong>
                </li>
              )}
              {selectedProduct.stone_or_finish && (
                <li className="klr-spec-row">
                  <span>Piedra / Acabado</span>
                  <strong>{selectedProduct.stone_or_finish}</strong>
                </li>
              )}
              <li className="klr-spec-row">
                <span>Presentación</span>
                <strong>
                  {selectedProduct.gift_box_included !== false
                    ? 'Estuche de regalo incluido'
                    : 'Bolsa protectora Kaldirev'}
                </strong>
              </li>
              {selectedProduct.sku && (
                <li className="klr-spec-row">
                  <span>Código SKU</span>
                  <strong>{selectedProduct.sku}</strong>
                </li>
              )}
            </ul>
          </div>

          <div className="klr-spec-box">
            <h4>Cuidados de tu Plata 925</h4>
            <p
              style={{
                margin: 0,
                fontSize: '0.88rem',
                color: 'var(--ink-secondary)',
                lineHeight: 1.6
              }}
            >
              {selectedProduct.care_instructions ||
                'Guarda tu joya en su estuche individual lejos de humedad, perfumes y cremas. Limpia suavemente con un paño seco de microfibra para mantener su brillo natural.'}
            </p>
          </div>

          {productFaqs.length > 0 && (
            <div className="klr-spec-box">
              <h4>Preguntas Frecuentes</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {productFaqs.map((faq) => {
                  const isOpen = openFaqId === faq.id;
                  return (
                    <div
                      key={faq.id}
                      style={{
                        borderBottom: '1px solid var(--border-soft)',
                        paddingBottom: 6
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                        style={{
                          width: '100%',
                          background: 'none',
                          border: 'none',
                          padding: '4px 0',
                          textAlign: 'left',
                          fontSize: '0.85rem',
                          fontWeight: 600,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8
                        }}
                      >
                        <span>{faq.question}</span>
                        {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </button>
                      {isOpen && (
                        <p
                          style={{
                            margin: '4px 0 4px',
                            fontSize: '0.83rem',
                            color: 'var(--ink-secondary)',
                            lineHeight: 1.5
                          }}
                        >
                          {faq.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
