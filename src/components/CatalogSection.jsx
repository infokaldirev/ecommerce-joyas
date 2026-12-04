import React, { useMemo } from 'react';
import { MapPin, SearchX } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import ProductCard from './ProductCard';

export default function CatalogSection() {
  const {
    categories,
    branches,
    activeProducts,
    selectedCategorySlug,
    setSelectedCategorySlug,
    searchQuery,
    setSearchQuery,
    selectedBranchId,
    setSelectedBranchId,
    loading
  } = useStore();

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeProducts.filter((p) => {
      if (selectedCategorySlug !== 'all') {
        if (p.category?.slug !== selectedCategorySlug) return false;
      }
      if (q) {
        const haystack = [
          p.name,
          p.material,
          p.stone_or_finish,
          p.category?.name,
          p.sku,
          p.tagline
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [activeProducts, selectedCategorySlug, searchQuery]);

  const activeCategoryName =
    selectedCategorySlug === 'all'
      ? 'Colección Plata Ley 925'
      : categories.find((c) => c.slug === selectedCategorySlug)?.name ||
        'Catálogo';

  return (
    <section id="catalogo-joyas" className="klr-container">
      {/* Filtros horizontales en flujo normal (NO sticky que tape el contenido en celular) */}
      <div className="klr-filters-bar">
        <div className="klr-filters-inner">
          <div className="klr-cat-pills" role="tablist" aria-label="Categorías de joyas">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategorySlug === 'all'}
              className={`klr-cat-pill ${selectedCategorySlug === 'all' ? 'is-active' : ''}`}
              onClick={() => setSelectedCategorySlug('all')}
            >
              Todas las Joyas
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategorySlug === cat.slug}
                className={`klr-cat-pill ${
                  selectedCategorySlug === cat.slug ? 'is-active' : ''
                }`}
                onClick={() => setSelectedCategorySlug(cat.slug)}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {branches.length > 0 && (
            <div className="klr-branch-picker">
              <MapPin size={15} color="#9A7B3B" />
              <label htmlFor="klr-branch-select">Tu ciudad:</label>
              <select
                id="klr-branch-select"
                className="klr-branch-select"
                value={selectedBranchId || ''}
                onChange={(e) => setSelectedBranchId(e.target.value)}
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} (Envío Bs. {Number(b.shipping_cost_bs)})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Encabezado de catálogo */}
      <div className="klr-section" style={{ paddingTop: 10 }}>
        <div className="klr-section-head">
          <div>
            <div className="klr-eyebrow">Joyería Seleccionada</div>
            <h2 className="klr-section-title">{activeCategoryName}</h2>
          </div>
          <span className="klr-section-meta">
            {filteredProducts.length}{' '}
            {filteredProducts.length === 1 ? 'pieza' : 'piezas'}
          </span>
        </div>

        {loading ? (
          <div className="klr-product-grid">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="klr-skeleton" style={{ height: 320 }} />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div
            className="klr-admin-card"
            style={{ textAlign: 'center', padding: '42px 20px' }}
          >
            <SearchX size={36} color="#9A7B3B" style={{ margin: '0 auto 10px' }} />
            <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif)' }}>
              No encontramos piezas con ese filtro
            </h3>
            <p style={{ margin: '0 0 16px', color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
              Prueba buscando otro término o explora toda nuestra colección de Plata Ley 925.
            </p>
            <button
              type="button"
              className="klr-btn-secondary"
              onClick={() => {
                setSelectedCategorySlug('all');
                setSearchQuery('');
              }}
            >
              Ver todo el catálogo
            </button>
          </div>
        ) : (
          <div className="klr-product-grid">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
