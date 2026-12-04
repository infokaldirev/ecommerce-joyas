import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Save,
  Settings,
  MessageSquareQuote,
  HelpCircle,
  MessageCircle,
  AlertCircle,
  Sparkles,
  KeyRound,
  CheckCircle2,
  ExternalLink,
  Loader2
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useStore } from '../../context/StoreContext';
import {
  getLocalGeminiApiKey,
  setLocalGeminiApiKey,
  testGeminiApiKey
} from '../../lib/jewelryAi';

export default function AdminContentTab() {
  const { testimonials, faqs, settings, fetchStoreData, showToast } = useStore();

  const [newTest, setNewTest] = useState({
    author_name: '',
    city: 'Santa Cruz',
    rating: 5,
    product_name: '',
    comment: ''
  });

  const [newFaq, setNewFaq] = useState({
    question: '',
    answer: ''
  });

  const [settingsDraft, setSettingsDraft] = useState(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [geminiKey, setGeminiKey] = useState(() => getLocalGeminiApiKey());
  const [testingAi, setTestingAi] = useState(false);
  const [aiStatusMsg, setAiStatusMsg] = useState('');

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  const handleSaveGeminiKey = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setAiStatusMsg('');
    const clean = geminiKey.trim();

    if (!clean) {
      setLocalGeminiApiKey('');
      setAiStatusMsg('Clave local eliminada. El panel usará la Edge Function analyze-jewelry de Supabase.');
      showToast('Clave local de IA eliminada');
      return;
    }

    setTestingAi(true);
    try {
      await testGeminiApiKey(clean);
      setLocalGeminiApiKey(clean);
      setAiStatusMsg('✓ Gemini Vision conectado correctamente en este dispositivo.');
      showToast('✨ Asistente IA conectado correctamente');
    } catch (err) {
      setErrorMsg(`Error validando clave de Gemini: ${err.message}`);
    } finally {
      setTestingAi(false);
    }
  };

  const handleAddTestimonial = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!newTest.author_name.trim() || !newTest.comment.trim()) return;
    const { error } = await supabase.from('testimonials').insert({
      author_name: newTest.author_name.trim(),
      city: newTest.city.trim(),
      rating: Number(newTest.rating || 5),
      product_name: newTest.product_name.trim(),
      comment: newTest.comment.trim(),
      display_order: testimonials.length + 1
    });
    if (error) {
      setErrorMsg(`Error guardando opinión: ${error.message}`);
      return;
    }
    setNewTest({
      author_name: '',
      city: 'Santa Cruz',
      rating: 5,
      product_name: '',
      comment: ''
    });
    showToast('Opinión publicada ✓');
    await fetchStoreData({ silent: true });
  };

  const handleDeleteTestimonial = async (id) => {
    const { error } = await supabase.from('testimonials').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    showToast('Opinión eliminada');
    await fetchStoreData({ silent: true });
  };

  const handleAddFaq = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!newFaq.question.trim() || !newFaq.answer.trim()) return;
    const { error } = await supabase.from('faqs').insert({
      question: newFaq.question.trim(),
      answer: newFaq.answer.trim(),
      display_order: faqs.length + 1
    });
    if (error) {
      setErrorMsg(`Error guardando FAQ: ${error.message}`);
      return;
    }
    setNewFaq({ question: '', answer: '' });
    showToast('Pregunta frecuente publicada ✓');
    await fetchStoreData({ silent: true });
  };

  const handleDeleteFaq = async (id) => {
    const { error } = await supabase.from('faqs').delete().eq('id', id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    showToast('FAQ eliminada');
    await fetchStoreData({ silent: true });
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSavingSettings(true);
    try {
      const rows = [
        'whatsapp_number',
        'free_shipping_min_bs',
        'announcement_bar',
        'admin_password'
      ].map((key) => ({
        key,
        value: String(settingsDraft[key] ?? '')
      }));

      const { error } = await supabase
        .from('settings')
        .upsert(rows, { onConflict: 'key' });

      if (error) {
        setErrorMsg(`Error guardando configuración: ${error.message}`);
        return;
      }
      showToast('Configuración guardada ✓');
      await fetchStoreData({ silent: true });
    } finally {
      setSavingSettings(false);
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

      {/* Configuración General con Vista Previa */}
      <form className="adm-card" onSubmit={handleSaveSettings}>
        <div className="adm-card-header">
          <h3 className="adm-card-title">
            <Settings size={18} color="#9A7B3B" />
            Configuración General de Kaldirev Joyas
          </h3>
          <button
            type="submit"
            className="adm-btn adm-btn-primary"
            disabled={savingSettings}
          >
            <Save size={15} />
            <span>{savingSettings ? 'Guardando...' : 'Guardar Ajustes'}</span>
          </button>
        </div>

        <div className="adm-card-body">
          <div className="klr-form-grid">
            <div className="klr-field">
              <label>WhatsApp Oficial de Ventas (con 591)</label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  className="klr-input"
                  placeholder="59170000000"
                  value={settingsDraft.whatsapp_number || ''}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      whatsapp_number: e.target.value
                    })
                  }
                />
                <button
                  type="button"
                  className="adm-btn adm-btn-success-soft"
                  title="Probar enlace de WhatsApp"
                  onClick={() => {
                    const num = String(settingsDraft.whatsapp_number || '').replace(/[^\d]/g, '');
                    if (num) window.open(`https://wa.me/${num}`, '_blank', 'noopener,noreferrer');
                  }}
                >
                  <MessageCircle size={15} /> Probar
                </button>
              </div>
            </div>

            <div className="klr-field">
              <label>Envío Gratis a partir de (Bs.)</label>
              <input
                type="number"
                className="klr-input"
                value={settingsDraft.free_shipping_min_bs || '300'}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    free_shipping_min_bs: e.target.value
                  })
                }
              />
            </div>

            <div className="klr-field full">
              <label>Texto de la barra superior de anuncios</label>
              <input
                type="text"
                className="klr-input"
                value={settingsDraft.announcement_bar || ''}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    announcement_bar: e.target.value
                  })
                }
              />
              {settingsDraft.announcement_bar && (
                <div
                  style={{
                    marginTop: 6,
                    padding: '7px 12px',
                    borderRadius: 8,
                    background: 'linear-gradient(90deg, #0B1F3A 0%, #153E75 50%, #0B1F3A 100%)',
                    color: '#FAF9F7',
                    fontSize: '0.76rem',
                    textAlign: 'center'
                  }}
                >
                  Vista previa: ✨ {settingsDraft.announcement_bar}
                </div>
              )}
            </div>

            <div className="klr-field">
              <label>Contraseña Maestra del Panel (#admin)</label>
              <input
                type="text"
                className="klr-input"
                value={settingsDraft.admin_password || ''}
                onChange={(e) =>
                  setSettingsDraft({
                    ...settingsDraft,
                    admin_password: e.target.value
                  })
                }
              />
            </div>
          </div>
        </div>
      </form>

      {/* Asistente IA para Joyas (Gemini Vision) */}
      <form className="adm-card" onSubmit={handleSaveGeminiKey}>
        <div className="adm-card-header">
          <h3 className="adm-card-title">
            <Sparkles size={18} color="#9A7B3B" />
            Asistente IA para Subir Joyas (Gemini Vision)
          </h3>
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="adm-btn adm-btn-sm adm-btn-info-soft"
          >
            <ExternalLink size={14} />
            <span>Obtener API Key gratis</span>
          </a>
        </div>

        <div className="adm-card-body">
          <p style={{ margin: '0 0 12px', fontSize: '0.84rem', color: '#475569' }}>
            Al subir la foto de una joya en <strong>Catálogo → Nueva Joya</strong>, la IA detecta la pieza y rellena automáticamente el nombre, categoría, material, tallas, descripción y SKU.
          </p>

          {aiStatusMsg && (
            <div className="adm-alert adm-alert-success" style={{ marginBottom: 12 }}>
              <CheckCircle2 size={17} />
              <span>{aiStatusMsg}</span>
            </div>
          )}

          <div className="klr-form-grid">
            <div className="klr-field full">
              <label>
                <KeyRound size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                Gemini API Key (privada, se guarda solo en este navegador)
              </label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="password"
                  className="klr-input"
                  style={{ flex: '1 1 260px' }}
                  placeholder="AQ... o AIzaSy... (deja vacío si usas Supabase Edge Function)"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                />
                <button
                  type="submit"
                  className="adm-btn adm-btn-primary"
                  disabled={testingAi}
                >
                  {testingAi ? (
                    <>
                      <Loader2 size={15} className="spin" />
                      <span>Probando...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={15} />
                      <span>Guardar y Probar</span>
                    </>
                  )}
                </button>
              </div>
              <span style={{ fontSize: '0.75rem', color: '#64748B', marginTop: 4 }}>
                Por seguridad, esta clave nunca se guarda en la base pública de la tienda. Para usar IA desde cualquier celular sin pegar la clave en cada dispositivo, despliega la Edge Function <code>supabase/functions/analyze-jewelry</code> con el secreto <code>GEMINI_API_KEY</code>.
              </span>
            </div>
          </div>
        </div>
      </form>

      {/* 2 Columnas: Opiniones + FAQs */}
      <div className="adm-grid-2">
        <div className="adm-card">
          <div className="adm-card-header">
            <h3 className="adm-card-title">
              <MessageSquareQuote size={18} color="#0F766E" />
              Opiniones ({testimonials.length})
            </h3>
          </div>
          <div className="adm-card-body">
            <form onSubmit={handleAddTestimonial} className="klr-form-grid" style={{ marginBottom: 16 }}>
              <div className="klr-field">
                <label>Cliente *</label>
                <input
                  type="text"
                  className="klr-input"
                  placeholder="Ej. Mariana L."
                  value={newTest.author_name}
                  onChange={(e) =>
                    setNewTest({ ...newTest, author_name: e.target.value })
                  }
                  required
                />
              </div>
              <div className="klr-field">
                <label>Ciudad</label>
                <input
                  type="text"
                  className="klr-input"
                  value={newTest.city}
                  onChange={(e) => setNewTest({ ...newTest, city: e.target.value })}
                />
              </div>
              <div className="klr-field full">
                <label>Joya comprada (opcional)</label>
                <input
                  type="text"
                  className="klr-input"
                  placeholder="Ej. Anillo Solitario Lumina Plata 925"
                  value={newTest.product_name}
                  onChange={(e) =>
                    setNewTest({ ...newTest, product_name: e.target.value })
                  }
                />
              </div>
              <div className="klr-field full">
                <label>Testimonio *</label>
                <textarea
                  className="klr-textarea"
                  rows={2}
                  value={newTest.comment}
                  onChange={(e) =>
                    setNewTest({ ...newTest, comment: e.target.value })
                  }
                  required
                />
              </div>
              <div className="klr-field full">
                <button type="submit" className="adm-btn adm-btn-primary">
                  <Plus size={15} /> Agregar Opinión
                </button>
              </div>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {testimonials.map((t) => (
                <div
                  key={t.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: 10,
                    borderRadius: 10,
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0'
                  }}
                >
                  <div style={{ fontSize: '0.84rem' }}>
                    <strong>{t.author_name}</strong> ({t.city})
                    <div style={{ color: '#475569', marginTop: 2 }}>“{t.comment}”</div>
                  </div>
                  <button
                    type="button"
                    className="adm-btn adm-btn-icon adm-btn-danger-soft"
                    onClick={() => handleDeleteTestimonial(t.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="adm-card">
          <div className="adm-card-header">
            <h3 className="adm-card-title">
              <HelpCircle size={18} color="#2563EB" />
              Preguntas Frecuentes ({faqs.length})
            </h3>
          </div>
          <div className="adm-card-body">
            <form onSubmit={handleAddFaq} className="klr-form-grid" style={{ marginBottom: 16 }}>
              <div className="klr-field full">
                <label>Pregunta *</label>
                <input
                  type="text"
                  className="klr-input"
                  placeholder="Ej. ¿Cómo sé mi talla de anillo?"
                  value={newFaq.question}
                  onChange={(e) =>
                    setNewFaq({ ...newFaq, question: e.target.value })
                  }
                  required
                />
              </div>
              <div className="klr-field full">
                <label>Respuesta *</label>
                <textarea
                  className="klr-textarea"
                  rows={2}
                  value={newFaq.answer}
                  onChange={(e) => setNewFaq({ ...newFaq, answer: e.target.value })}
                  required
                />
              </div>
              <div className="klr-field full">
                <button type="submit" className="adm-btn adm-btn-primary">
                  <Plus size={15} /> Agregar Pregunta
                </button>
              </div>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {faqs.map((f) => (
                <div
                  key={f.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: 10,
                    padding: 10,
                    borderRadius: 10,
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0'
                  }}
                >
                  <div style={{ fontSize: '0.84rem' }}>
                    <strong style={{ display: 'block' }}>{f.question}</strong>
                    <span style={{ color: '#475569' }}>{f.answer}</span>
                  </div>
                  <button
                    type="button"
                    className="adm-btn adm-btn-icon adm-btn-danger-soft"
                    onClick={() => handleDeleteFaq(f.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
