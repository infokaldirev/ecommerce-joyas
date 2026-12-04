import React from 'react';
import { ShoppingBag, Gem } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { resolveAssetUrl } from '../lib/cloudinary';
import { formatBs, calcDiscount } from '../lib/format';

export default function ProductCard({ product }) {
  const { setSelectedProduct, addToCart, selectedBranch } = useStore();

  const { hasDiscount, percent, savingsBs } = calcDiscount(
    product.price_bs,
    product.original_price_bs
  );

  const photoUrl = product.primaryPhoto
    ? resolveAssetUrl(product.primaryPhoto, { width: 600, quality: 'auto:good' })
    : '';

  const branchStock =
    selectedBranch?.id && product.stockByBranch
      ? product.stockByBranch[selectedBranch.id]
      : null;

  const isOutOfStock =
    product.totalStock === 0 &&
    Object.keys(product.stockByBranch || {}).length > 0;

  return (
    <article className="klr-card">
      <div
        className="klr-card-media"
        onClick={() => setSelectedProduct(product)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelectedProduct(product);
          }
        }}
        aria-label={`Ver detalles de ${product.name}`}
      >
        {hasDiscount && (
          <span className="klr-discount-badge">-{percent}%</span>
        )}

        {photoUrl ? (
          <img
            src={photoUrl}
            alt={product.name}
            className="klr-card-img"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="klr-card-placeholder">
            <Gem size={32} strokeWidth={1.4} />
            <span>{product.material || 'Plata Ley 925'}</span>
          </div>
        )}
      </div>

      <div className="klr-card-body">
        <span className="klr-card-cat">
          {product.category?.name || product.material || 'Plata Ley 925'}
        </span>

        <h3
          className="klr-card-title"
          onClick={() => setSelectedProduct(product)}
        >
          {product.name}
        </h3>

        <div className="klr-card-pricing">
          <span className="klr-price-current">{formatBs(product.price_bs)}</span>
          {hasDiscount && (
            <span className="klr-price-old">
              {formatBs(product.original_price_bs)}
            </span>
          )}
        </div>

        {hasDiscount && (
          <span className="klr-savings-tag">
            Ahorras {formatBs(savingsBs)}
          </span>
        )}

        <div className="klr-card-cta">
          <button
            type="button"
            className="klr-btn-primary"
            disabled={isOutOfStock}
            onClick={() => {
              if (Array.isArray(product.size_options) && product.size_options.length > 1) {
                setSelectedProduct(product);
              } else {
                addToCart(product, {
                  selectedSize: product.size_options?.[0] || ''
                });
              }
            }}
          >
            <ShoppingBag size={15} />
            <span>
              {isOutOfStock
                ? 'Agotado'
                : branchStock === 0 && product.totalStock > 0
                ? 'Ver disponibilidad'
                : 'Agregar al carrito'}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}
