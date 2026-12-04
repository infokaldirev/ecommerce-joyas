import React, { useState } from 'react';
import {
  UploadCloud,
  ArrowUp,
  ArrowDown,
  Pause,
  Play,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Plus,
  Monitor,
  Smartphone,
  Link as LinkIcon,
  Image as ImageIcon
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../context/StoreContext';
import {
  uploadToCloudinary,
  resolveAssetUrl,
  isCloudinaryUrl
} from '../../lib/cloudinary';

const EMPTY_FORM = {
  id: null,
  name: '',
  desktop_img: '',
  mobile_img: '',
  action_type: 'none',
  action_target: '',
  is_active: true
};

export default function AdminBannersTab() {
  const {
    banners,
    products,
    categories,
    combos,
    fetchStoreData,
    showToast
  } = useStore();

  const [form, setForm] = useState(EMPTY_FORM);
  const [uploadingDesktop, setUploadingDesktop] = useState(0);
  const [uploadingMobile, setUploadingMobile] = useState(0);
  const [dragDesktop, setDragDesktop] = useState(false);
  const [dragMobile, setDragMobile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const sortedBanners = [...banners].sort(
    (a, b) => (a.display_order ?? 0) - (b.display_order ?? 0)
  );

  const handleUpload = async (file, field) => {
    if (!file) return;
    setErrorMsg('');
    const setProgress =
      field === 'desktop_img' ? setUploadingDesktop : setUploadingMobile;
    setProgress(15);

    try {
      const res = await uploadToCloudinary(file, {
        subfolder: 'banners',
        onProgress: (pct) => setProgress(pct)
      });
      setForm((prev) => ({
        ...prev,
        [field]: res.url,
        name:
          prev.name ||
          file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ')
      }));
      showToast('Imagen subida a Cloudinary ✓');
    } catch (err) {
      setErrorMsg(`Error subiendo a Cloudinary: ${err.message}`);
    } finally {
      setTimeout(() => setProgress(0), 400);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!supabase) {
      setErrorMsg('Supabase no está configurado.');
      return;
    }
    if (!form.name.trim()) {
      setErrorMsg('Ingresa un nombre interno para identificar el banner.');
      return;
    }
    if (!form.desktop_img.trim() || !form.mobile_img.trim()) {
      setErrorMsg(
        'Sube tanto la imagen horizontal (PC) como la vertical (Celular) a Cloudinary.'
      );
      return;
    }

    setSaving(true);
    try {
      if (form.id) {
        const { error } = await supabase
          .from('banners')
          .update({
            name: form.name.trim(),
            desktop_img: form.desktop_img.trim(),
            mobile_img: form.mobile_img.trim(),
            action_type: form.action_type,
            action_target: form.action_target.trim(),
            is_active: form.is_active
          })
          .eq('id', form.id);

        if (error) {
          setErrorMsg(`Error de Supabase al actualizar banner: ${error.message}`);
          return;
        }
        showToast('Banner actualizado ✓');
      } else {
        const nextOrder =
          sortedBanners.length > 0
            ? Math.max(...sortedBanners.map((b) => Number(b.display_order || 0))) + 1
            : 1;

        const { error } = await supabase.from('banners').insert({
          name: form.name.trim(),
          desktop_img: form.desktop_img.trim(),
          mobile_img: form.mobile_img.trim(),
          action_type: form.action_type,
          action_target: form.action_target.trim(),
          display_order: nextOrder,
          is_active: form.is_active
        });

        if (error) {
          setErrorMsg(`Error de Supabase al crear banner: ${error.message}`);
          return;
        }
        showToast('Banner publicado en portada ✓');
      }

      setForm(EMPTY_FORM);
      await fetchStoreData({ silent: true });
    } catch (err) {
      setErrorMsg(`Error inesperado: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner) => {
    setErrorMsg('');
    const { error } = await supabase
      .from('banners')
      .update({ is_active: !banner.is_active })
      .eq('id', banner.id);

    if (error) {
      setErrorMsg(`Error de Supabase al cambiar estado: ${error.message}`);
      return;
    }
    showToast(banner.is_active ? 'Banner pausado' : 'Banner activado ✓');
    await fetchStoreData({ silent: true });
  };

  const handleReorder = async (index, direction) => {
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= sortedBanners.length) return;
    setErrorMsg('');

    const current = sortedBanners[index];
    const target = sortedBanners[swapIdx];

    const orderA = current.display_order ?? index;
    const orderB = target.display_order ?? swapIdx;
    const newOrderForCurrent = orderA === orderB ? swapIdx : orderB;
    const newOrderForTarget = orderA === orderB ? index : orderA;

    const [res1, res2] = await Promise.all([
      supabase
        .from('banners')
        .update({ display_order: newOrderForCurrent })
        .eq('id', current.id),
      supabase
        .from('banners')
        .update({ display_order: newOrderForTarget })
        .eq('id', target.id)
    ]);

    const err = res1.error || res2.error;
    if (err) {
      setErrorMsg(`Error de Supabase al reordenar: ${err.message}`);
      return;
    }

    showToast('Orden actualizado ✓');
    await fetchStoreData({ silent: true });
  };

  const handleDelete = async (banner) => {
    if (!window.confirm(`¿Eliminar el banner "${banner.name}"?`)) return;
    setErrorMsg('');
    const { error } = await supabase.from('banners').delete().eq('id', banner.id);
    if (error) {
      setErrorMsg(`Error de Supabase al eliminar banner: ${error.message}`);
      return;
    }
    showToast('Banner eliminado');
    await fetchStoreData({ silent: true });
  };

  return (
    <div>
      {errorMsg && (
        <div className="adm-alert adm-alert-danger" role="alert">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Formulario Visual Drag & Drop */}
      <form className="adm-card" onSubmit={handleSave}>
        <div className="adm-card-header">
          <h3 className="adm-card-title">
            <ImageIcon size={18} color="#9A7B3B" />
            {form.id ? 'Editando Banner de Portada' : 'Subir Nuevo Banner Responsive'}
          </h3>
          {form.id && (
            <button
              type="button"
              className="adm-btn adm-btn-sm adm-btn-outline"
              onClick={() => setForm(EMPTY_FORM)}
            >
              Cancelar edición
            </button>
          )}
        </div>

        <div className="adm-card-body">
          <div className="klr-form-grid" style={{ marginBottom: 16 }}>
            <div className="klr-field full">
              <label>Nombre interno del banner *</label>
              <input
                type="text"
                className="klr-input"
                placeholder="Ej. Promo Anillos Plata 925 — Mayo"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>

            {/* Zona Drag & Drop PC Horizontal */}
            <div className="klr-field">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Monitor size={15} color="#2563EB" />
                Imagen Horizontal PC (1920×650 px) *
              </label>

              <label
                className={`adm-dropzone ${dragDesktop ? 'is-dragover' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragDesktop(true);
                }}
                onDragLeave={() => setDragDesktop(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragDesktop(false);
                  handleUpload(e.dataTransfer.files?.[0], 'desktop_img');
                }}
              >
                {form.desktop_img ? (
                  <img
                    src={resolveAssetUrl(form.desktop_img, { width: 520 })}
                    alt="Vista previa PC"
                    style={{
                      width: '100%',
                      maxHeight: 130,
                      objectFit: 'contain',
                      borderRadius: 8
                    }}
                  />
                ) : (
                  <>
                    <UploadCloud size={26} color="#2563EB" />
                    <strong style={{ fontSize: '0.84rem' }}>
                      Arrastra o elige banner horizontal
                    </strong>
                    <span style={{ fontSize: '0.74rem', color: '#64748B' }}>
                      Se optimiza automáticamente a 1920px en Cloudinary
                    </span>
                  </>
                )}

                {uploadingDesktop > 0 && (
                  <div className="adm-upload-bar">
                    <div
                      className="adm-upload-fill"
                      style={{ width: `${uploadingDesktop}%` }}
                    />
                  </div>
                )}

                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => handleUpload(e.target.files?.[0], 'desktop_img')}
                />
              </label>

              {form.desktop_img && isCloudinaryUrl(form.desktop_img) && (
                <span className="klr-badge klr-badge-emerald" style={{ width: 'fit-content' }}>
                  <CheckCircle2 size={12} /> Cloudinary ✓ (clic en la imagen para cambiar)
                </span>
              )}
            </div>

            {/* Zona Drag & Drop Celular Vertical */}
            <div className="klr-field">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Smartphone size={15} color="#0F766E" />
                Imagen Vertical Celular (3:4 o 4:5 — 1080px) *
              </label>

              <label
                className={`adm-dropzone ${dragMobile ? 'is-dragover' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragMobile(true);
                }}
                onDragLeave={() => setDragMobile(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragMobile(false);
                  handleUpload(e.dataTransfer.files?.[0], 'mobile_img');
                }}
              >
                {form.mobile_img ? (
                  <img
                    src={resolveAssetUrl(form.mobile_img, { width: 320 })}
                    alt="Vista previa Celular"
                    style={{
                      maxHeight: 130,
                      objectFit: 'contain',
                      borderRadius: 8
                    }}
                  />
                ) : (
                  <>
                    <UploadCloud size={26} color="#0F766E" />
                    <strong style={{ fontSize: '0.84rem' }}>
                      Arrastra o elige banner vertical
                    </strong>
                    <span style={{ fontSize: '0.74rem', color: '#64748B' }}>
                      Se optimiza automáticamente a 1080px en Cloudinary
                    </span>
                  </>
                )}

                {uploadingMobile > 0 && (
                  <div className="adm-upload-bar">
                    <div
                      className="adm-upload-fill"
                      style={{ width: `${uploadingMobile}%` }}
                    />
                  </div>
                )}

                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => handleUpload(e.target.files?.[0], 'mobile_img')}
                />
              </label>

              {form.mobile_img && isCloudinaryUrl(form.mobile_img) && (
                <span className="klr-badge klr-badge-emerald" style={{ width: 'fit-content' }}>
                  <CheckCircle2 size={12} /> Cloudinary ✓ (clic en la imagen para cambiar)
                </span>
              )}
            </div>

            {/* Acción al hacer clic */}
            <div className="klr-field">
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <LinkIcon size={14} color="#9A7B3B" />
                ¿Qué pasa si el cliente toca el banner?
              </label>
              <select
                className="klr-select"
                value={form.action_type}
                onChange={(e) =>
                  setForm({ ...form, action_type: e.target.value, action_target: '' })
                }
              >
                <option value="none">Solo mostrar imagen (sin enlace)</option>
                <option value="product">Abrir una Joya específica</option>
                <option value="category">Ir a una Categoría</option>
                <option value="combo">Abrir un Set de Regalo</option>
                <option value="url">Abrir enlace externo</option>
              </select>
            </div>

            <div className="klr-field">
              <label>Destino seleccionado</label>
              {form.action_type === 'product' ? (
                <select
                  className="klr-select"
                  value={form.action_target}
                  onChange={(e) =>
                    setForm({ ...form, action_target: e.target.value })
                  }
                >
                  <option value="">Selecciona una joya...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.slug}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : form.action_type === 'category' ? (
                <select
                  className="klr-select"
                  value={form.action_target}
                  onChange={(e) =>
                    setForm({ ...form, action_target: e.target.value })
                  }
                >
                  <option value="">Selecciona una categoría...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              ) : form.action_type === 'combo' ? (
                <select
                  className="klr-select"
                  value={form.action_target}
                  onChange={(e) =>
                    setForm({ ...form, action_target: e.target.value })
                  }
                >
                  <option value="">Selecciona un set de regalo...</option>
                  {combos.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              ) : form.action_type === 'url' ? (
                <input
                  type="url"
                  className="klr-input"
                  placeholder="https://..."
                  value={form.action_target}
                  onChange={(e) =>
                    setForm({ ...form, action_target: e.target.value })
                  }
                />
              ) : (
                <input
                  type="text"
                  className="klr-input"
                  value="Sin acción al tocar"
                  disabled
                />
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              className="adm-btn adm-btn-primary"
              disabled={saving}
            >
              <Plus size={16} />
              <span>
                {saving
                  ? 'Guardando en Supabase...'
                  : form.id
                  ? 'Guardar Cambios'
                  : 'Publicar Banner en Portada'}
              </span>
            </button>
          </div>
        </div>
      </form>

      {/* Lista de Banners Publicados */}
      <div className="adm-card">
        <div className="adm-card-header">
          <h3 className="adm-card-title">
            Banners Activos y Pausados ({sortedBanners.length})
          </h3>
        </div>
        <div className="adm-card-body">
          {sortedBanners.length === 0 ? (
            <div className="adm-alert adm-alert-info" style={{ margin: 0 }}>
              <ImageIcon size={18} />
              <span>
                Todavía no subiste banners. Arrastra una foto horizontal (PC) y
                una vertical (Celular) arriba para encender el carrusel de tu
                portada.
              </span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {sortedBanners.map((b, idx) => (
                <div
                  key={b.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14,
                    flexWrap: 'wrap',
                    padding: 14,
                    border: '1px solid #E2E8F0',
                    borderRadius: 12,
                    background: b.is_active ? '#FFFFFF' : '#F8FAFC',
                    opacity: b.is_active ? 1 : 0.7
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <img
                      src={resolveAssetUrl(b.desktop_img, { width: 260 })}
                      alt={b.name}
                      style={{
                        width: 124,
                        height: 52,
                        objectFit: 'cover',
                        borderRadius: 8,
                        border: '1px solid #E2E8F0'
                      }}
                    />
                    <img
                      src={resolveAssetUrl(b.mobile_img, { width: 120 })}
                      alt={`${b.name} móvil`}
                      style={{
                        width: 40,
                        height: 52,
                        objectFit: 'cover',
                        borderRadius: 8,
                        border: '1px solid #E2E8F0'
                      }}
                    />
                    <div>
                      <strong style={{ display: 'block', fontSize: '0.93rem' }}>
                        #{idx + 1} — {b.name}
                      </strong>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 5 }}>
                        {isCloudinaryUrl(b.desktop_img) &&
                          isCloudinaryUrl(b.mobile_img) && (
                            <span className="klr-badge klr-badge-emerald">
                              <CheckCircle2 size={12} /> Cloudinary ✓
                            </span>
                          )}
                        <span
                          className={`klr-badge ${
                            b.is_active ? 'klr-badge-gold' : 'klr-badge-crimson'
                          }`}
                        >
                          {b.is_active ? 'Activo' : 'Pausado'}
                        </span>
                        {b.action_type !== 'none' && (
                          <span className="klr-badge" style={{ background: '#EFF6FF', color: '#1D4ED8' }}>
                            Enlace → {b.action_type}: {b.action_target}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="adm-btn adm-btn-icon adm-btn-outline"
                      disabled={idx === 0}
                      onClick={() => handleReorder(idx, -1)}
                      title="Mover arriba"
                    >
                      <ArrowUp size={15} />
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn-icon adm-btn-outline"
                      disabled={idx === sortedBanners.length - 1}
                      onClick={() => handleReorder(idx, 1)}
                      title="Mover abajo"
                    >
                      <ArrowDown size={15} />
                    </button>
                    <button
                      type="button"
                      className={`adm-btn adm-btn-sm ${
                        b.is_active ? 'adm-btn-outline' : 'adm-btn-success-soft'
                      }`}
                      onClick={() => handleToggleActive(b)}
                    >
                      {b.is_active ? <Pause size={14} /> : <Play size={14} />}
                      <span>{b.is_active ? 'Pausar' : 'Activar'}</span>
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn-icon adm-btn-info-soft"
                      onClick={() => {
                        setForm({
                          id: b.id,
                          name: b.name,
                          desktop_img: b.desktop_img,
                          mobile_img: b.mobile_img,
                          action_type: b.action_type || 'none',
                          action_target: b.action_target || '',
                          is_active: b.is_active !== false
                        });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      title="Editar"
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      type="button"
                      className="adm-btn adm-btn-icon adm-btn-danger-soft"
                      onClick={() => handleDelete(b)}
                      title="Eliminar"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
