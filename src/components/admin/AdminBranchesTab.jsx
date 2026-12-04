import React, { useState, useEffect } from 'react';
import {
  Save,
  MapPin,
  Boxes,
  AlertCircle,
  Truck,
  Plus,
  Minus
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../context/StoreContext';

export default function AdminBranchesTab() {
  const { branches, products, fetchStoreData, showToast } = useStore();
  const [branchDrafts, setBranchDrafts] = useState({});
  const [stockDrafts, setStockDrafts] = useState({});
  const [dirtyStock, setDirtyStock] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const bMap = {};
    branches.forEach((b) => {
      bMap[b.id] = {
        name: b.name,
        address: b.address || '',
        shipping_cost_bs: b.shipping_cost_bs ?? 15
      };
    });
    setBranchDrafts(bMap);

    const sMap = {};
    products.forEach((p) => {
      branches.forEach((b) => {
        sMap[`${p.id}:${b.id}`] = p.stockByBranch?.[b.id] ?? 0;
      });
    });
    setStockDrafts(sMap);
    setDirtyStock(false);
  }, [branches, products]);

  const setCellStock = (key, val) => {
    setStockDrafts((prev) => ({
      ...prev,
      [key]: Math.max(0, Number(val || 0))
    }));
    setDirtyStock(true);
  };

  const handleSaveBranches = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      const ops = Object.entries(branchDrafts).map(([id, vals]) =>
        supabase
          .from('branches')
          .update({
            address: vals.address,
            shipping_cost_bs: Number(vals.shipping_cost_bs || 0)
          })
          .eq('id', id)
      );
      const results = await Promise.all(ops);
      const err = results.find((r) => r.error)?.error;
      if (err) {
        setErrorMsg(`Error guardando sucursales: ${err.message}`);
        return;
      }
      showToast('Sucursales y tarifas de envío guardadas ✓');
      await fetchStoreData({ silent: true });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStock = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      const rows = Object.entries(stockDrafts).map(([key, val]) => {
        const [product_id, branch_id] = key.split(':');
        return {
          product_id,
          branch_id,
          stock: Math.max(0, Number(val || 0))
        };
      });

      const { error } = await supabase
        .from('product_stock')
        .upsert(rows, { onConflict: 'product_id,branch_id' });

      if (error) {
        setErrorMsg(`Error guardando inventario: ${error.message}`);
        return;
      }
      setDirtyStock(false);
      showToast('Stock por sucursal actualizado ✓');
      await fetchStoreData({ silent: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      {errorMsg && (
        <div className="adm-alert adm-alert-danger">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Sucursales */}
      <div className="adm-card">
        <div className="adm-card-header">
          <h3 className="adm-card-title">
            <Truck size={18} color="#9A7B3B" />
            Sucursales y Tarifas de Envío
          </h3>
          <button
            type="button"
            className="adm-btn adm-btn-primary"
            disabled={saving}
            onClick={handleSaveBranches}
          >
            <Save size={15} />
            <span>Guardar Tarifas</span>
          </button>
        </div>

        <div className="adm-card-body">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
              gap: 14
            }}
          >
            {branches.map((b) => {
              const draft = branchDrafts[b.id] || b;
              return (
                <div
                  key={b.id}
                  style={{
                    padding: 16,
                    borderRadius: 12,
                    border: '1px solid #E2E8F0',
                    background: '#F8FAFC',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="adm-kpi-icon gold" style={{ width: 34, height: 34 }}>
                      <MapPin size={16} />
                    </div>
                    <strong style={{ fontSize: '0.96rem' }}>{b.name}</strong>
                  </div>

                  <div className="klr-field">
                    <label>Referencia / Nota de envío</label>
                    <input
                      type="text"
                      className="klr-input"
                      value={draft.address || ''}
                      onChange={(e) =>
                        setBranchDrafts((prev) => ({
                          ...prev,
                          [b.id]: { ...draft, address: e.target.value }
                        }))
                      }
                    />
                  </div>
                  <div className="klr-field">
                    <label>Costo de envío (Bs.)</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      className="klr-input"
                      value={draft.shipping_cost_bs ?? 0}
                      onChange={(e) =>
                        setBranchDrafts((prev) => ({
                          ...prev,
                          [b.id]: { ...draft, shipping_cost_bs: e.target.value }
                        }))
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Matriz Rápida de Stock con Steppers − / + y +5 */}
      <div className="adm-card">
        <div className="adm-card-header">
          <h3 className="adm-card-title">
            <Boxes size={18} color="#0F766E" />
            Control Rápido de Inventario
          </h3>
          <button
            type="button"
            className={`adm-btn ${dirtyStock ? 'adm-btn-success' : 'adm-btn-primary'}`}
            disabled={saving}
            onClick={handleSaveStock}
          >
            <Save size={15} />
            <span>
              {saving
                ? 'Guardando...'
                : dirtyStock
                ? 'Guardar Cambios de Stock ●'
                : 'Guardar Stock'}
            </span>
          </button>
        </div>

        <div className="klr-table-wrap">
          <table className="klr-table">
            <thead>
              <tr>
                <th>Joya</th>
                {branches.map((b) => (
                  <th key={b.id}>{b.name}</th>
                ))}
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const rowTotal = branches.reduce(
                  (acc, b) => acc + Number(stockDrafts[`${p.id}:${b.id}`] ?? 0),
                  0
                );
                return (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.name}</strong>
                      <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                        {p.sku || p.material}
                      </div>
                    </td>

                    {branches.map((b) => {
                      const key = `${p.id}:${b.id}`;
                      const val = Number(stockDrafts[key] ?? 0);
                      return (
                        <td key={b.id}>
                          <div className="adm-stepper">
                            <button
                              type="button"
                              className="adm-stepper-btn"
                              onClick={() => setCellStock(key, val - 1)}
                              aria-label="Restar 1"
                            >
                              <Minus size={13} />
                            </button>
                            <input
                              type="number"
                              min="0"
                              className="klr-input"
                              style={{
                                width: 54,
                                height: 28,
                                padding: '0 6px',
                                textAlign: 'center',
                                fontWeight: 700,
                                borderColor: val === 0 ? '#FDA4AF' : undefined
                              }}
                              value={val}
                              onChange={(e) => setCellStock(key, e.target.value)}
                            />
                            <button
                              type="button"
                              className="adm-stepper-btn"
                              onClick={() => setCellStock(key, val + 1)}
                              aria-label="Sumar 1"
                            >
                              <Plus size={13} />
                            </button>
                            <button
                              type="button"
                              className="adm-btn adm-btn-sm adm-btn-success-soft"
                              style={{ height: 28, padding: '0 7px' }}
                              onClick={() => setCellStock(key, val + 5)}
                              title="Sumar 5 unidades"
                            >
                              +5
                            </button>
                          </div>
                        </td>
                      );
                    })}

                    <td>
                      <span
                        className={`klr-badge ${
                          rowTotal === 0
                            ? 'klr-badge-crimson'
                            : rowTotal <= 3
                            ? 'klr-badge-gold'
                            : 'klr-badge-emerald'
                        }`}
                      >
                        {rowTotal === 0
                          ? 'Agotado'
                          : rowTotal <= 3
                          ? `Bajo (${rowTotal})`
                          : `OK (${rowTotal})`}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
