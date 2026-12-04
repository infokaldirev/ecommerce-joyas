import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { resolveAssetUrl } from '../lib/cloudinary';

/**
 * Carrusel Hero 100% Imágenes Responsive de Cloudinary.
 * - Muestra únicamente banners subidos desde Admin (sin textos, botones ni etiquetas encima).
 * - Usa <picture> con imagen horizontal en PC (w_1920, q_auto:best) y vertical en celular (w_1080, q_auto:best).
 * - Soporta clic opcional, swipe táctil y cápsula inferior minimalista [ • • • ⏸ ].
 */
export default function HeroBannerCarousel() {
  const { activeBanners, handleBannerAction } = useStore();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef(0);
  const touchDeltaX = useRef(0);

  const count = activeBanners.length;

  useEffect(() => {
    if (index >= count && count > 0) {
      setIndex(0);
    }
  }, [count, index]);

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, 5500);
    return () => clearInterval(timer);
  }, [count, paused]);

  if (count === 0) {
    return null;
  }

  const goPrev = () => setIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setIndex((prev) => (prev + 1) % count);

  const onTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    touchDeltaX.current = 0;
  };

  const onTouchMove = (e) => {
    touchDeltaX.current = e.touches[0].clientX - touchStartX.current;
  };

  const onTouchEnd = () => {
    if (Math.abs(touchDeltaX.current) > 45 && count > 1) {
      if (touchDeltaX.current < 0) goNext();
      else goPrev();
    }
    touchDeltaX.current = 0;
  };

  return (
    <section className="klr-hero-section" aria-label="Promociones destacadas">
      <div
        className="klr-hero-frame"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <div
          className="klr-hero-track"
          style={{ transform: `translate3d(-${index * 100}%, 0, 0)` }}
        >
          {activeBanners.map((banner, i) => {
            const desktopSrc = resolveAssetUrl(banner.desktop_img || banner.mobile_img, {
              width: 1920,
              quality: 'auto:best',
              crop: 'limit'
            });
            const mobileSrc = resolveAssetUrl(banner.mobile_img || banner.desktop_img, {
              width: 1080,
              quality: 'auto:best',
              crop: 'limit'
            });
            const clickable =
              banner.action_type &&
              banner.action_type !== 'none' &&
              Boolean(banner.action_target);

            return (
              <div
                key={banner.id}
                className={`klr-hero-slide ${clickable ? 'is-clickable' : ''}`}
                onClick={() => clickable && handleBannerAction(banner)}
                role={clickable ? 'button' : undefined}
                tabIndex={clickable ? 0 : undefined}
                onKeyDown={(e) => {
                  if (clickable && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handleBannerAction(banner);
                  }
                }}
                aria-label={banner.name || `Banner promocional ${i + 1}`}
              >
                <picture className="klr-hero-picture">
                  <source media="(min-width: 768px)" srcSet={desktopSrc} />
                  <img
                    src={mobileSrc}
                    alt={banner.name || 'Kaldirev Joyas'}
                    className="klr-hero-img"
                    loading={i === 0 ? 'eager' : 'lazy'}
                    decoding={i === 0 ? 'sync' : 'async'}
                  />
                </picture>
              </div>
            );
          })}
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              className="klr-hero-arrow prev"
              onClick={goPrev}
              aria-label="Banner anterior"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="klr-hero-arrow next"
              onClick={goNext}
              aria-label="Siguiente banner"
            >
              <ChevronRight size={20} />
            </button>

            {/* Cápsula inferior minimalista [ • • • ⏸ ] */}
            <div className="klr-hero-capsule" role="tablist" aria-label="Control de banners">
              {activeBanners.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Ir al banner ${i + 1}`}
                  className={`klr-hero-dot ${i === index ? 'is-active' : ''}`}
                  onClick={() => setIndex(i)}
                />
              ))}
              <button
                type="button"
                className="klr-hero-pause"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? 'Reanudar carrusel' : 'Pausar carrusel'}
              >
                {paused ? <Play size={12} /> : <Pause size={12} />}
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
