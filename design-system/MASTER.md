# Design System Master — Completos Tía Eli

Fuente única de verdad basada en la metodología **UI/UX Pro Max** (perfil *Restaurant / Food & Dining*) para el sitio web de **Completos Tía Eli** (`La Campiña, Talca`).

---

## 1. Dirección Visual y Estilo

- **Estilo principal:** *Warm Minimalism + Photography-Forward* ("Noche Talquina").
- **Eslogan oficial:** *«Donde la noche talquina se arregla con un completo.»*
- **Iconografía y Favicon:** Emblema nocturno propio en `assets/favicon.svg` + set PNG supersampleado 4× (`favicon-32x32.png`, `apple-touch-icon.png` 180×180, `icon-192.png`, `icon-512.png`) e iconografía UI vectorial estilo Lucide en todos los controles.
- **Objetivo de conversión:** Despertar apetito inmediato mediante fotografía gastronómica protagonista, jerarquía clara entre **Retiro en el local ($0)** y **Despacho a domicilio**, y un flujo sin fricción hacia WhatsApp.
- **Tono:** Cercano, nocturno, cálido y auténticamente chileno/talquino.

---

## 2. Paleta de Colores y Contraste WCAG 2.1 (Mínimo AA 4.5:1)

| Token CSS | Hex | Rol | Contraste mínimo verificado |
| :--- | :--- | :--- | :--- |
| `--bg-base` | `#0E0B09` | Fondo principal asfalto cálido nocturno | Base |
| `--bg-surface` | `#17120F` | Superficie de secciones y tarjetas | Base elevada |
| `--bg-elevated` | `#211A16` | Superficie de tarjetas internas y modales | Base elevada |
| `--bg-card-hover` | `#2B221D` | Estado hover de tarjetas | Base hover |
| `--text-primary` | `#FAF3E8` | Pan tibio / crema — titulares y texto principal | `≥ 14.5:1` (AAA) sobre `#211A16` |
| `--text-secondary` | `#D8C8B8` | Descripciones y párrafos secundarios | `≥ 9.5:1` (AAA) sobre `#211A16` |
| `--text-muted` | `#B7A596` | Metadatos, etiquetas sutiles y notas | `≥ 6.4:1` (AA+) sobre `#211A16` |
| `--accent-mustard` | `#F5B82E` | Mostaza dorada — CTA primario y precios | `≥ 10.1:1` (AAA) con `#16100D` |
| `--accent-tomato` | `#E04632` | Tomate fresco — badges trasnoche y alertas | Alto contraste con `#16100D` / `#FFE2DD` |
| `--accent-avocado` | `#6FA84B` | Palta cremosa — estado abierto y progreso | Alto contraste con `#C2ECA0` |
| `--accent-whatsapp` | `#25D366` | Acción final de envío por WhatsApp | `≥ 8.8:1` (AAA) con `#052611` |

---

## 3. Emparejamiento Tipográfico (Culinario Editorial + UI)

- **Display / Titulares (`--font-display`):** `Fraunces` (`600`, `700`, `italic 600`) — aporta calidez artesanal y carácter gastronómico en titulares y acentos `.editorial-italic`.
- **Cuerpo / Interfaz (`--font-body`):** `Plus Jakarta Sans` (`400`, `500`, `600`, `700`) — máxima legibilidad en cartas, precios (`font-variant-numeric: tabular-nums`) y formularios de checkout.

---

## 4. Fondo Atmosférico, Layout, Ergonomía Táctil y Movimiento

- **Escenario nocturno multicapa (`#ambient-stage`):**
  - Orbes bokeh volumétricos cálidos (`--amber`, `--ember`, `--herb`) con deriva GPU (`orbFloatA/B/C`).
  - Retícula editorial sutil (`.ambient-grid`) + textura orgánica *film-grain* (`.ambient-grain`) + partículas cálidas en `#ember-canvas` (pausadas automáticamente en pestañas ocultas o bajo `prefers-reduced-motion`).
  - Superficies glassmórficas cálidas (`rgba(23, 18, 15, 0.84)`, `backdrop-filter: blur(12px)`) con borde superior especular.
- **Flujo secuencial:** Hero *Photography-Forward* (con backdrop integrado y cuenta regresiva en vivo) → **Franja Marquee** → **Bento Grid "Los clásicos de la Tía Eli"** → Carta Interactiva con buscador, visor **Lightbox HD** (`#photo-lightbox`) y personalizador → Historia de barrio → Respaldo real Google (`4,7 ★`, `18 opiniones`) → Horarios en vivo + Mapa → Preguntas Frecuentes (`#preguntas`).
- **Ergonomía táctil (`≥ 44×44px`):** Botones de acción, controles `+ / -`, cierre de modales, tabs de categorías y chips interactivos respetan objetivos táctiles cómodos sin desbordes horizontales (`320px` a `3840px` 4K).
- **Movimiento sin saltos bruscos:**
  - `#cart-drawer`: deslizamiento suave `280ms cubic-bezier(0.22, 1, 0.36, 1)` mediante `.is-open`.
  - `#customizer-modal`: transición suave de escala/elevación mediante `.is-open`.
  - Respeto estricto a `@media (prefers-reduced-motion: reduce)`.

---

## 5. Anti-Patrones Prohibidos

- Nunca usar azules corporativos fríos o grises clínicos como color dominante en comida.
- Nunca colocar texto sobre fotografía sin scrim degradado oscuro que garantice contraste `≥ 4.5:1`.
- Nunca usar emojis crudos ni texto plano (`×`, `✓`, `★`) como íconos de UI cuando corresponden SVGs vectoriales nítidos.
- Nunca abrir o cerrar drawers/modales con transiciones de `0ms`.
- Nunca inventar reseñas de clientes falsas: mantener únicamente los datos verificados de Google Maps.

---

## 6. Pre-Delivery Checklist

- [x] Contraste WCAG `≥ 4.5:1` verificado matemáticamente en todos los pares texto/fondo.
- [x] `cursor: pointer` y targets táctiles cómodos (`≥ 44px` en móvil/puntero grueso).
- [x] `fetchpriority="high"` en imagen LCP del Hero + dimensiones explícitas `width`/`height`.
- [x] `Fraunces` + `Plus Jakarta Sans` cargadas con `display=swap`.
- [x] Modales/drawers accesibles (`aria-hidden`, restauración de foco, tecla `Escape`).
- [x] Sin overflow horizontal de `320px` a `3840px` (4K).
