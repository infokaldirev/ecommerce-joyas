import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Play,
  ShoppingBag,
  MessageCircle,
  Check,
  Gift,
  Truck,
  ShieldCheck,
  CreditCard,
  Gem,
  MapPin,
  Share2,
  ZoomIn,
  ZoomOut,
  Sparkles,
  Info,
  HelpCircle,
  Ruler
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
  formatWeight,
  buildWhatsAppDirectProductUrl
} from '../lib/format';

export default function ProductDetailModal() {
  const {
    selectedProduct,
    setSelectedProduct,
    activeProducts,
    branches,
    selectedBranchId,
    setSelectedBranchId,
    selectedBranch,
    addToCart,
    cartCount,
    setCartOpen,
    freeShippingMin,
    faqs,
    settings,
    showToast
  } = useStore();

  const mediaList = useMemo(
    () => sortProductMediaVideoFirst(selectedProduct?.images || []),
    [selectedProduct]
  );

  const photoIndices = useMemo(
    () =>
      mediaList
        .map((m, i) => (!(m.is_video || isVideoUrl(m.url)) ? i : -1))
        .filter((i) => i >= 0),
    [mediaList]
  );

  const relatedProducts = useMemo(() => {
    if (!selectedProduct || !Array.isArray(activeProducts)) return [];
    const others = activeProducts.filter((p) => p.id !== selectedProduct.id);
    const sameCat = others.filter(
      (p) => selectedProduct.category_id && p.category_id === selectedProduct.category_id
    );
    const rest = others.filter(
      (p) => !selectedProduct.category_id || p.category_id !== selectedProduct.category_id
    );
    return [...sameCat, ...rest].slice(0, 4);
  }, [activeProducts, selectedProduct]);

  const [activeIdx, setActiveIdx] = useState(0);
  const [failedVideoIds, setFailedVideoIds] = useState({});
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomedIn, setZoomedIn] = useState(false);
  const [openSection, setOpenSection] = useState('desc');
  const [openFaqId, setOpenFaqId] = useState(null);

  const scrollBodyRef = useRef(null);
  const thumbsRef = useRef(null);
  const touchStartRef = useRef({ x: 0, y: 0 });
  const pushedHistoryRef = useRef(false);
  const addedTimerRef = useRef(null);

  const isOpen = Boolean(selectedProduct);

  const closeModal = useCallback(() => {
    setZoomOpen(false);
    setZoomedIn(false);
    setSelectedProduct(null);
    if (pushedHistoryRef.current && window.history.state?.klrPdpOpen) {
      pushedHistoryRef.current = false;
      window.history.back();
    }
  }, [setSelectedProduct]);

  // Reset state whenever the product changes
  useEffect(() => {
    if (!selectedProduct) return;
    setActiveIdx(0);
    setFailedVideoIds({});
    setQty(1);
    setJustAdded(false);
    setZoomOpen(false);
    setZoomedIn(false);
    setOpenSection('desc');
    setOpenFaqId(null);
    setSelectedSize(
      Array.isArray(selectedProduct.size_options) &&
        selectedProduct.size_options.length > 0
        ? selectedProduct.size_options[0]
        : ''
    );
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [selectedProduct]);

  // Lock background scroll & support mobile/browser Back button
  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    try {
      window.history.pushState({ klrPdpOpen: true }, '');
      pushedHistoryRef.current = true;
    } catch {
      pushedHistoryRef.current = false;
    }

    const onPopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        setZoomOpen(false);
        setZoomedIn(false);
        setSelectedProduct(null);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('popstate', onPopState);
      if (addedTimerRef.current) {
        clearTimeout(addedTimerRef.current);
      }
    };
  }, [isOpen, setSelectedProduct]);

  const goPrev = useCallback(() => {
    if (mediaList.length <= 1) return;
    setZoomedIn(false);
    setActiveIdx((prev) => (prev - 1 + mediaList.length) % mediaList.length);
  }, [mediaList.length]);

  const goNext = useCallback(() => {
    if (mediaList.length <= 1) return;
    setZoomedIn(false);
    setActiveIdx((prev) => (prev + 1) % mediaList.length);
  }, [mediaList.length]);

  const goLightboxPhoto = useCallback(
    (dir) => {
      if (photoIndices.length <= 1) return;
      setZoomedIn(false);
      setActiveIdx((curr) => {
        const pos = photoIndices.indexOf(curr);
        const nextPos =
          pos === -1
            ? 0
            : (pos + dir + photoIndices.length) % photoIndices.length;
        return photoIndices[nextPos];
      });
    },
    [photoIndices]
  );

  // Keyboard navigation on PC (Esc, Left/Right arrows)
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (zoomOpen) {
          setZoomOpen(false);
          setZoomedIn(false);
        } else {
          closeModal();
        }
      } else if (e.key === 'ArrowLeft') {
        if (zoomOpen) goLightboxPhoto(-1);
        else goPrev();
      } else if (e.key === 'ArrowRight') {
        if (zoomOpen) goLightboxPhoto(1);
        else goNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, zoomOpen, closeModal, goPrev, goNext, goLightboxPhoto]);

  // Auto-scroll active thumbnail into view
  useEffect(() => {
    const strip = thumbsRef.current;
    if (!strip) return;
    const activeBtn = strip.children[activeIdx];
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest'
      });
    }
  }, [activeIdx]);

  if (!selectedProduct) return null;

  const { hasDiscount, percent, savingsBs } = calcDiscount(
    selectedProduct.price_bs,
    selectedProduct.original_price_bs
  );

  const unitPrice = Number(selectedProduct.price_bs || 0);
  const lineTotal = unitPrice * qty;
  const qualifiesFreeHere = lineTotal >= Number(freeShippingMin || 300);

  const currentMedia = mediaList[activeIdx] || null;
  const currentIsVideo =
    currentMedia &&
    Boolean(currentMedia.is_video || isVideoUrl(currentMedia.url)) &&
    !failedVideoIds[currentMedia.id || activeIdx];

  const handleVideoError = (mediaItem, idx) => {
    setFailedVideoIds((prev) => ({ ...prev, [mediaItem?.id || idx]: true }));
    const firstPhotoIdx = mediaList.findIndex(
      (m) => !(m.is_video || isVideoUrl(m.url))
    );
    if (firstPhotoIdx >= 0) {
      setActiveIdx(firstPhotoIdx);
    }
  };

  const handleTouchStart = (e) => {
    if (!e.touches || e.touches.length === 0) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY
    };
  };

  const handleTouchEnd = (e) => {
    if (mediaList.length <= 1 || !e.changedTouches || e.changedTouches.length === 0) {
      return;
    }
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const branchStock =
    selectedBranch?.id && selectedProduct.stockByBranch
      ? selectedProduct.stockByBranch[selectedBranch.id] ?? 0
      : null;

  const hasStockRecords =
    Object.keys(selectedProduct.stockByBranch || {}).length > 0;
  const isOutOfStock = hasStockRecords && selectedProduct.totalStock === 0;

  const productFaqs = (faqs || []).filter((f) => f.is_active !== false).slice(0, 5);

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addToCart(selectedProduct, {
      quantity: qty,
      selectedSize,
      openDrawer: false
    });
    setJustAdded(true);
    if (addedTimerRef.current) clearTimeout(addedTimerRef.current);
    addedTimerRef.current = setTimeout(() => {
      setJustAdded(false);
    }, 6000);
  };

  const handleOpenCartFromDetail = () => {
    closeModal();
    setCartOpen(true);
  };

  const handleDirectWhatsApp = () => {
    const waUrl = buildWhatsAppDirectProductUrl({
      phone: settings?.whatsapp_number,
      productName: selectedProduct.name,
      sku: selectedProduct.sku,
      material: selectedProduct.material || 'Plata Ley 925',
      selectedSize,
      quantity: qty,
      unitPriceBs: unitPrice,
      branchName: selectedBranch?.name || 'Santa Cruz'
    });
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleShare = async () => {
    const shareText = `${selectedProduct.name} — ${formatBs(unitPrice)} en Kaldirev Joyas (Plata Ley 925)`;
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: selectedProduct.name,
          text: shareText,
          url: shareUrl
        });
        return;
      } catch {
        // User canceled native share
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      showToast('Datos de la joya copiados para compartir');
    } catch {
      showToast('Copia el enlace desde tu navegador para compartir', 'warning');
    }
  };

  const toggleSection = (key) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  const hasSizes =
    Array.isArray(selectedProduct.size_options) &&
    selectedProduct.size_options.length > 0;

  return (
    <div
      className="klr-pdp-overlay"
      onClick={closeModal}
      role="dialog"
      aria-modal="true"
      aria-label={selectedProduct.name}
    >
      <div
        className="klr-pdp-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra superior fija: Volver claro + Compartir + Carrito + Cerrar */}
        <header className="klr-pdp-topbar">
          <button
            type="button"
            className="klr-pdp-back-btn"
            onClick={closeModal}
            aria-label="Volver al catálogo"
          >
            <ArrowLeft size={19} />
            <span className="klr-pdp-back-label-mobile">Volver</span>
            <span className="klr-pdp-back-label-desktop">Volver al catálogo</span>
          </button>

          <div className="klr-pdp-topbar-center">
            <span className="klr-pdp-topbar-cat">
              {selectedProduct.category?.name || 'Joyería'} •{' '}
              {selectedProduct.material || 'Plata Ley 925'}
            </span>
          </div>

          <div className="klr-pdp-topbar-actions">
            <button
              type="button"
              className="klr-pdp-icon-pill"
              onClick={handleShare}
              aria-label="Compartir joya"
              title="Compartir"
            >
              <Share2 size={17} />
              <span className="klr-pdp-hide-sm">Compartir</span>
            </button>

            <button
              type="button"
              className="klr-pdp-cart-pill"
              onClick={handleOpenCartFromDetail}
              aria-label={`Ver carrito (${cartCount} artículos)`}
            >
              <ShoppingBag size={17} />
              {cartCount > 0 && <span className="klr-pdp-cart-count">{cartCount}</span>}
            </button>

            <button
              type="button"
              className="klr-pdp-close-desktop"
              onClick={closeModal}
              aria-label="Cerrar ventana"
              title="Cerrar (Esc)"
            >
              <X size={20} />
            </button>
          </div>
        </header>

        {/* Cuerpo desplazable único (sin doble scroll) */}
        <div className="klr-pdp-body" ref={scrollBodyRef}>
          <div className="klr-pdp-grid">
            {/* COLUMNA IZQUIERDA: Galería con swipe, flechas y zoom */}
            <div className="klr-pdp-gallery">
              <div
                className="klr-pdp-stage"
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                {hasDiscount && (
                  <span className="klr-pdp-badge-discount">-{percent}%</span>
                )}

                {currentIsVideo && (
                  <span className="klr-pdp-badge-video">
                    <Play size={11} fill="#FFFFFF" />
                    <span>
                      Video real{mediaList.length > 1 ? ` • ${activeIdx + 1}/${mediaList.length}` : ''}
                    </span>
                  </span>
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
                      className="klr-pdp-media"
                      onError={() => handleVideoError(currentMedia, activeIdx)}
                    />
                  ) : (
                    <img
                      src={resolveAssetUrl(currentMedia.url, {
                        width: 1100,
                        quality: 'auto:best'
                      })}
                      alt={selectedProduct.name}
                      className="klr-pdp-media is-zoomable"
                      onClick={() => {
                        setZoomedIn(false);
                        setZoomOpen(true);
                      }}
                    />
                  )
                ) : (
                  <div className="klr-card-placeholder">
                    <Gem size={52} strokeWidth={1.3} />
                    <span>{selectedProduct.material || 'Plata Ley 925'}</span>
                  </div>
                )}

                {/* Flechas claras para pasar fotos en PC y celular */}
                {mediaList.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="klr-pdp-arrow prev"
                      onClick={(e) => {
                        e.stopPropagation();
                        goPrev();
                      }}
                      aria-label="Foto anterior"
                    >
                      <ChevronLeft size={22} />
                    </button>
                    <button
                      type="button"
                      className="klr-pdp-arrow next"
                      onClick={(e) => {
                        e.stopPropagation();
                        goNext();
                      }}
                      aria-label="Siguiente foto"
                    >
                      <ChevronRight size={22} />
                    </button>
                  </>
                )}

                {/* Contador + botón Ampliar (solo en fotos para no tapar controles de video) */}
                {!currentIsVideo && (
                  <div className="klr-pdp-stage-footer">
                    {mediaList.length > 1 ? (
                      <span className="klr-pdp-counter">
                        {activeIdx + 1} / {mediaList.length}
                      </span>
                    ) : (
                      <span />
                    )}

                    {currentMedia && (
                      <button
                        type="button"
                        className="klr-pdp-zoom-btn"
                        onClick={() => {
                          setZoomedIn(false);
                          setZoomOpen(true);
                        }}
                      >
                        <ZoomIn size={15} />
                        <span>Ampliar</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Puntos rápidos en celular + Miniaturas cómodas */}
              {mediaList.length > 1 && (
                <div
                  className="klr-pdp-thumbs"
                  ref={thumbsRef}
                  aria-label="Miniaturas de la joya"
                >
                  {mediaList.map((item, idx) => {
                    const isVid = Boolean(item.is_video || isVideoUrl(item.url));
                    const thumbUrl = isVid
                      ? getVideoPosterUrl(item.url, { width: 220 })
                      : resolveAssetUrl(item.url, { width: 220, quality: 'auto:eco' });

                    return (
                      <button
                        key={item.id || `${item.url}-${idx}`}
                        type="button"
                        className={`klr-pdp-thumb ${idx === activeIdx ? 'is-active' : ''}`}
                        onClick={() => setActiveIdx(idx)}
                        aria-label={
                          isVid ? `Ver video ${idx + 1}` : `Ver foto ${idx + 1}`
                        }
                        aria-current={idx === activeIdx ? 'true' : undefined}
                      >
                        {thumbUrl ? (
                          <img src={thumbUrl} alt="" loading="lazy" />
                        ) : (
                          <div className="klr-card-placeholder" style={{ padding: 4 }}>
                            <Gem size={18} />
                          </div>
                        )}
                        {isVid && (
                          <span className="klr-pdp-thumb-vid" aria-hidden="true">
                            <Play size={14} fill="#FFFFFF" />
                            <span>VIDEO</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* COLUMNA DERECHA: Información clara y compra paso a paso */}
            <div className="klr-pdp-info">
              <div className="klr-pdp-header-block">
                <div className="klr-pdp-eyebrow">
                  {selectedProduct.category?.name || 'Joyería'} •{' '}
                  {selectedProduct.material || 'Plata Ley 925'}
                </div>
                <h2 className="klr-pdp-title">{selectedProduct.name}</h2>
                {selectedProduct.tagline && (
                  <p className="klr-pdp-tagline">{selectedProduct.tagline}</p>
                )}
              </div>

              {/* Tarjeta de Precio y Envío Gratis */}
              <div className="klr-pdp-price-card">
                <div className="klr-pdp-price-row">
                  <span className="klr-pdp-price">{formatBs(unitPrice)}</span>
                  {hasDiscount && (
                    <>
                      <span className="klr-pdp-price-old">
                        {formatBs(selectedProduct.original_price_bs)}
                      </span>
                      <span className="klr-pdp-savings">
                        Ahorras {formatBs(savingsBs)}
                      </span>
                    </>
                  )}
                </div>

                <div className="klr-pdp-shipping-note">
                  <Truck size={15} color={qualifiesFreeHere ? '#047857' : '#9B7424'} />
                  {qualifiesFreeHere ? (
                    <span className="is-free">
                      ¡Esta compra incluye <strong>Envío Gratis</strong>!
                    </span>
                  ) : (
                    <span>
                      Envío gratis en compras desde{' '}
                      <strong>{formatBs(freeShippingMin || 300)}</strong>
                    </span>
                  )}
                </div>
              </div>

              {/* Selector de talla / medida (grande y claro) */}
              {hasSizes && (
                <div className="klr-pdp-option-box">
                  <div className="klr-pdp-option-head">
                    <span className="klr-pdp-option-label">
                      <Ruler size={15} />
                      Elige tu talla / medida:
                    </span>
                    <strong className="klr-pdp-option-value">{selectedSize}</strong>
                  </div>

                  <div className="klr-pdp-sizes" role="radiogroup" aria-label="Talla o medida">
                    {selectedProduct.size_options.map((size) => {
                      const active = selectedSize === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`klr-pdp-size-btn ${active ? 'is-active' : ''}`}
                          onClick={() => setSelectedSize(size)}
                        >
                          {active && <Check size={14} />}
                          <span>{size}</span>
                        </button>
                      );
                    })}
                  </div>

                  <p className="klr-pdp-helper-text">
                    ¿Tienes duda con tu medida? Al pedir por WhatsApp te asesoramos antes de enviar.
                  </p>
                </div>
              )}

              {/* Cantidad grande + Total en vivo */}
              <div className="klr-pdp-qty-row">
                <div className="klr-pdp-qty-group">
                  <span className="klr-pdp-qty-label">Cantidad</span>
                  <div className="klr-pdp-stepper" aria-label="Selector de cantidad">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      disabled={qty <= 1}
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
                </div>

                <div className="klr-pdp-subtotal-box">
                  <span className="klr-pdp-qty-label">Total</span>
                  <strong className="klr-pdp-subtotal-val">
                    {formatBs(lineTotal)}
                  </strong>
                </div>
              </div>

              {/* Disponibilidad + Ciudad */}
              <div className="klr-pdp-availability">
                <div className="klr-pdp-stock-line">
                  {isOutOfStock ? (
                    <span className="klr-pdp-stock-pill is-out">
                      Agotado temporalmente
                    </span>
                  ) : branchStock !== null && branchStock > 0 ? (
                    <span className="klr-pdp-stock-pill is-ok">
                      <Check size={14} />
                      Disponible en {selectedBranch?.name} ({branchStock} und.)
                    </span>
                  ) : (
                    <span className="klr-pdp-stock-pill is-ok">
                      <Check size={14} />
                      Disponible para despacho inmediato
                    </span>
                  )}
                </div>

                {branches.length > 0 && (
                  <label className="klr-pdp-city-picker">
                    <span className="klr-pdp-city-label">
                      <MapPin size={15} color="#9B7424" />
                      Tu ciudad:
                    </span>
                    <select
                      className="klr-pdp-city-select"
                      value={selectedBranchId || ''}
                      onChange={(e) => setSelectedBranchId(e.target.value)}
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} — Envío Bs. {Number(b.shipping_cost_bs)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              {/* Botones de Acción Principales */}
              <div className="klr-pdp-actions">
                <button
                  type="button"
                  className={`klr-pdp-btn-cart ${justAdded ? 'is-added' : ''}`}
                  disabled={isOutOfStock}
                  onClick={handleAddToCart}
                >
                  {justAdded ? <Check size={19} /> : <ShoppingBag size={19} />}
                  <span>
                    {isOutOfStock
                      ? 'Agotado por el momento'
                      : justAdded
                      ? '¡Agregado al carrito!'
                      : `Agregar al carrito • ${formatBs(lineTotal)}`}
                  </span>
                </button>

                {/* Confirmación amigable tras agregar: ir al carrito o seguir viendo */}
                {justAdded && (
                  <div className="klr-pdp-added-banner" role="status">
                    <span>
                      Tienes <strong>{cartCount}</strong>{' '}
                      {cartCount === 1 ? 'joya' : 'joyas'} en tu carrito.
                    </span>
                    <div className="klr-pdp-added-links">
                      <button
                        type="button"
                        className="klr-pdp-go-cart-btn"
                        onClick={handleOpenCartFromDetail}
                      >
                        Ver carrito y pedir →
                      </button>
                      <button
                        type="button"
                        className="klr-pdp-keep-btn"
                        onClick={closeModal}
                      >
                        Seguir viendo
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className="klr-pdp-btn-wa"
                  onClick={handleDirectWhatsApp}
                >
                  <MessageCircle size={19} />
                  <span>Pedir o consultar por WhatsApp</span>
                </button>
              </div>

              {/* Sellos de Confianza */}
              <div className="klr-pdp-trust">
                <div className="klr-pdp-trust-item">
                  <ShieldCheck size={17} color="#047857" />
                  <span>Plata Ley 925 Garantizada</span>
                </div>
                {selectedProduct.gift_box_included !== false && (
                  <div className="klr-pdp-trust-item">
                    <Gift size={17} color="#9B7424" />
                    <span>Incluye Estuche de Regalo</span>
                  </div>
                )}
                <div className="klr-pdp-trust-item">
                  <CreditCard size={17} color="#153E75" />
                  <span>Pagas al Recibir o QR Simple</span>
                </div>
                <div className="klr-pdp-trust-item">
                  <Truck size={17} color="#0F1D33" />
                  <span>Entrega hoy en Santa Cruz</span>
                </div>
              </div>

              {/* Secciones organizadas en acordeones limpios (cero saturación) */}
              <div className="klr-pdp-accordions">
                {/* 1. Descripción y puntos destacados */}
                <div className={`klr-pdp-acc-item ${openSection === 'desc' ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    className="klr-pdp-acc-head"
                    onClick={() => toggleSection('desc')}
                    aria-expanded={openSection === 'desc'}
                  >
                    <span className="klr-pdp-acc-title">
                      <Sparkles size={16} color="#9B7424" />
                      Detalles de la pieza
                    </span>
                    <ChevronDown size={18} className="klr-pdp-acc-chevron" />
                  </button>
                  {openSection === 'desc' && (
                    <div className="klr-pdp-acc-body">
                      <p className="klr-pdp-desc-text">
                        {selectedProduct.description ||
                          'Pieza seleccionada por Kaldirev Joyas con acabado fino y revisión de calidad individual antes del despacho.'}
                      </p>
                      {Array.isArray(selectedProduct.highlights) &&
                        selectedProduct.highlights.length > 0 && (
                          <ul className="klr-pdp-highlights">
                            {selectedProduct.highlights.map((h, i) => (
                              <li key={i}>
                                <Check size={15} color="#047857" />
                                <span>{h}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                    </div>
                  )}
                </div>

                {/* 2. Material y medidas */}
                <div className={`klr-pdp-acc-item ${openSection === 'specs' ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    className="klr-pdp-acc-head"
                    onClick={() => toggleSection('specs')}
                    aria-expanded={openSection === 'specs'}
                  >
                    <span className="klr-pdp-acc-title">
                      <Info size={16} color="#153E75" />
                      Material y dimensiones
                    </span>
                    <ChevronDown size={18} className="klr-pdp-acc-chevron" />
                  </button>
                  {openSection === 'specs' && (
                    <div className="klr-pdp-acc-body">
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
                  )}
                </div>

                {/* 3. Cuidados */}
                <div className={`klr-pdp-acc-item ${openSection === 'care' ? 'is-open' : ''}`}>
                  <button
                    type="button"
                    className="klr-pdp-acc-head"
                    onClick={() => toggleSection('care')}
                    aria-expanded={openSection === 'care'}
                  >
                    <span className="klr-pdp-acc-title">
                      <ShieldCheck size={16} color="#047857" />
                      Cuidados de tu Plata 925
                    </span>
                    <ChevronDown size={18} className="klr-pdp-acc-chevron" />
                  </button>
                  {openSection === 'care' && (
                    <div className="klr-pdp-acc-body">
                      <p className="klr-pdp-desc-text">
                        {selectedProduct.care_instructions ||
                          'Guarda tu joya en su estuche individual lejos de humedad, perfumes y cremas. Limpia suavemente con un paño seco de microfibra para mantener su brillo natural.'}
                      </p>
                    </div>
                  )}
                </div>

                {/* 4. Preguntas Frecuentes */}
                {productFaqs.length > 0 && (
                  <div className={`klr-pdp-acc-item ${openSection === 'faqs' ? 'is-open' : ''}`}>
                    <button
                      type="button"
                      className="klr-pdp-acc-head"
                      onClick={() => toggleSection('faqs')}
                      aria-expanded={openSection === 'faqs'}
                    >
                      <span className="klr-pdp-acc-title">
                        <HelpCircle size={16} color="#9B7424" />
                        Preguntas frecuentes
                      </span>
                      <ChevronDown size={18} className="klr-pdp-acc-chevron" />
                    </button>
                    {openSection === 'faqs' && (
                      <div className="klr-pdp-acc-body">
                        <div className="klr-pdp-faq-list">
                          {productFaqs.map((faq) => {
                            const faqOpen = openFaqId === faq.id;
                            return (
                              <div key={faq.id} className="klr-pdp-faq-row">
                                <button
                                  type="button"
                                  className="klr-pdp-faq-q"
                                  onClick={() => setOpenFaqId(faqOpen ? null : faq.id)}
                                  aria-expanded={faqOpen}
                                >
                                  <span>{faq.question}</span>
                                  <ChevronDown
                                    size={15}
                                    className={`klr-pdp-acc-chevron ${faqOpen ? 'is-rot' : ''}`}
                                  />
                                </button>
                                {faqOpen && (
                                  <p className="klr-pdp-faq-a">{faq.answer}</p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Joyas relacionadas para seguir explorando sin salir */}
          {relatedProducts.length > 0 && (
            <section className="klr-pdp-related" aria-label="Joyas sugeridas">
              <div className="klr-pdp-related-head">
                <h3>También te puede gustar</h3>
                <span>Toca una joya para verla</span>
              </div>
              <div className="klr-pdp-related-grid">
                {relatedProducts.map((rel) => {
                  const relImg = rel.primaryPhoto
                    ? resolveAssetUrl(rel.primaryPhoto, { width: 360, quality: 'auto:good' })
                    : '';
                  return (
                    <button
                      key={rel.id}
                      type="button"
                      className="klr-pdp-rel-card"
                      onClick={() => setSelectedProduct(rel)}
                    >
                      <div className="klr-pdp-rel-media">
                        {relImg ? (
                          <img src={relImg} alt={rel.name} loading="lazy" />
                        ) : (
                          <div className="klr-card-placeholder" style={{ padding: 8 }}>
                            <Gem size={22} />
                          </div>
                        )}
                      </div>
                      <div className="klr-pdp-rel-info">
                        <span className="klr-pdp-rel-name">{rel.name}</span>
                        <strong className="klr-pdp-rel-price">
                          {formatBs(rel.price_bs)}
                        </strong>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Barra inferior fija SOLO en celular: precio + WhatsApp + Agregar siempre a la mano */}
        <div className="klr-pdp-mobile-bar">
          <div className="klr-pdp-mobile-summary">
            <strong className="klr-pdp-mobile-price">{formatBs(lineTotal)}</strong>
            <span className="klr-pdp-mobile-meta">
              {qty} {qty === 1 ? 'und.' : 'unds.'}
              {selectedSize ? ` • ${selectedSize}` : ''}
            </span>
          </div>

          <button
            type="button"
            className="klr-pdp-mobile-wa"
            onClick={handleDirectWhatsApp}
            aria-label="Pedir por WhatsApp"
            title="Pedir por WhatsApp"
          >
            <MessageCircle size={20} />
          </button>

          {justAdded ? (
            <button
              type="button"
              className="klr-pdp-mobile-cta is-added"
              onClick={handleOpenCartFromDetail}
            >
              <Check size={18} />
              <span>Ver carrito ({cartCount})</span>
            </button>
          ) : (
            <button
              type="button"
              className="klr-pdp-mobile-cta"
              disabled={isOutOfStock}
              onClick={handleAddToCart}
            >
              <ShoppingBag size={18} />
              <span>{isOutOfStock ? 'Agotado' : 'Agregar'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Visor de foto ampliada (Lightbox con zoom 1x/2x) */}
      {zoomOpen && currentMedia && !currentIsVideo && (
        <div
          className="klr-pdp-lightbox"
          onClick={(e) => {
            e.stopPropagation();
            setZoomOpen(false);
            setZoomedIn(false);
          }}
        >
          <div
            className="klr-pdp-lightbox-top"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="klr-pdp-lightbox-counter">
              Foto {Math.max(1, photoIndices.indexOf(activeIdx) + 1)} / {Math.max(1, photoIndices.length)}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="klr-pdp-lightbox-btn"
                onClick={() => setZoomedIn((z) => !z)}
                aria-label={zoomedIn ? 'Alejar foto' : 'Acercar foto'}
              >
                {zoomedIn ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
                <span>{zoomedIn ? 'Normal' : 'Acercar'}</span>
              </button>
              <button
                type="button"
                className="klr-pdp-lightbox-btn is-close"
                onClick={() => {
                  setZoomOpen(false);
                  setZoomedIn(false);
                }}
                aria-label="Cerrar vista ampliada"
              >
                <X size={19} />
                <span>Cerrar</span>
              </button>
            </div>
          </div>

          <div
            className={`klr-pdp-lightbox-stage ${zoomedIn ? 'is-zoomed' : ''}`}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={resolveAssetUrl(currentMedia.url, {
                width: 1600,
                quality: 'auto:best'
              })}
              alt={selectedProduct.name}
              className={`klr-pdp-lightbox-img ${zoomedIn ? 'is-zoomed' : ''}`}
              onClick={() => setZoomedIn((z) => !z)}
            />

            {photoIndices.length > 1 && (
              <>
                <button
                  type="button"
                  className="klr-pdp-arrow prev is-light"
                  onClick={() => goLightboxPhoto(-1)}
                  aria-label="Foto anterior"
                >
                  <ChevronLeft size={24} />
                </button>
                <button
                  type="button"
                  className="klr-pdp-arrow next is-light"
                  onClick={() => goLightboxPhoto(1)}
                  aria-label="Siguiente foto"
                >
                  <ChevronRight size={24} />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
