import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Quote } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export default function TestimonialsAndFaq() {
  const { testimonials, faqs } = useStore();
  const [openId, setOpenId] = useState(null);

  const activeTestimonials = testimonials.filter((t) => t.is_active !== false);
  const activeFaqs = faqs.filter((f) => f.is_active !== false);

  return (
    <div className="klr-container">
      {activeTestimonials.length > 0 && (
        <section className="klr-section">
          <div className="klr-section-head">
            <div>
              <div className="klr-eyebrow">Confianza en Toda Bolivia</div>
              <h2 className="klr-section-title">Experiencias Kaldirev</h2>
            </div>
          </div>

          <div className="klr-testimonials-grid">
            {activeTestimonials.map((t) => (
              <article key={t.id} className="klr-testimonial-card">
                <Quote size={18} color="#C8A45D" />
                <p
                  style={{
                    margin: 0,
                    fontSize: '0.9rem',
                    color: 'var(--ink-secondary)',
                    lineHeight: 1.55
                  }}
                >
                  “{t.comment}”
                </p>
                <div style={{ marginTop: 'auto', paddingTop: 6 }}>
                  <strong style={{ fontSize: '0.88rem', display: 'block' }}>
                    {t.author_name}
                  </strong>
                  <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                    {t.city}
                    {t.product_name ? ` • ${t.product_name}` : ''}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeFaqs.length > 0 && (
        <section className="klr-section">
          <div className="klr-section-head">
            <div>
              <div className="klr-eyebrow">Resolvemos tus Dudas</div>
              <h2 className="klr-section-title">Preguntas Frecuentes</h2>
            </div>
          </div>

          <div className="klr-faq-list">
            {activeFaqs.map((faq) => {
              const isOpen = openId === faq.id;
              return (
                <div key={faq.id} className="klr-faq-item">
                  <button
                    type="button"
                    className="klr-faq-q"
                    onClick={() => setOpenId(isOpen ? null : faq.id)}
                    aria-expanded={isOpen}
                  >
                    <span>{faq.question}</span>
                    {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                  {isOpen && <div className="klr-faq-a">{faq.answer}</div>}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
