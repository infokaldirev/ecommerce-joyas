# Kaldirev Joyas — Tienda Online de Joyería

Tienda online de joyería en **Plata Ley 925**, enchapado fino y sets de regalo en Bolivia, construida con **React + Vite + Supabase + Cloudinary** y asistente **Gemini Vision** integrado en el Panel Administrador (`#admin`).

## Desarrollo local

```bash
npm install
npm run dev
```

## Variables de entorno (`.env`)

Copia `.env.example` a `.env` y completa tus credenciales:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_CLOUDINARY_CLOUD_NAME`
- `VITE_CLOUDINARY_UPLOAD_PRESET`
- `VITE_CLOUDINARY_FOLDER`

## Despliegue en Render (Static Site)

Este repositorio incluye `render.yaml` listo para desplegar como **Static Site** en Render:

- **Build Command:** `npm install && npm run build`
- **Publish Directory:** `dist`
- **Rewrite Rule (SPA):** `/*` → `/index.html`
- Configura las 5 variables `VITE_*` en **Environment** dentro de Render.
