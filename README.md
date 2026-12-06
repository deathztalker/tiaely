# Completos Tía Eli — La Campiña, Talca

Landing page HD/4K responsiva con sistema automatizado de pedidos (**Retiro en local** y **Delivery**) para **Completos Tía Eli**, ubicado en **Calle Nueve Oriente, sector La Campiña, Talca, Región del Maule**.

## Funcionalidades principales

- **Estado y reloj de Talca en tiempo real (`America/Santiago`):** Indica automáticamente si el local está **Abierto** o **Cerrado**, contemplando los turnos trasnoche de viernes y sábado hasta las **04:00 AM**.
- **Carta interactiva con buscador, Lightbox HD y personalizador:**
  - Filtro instantáneo por texto y categorías (*Promos*, *Completos y As*, *Churrascos y Hamburguesas*, *Papas y Chorrillanas*, *Bebidas*).
  - Selector de pan estilo talquino (*Pan a baño maría* / *Pan tostado*).
  - Visor **Lightbox HD** para ampliar fotos desde los clásicos y desde la carta, más modal personalizador para sumar extras (*Extra palta*, *Extra queso fundido*, *Extra tocino*, *Pote mayo casera*) o marcar preferencias (*Sin tomate*, *Sin mayo*, etc.).
- **Checkout automatizado de 3 pasos (Retiro o Delivery):**
  - **Retiro en local ($0):** Elección de tiempo estimado o programación de hora exacta.
  - **Delivery Talca:** Selector de zonas con tarifa automática, barra de progreso para envío gratis en La Campiña sobre `$12.000`, ingreso de dirección/referencia y botón para adjuntar **ubicación GPS**.
  - **Pago, historial y WhatsApp directo:** Cálculo automático de vuelto para efectivo, ticket `#TE-XXXX`, historial de últimos pedidos en el dispositivo (*Repetir pedido*), opción **Deshacer** al vaciar el carrito, impresión/PDF y globo flotante de **WhatsApp** con forma de completo.
  - **Eslogan oficial:** *«Donde la noche talquina se arregla con un completo.»*

---

## Estructura del repositorio

```text
tiaely/
├── index.html                  # Página principal semántica + JSON-LD + PWA manifest
├── 404.html                    # Página 404 para GitHub Pages
├── manifest.webmanifest        # Manifiesto Web App (PWA)
├── robots.txt                  # Reglas de indexación
├── sitemap.xml                 # Sitemap XML público
├── .nojekyll                   # Desactiva procesamiento Jekyll en GitHub Pages
├── .gitattributes              # Normalización LF y archivos binarios
├── .gitignore
├── .github/workflows/deploy.yml# Deploy automático a GitHub Pages
├── design-system/
│   └── MASTER.md               # Design System UI/UX Pro Max (WCAG AA+, tokens, checklist)
├── css/
│   └── styles.css              # Sistema visual HD/4K responsivo (320px a 3840px)
├── js/
│   ├── data.js                 # Configuración editable del negocio, zonas y carta
│   ├── order-engine.js         # Motor puro de horarios, totales, validación y ticket WhatsApp
│   └── app.js                  # Controlador interactivo de UI y checkout
└── assets/
    ├── favicon.svg
    ├── favicon-32x32.png
    ├── apple-touch-icon.png
    ├── icon-192.png
    ├── icon-512.png
    ├── hero-completo.jpg
    ├── menu-churrasco.jpg
    ├── menu-papas.jpg
    ├── menu-promos.jpg
    ├── menu-bebidas.svg
    └── ambiente-local.jpg
```

---

## Cómo editar precios, zonas de delivery, horarios o contacto

Toda la configuración del negocio está centralizada en [`js/data.js`](js/data.js) (100% estático, sin compilación):

1. Abre [`js/data.js`](js/data.js).
2. Modifica `BUSINESS` para actualizar teléfono, enlaces de mapa o dirección.
3. Modifica `DELIVERY_CONFIG` para ajustar sectores, tarifas de despacho o monto mínimo de envío gratis.
4. Modifica `MENU_ITEMS` para cambiar nombres, descripciones, precios en CLP o agregar nuevos productos.
5. Para usar fotos reales del local, reemplaza los archivos dentro de `assets/` manteniendo los mismos nombres (`hero-completo.jpg`, `menu-churrasco.jpg`, `menu-papas.jpg`, `menu-promos.jpg`, `ambiente-local.jpg`).

---

## Publicar en GitHub Pages (`deathztalker/tiaely`)

1. Haz push de la rama `main` (con **Push origin** en GitHub Desktop o `git push origin main`).
2. En GitHub abre tu repositorio `deathztalker/tiaely` y entra a **Settings → Pages**.
3. En **Build and deployment → Source**, elige **GitHub Actions**.
4. Cada push a `main` ejecutará `.github/workflows/deploy.yml` y publicará automáticamente el sitio en `https://deathztalker.github.io/tiaely/`.
