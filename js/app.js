import {
  WEEKLY_SCHEDULE,
  DELIVERY_CONFIG,
  PAYMENT_METHODS,
  BREAD_STYLES,
  ITEM_EXTRAS,
  MENU_CATEGORIES,
  MENU_ITEMS,
} from './data.js';
import {
  formatCLP,
  getSantiagoParts,
  getBusinessStatus,
  computeLineKey,
  getLineUnitPrice,
  calculateOrderTotals,
  generateOrderCode,
  validateCheckout,
  buildOrderTicketText,
  buildWhatsAppOrderUrl,
} from './order-engine.js';

const STATE_KEY = 'tia_eli_checkout_v2';
const HISTORY_KEY = 'tia_eli_history_v1';

const escapeHtml = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const getDefaultPickupTime = () => {
  const future = new Date(Date.now() + 45 * 60000);
  const { hour, minute } = getSantiagoParts(future);
  const roundedMin = Math.ceil(minute / 5) * 5;
  const finalHour = (hour + Math.floor(roundedMin / 60)) % 24;
  const finalMin = roundedMin % 60;
  return `${String(finalHour).padStart(2, '0')}:${String(finalMin).padStart(2, '0')}`;
};

let lastFocusedEl = null;
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let currentFoodTip = '¿Un Completo por WhatsApp?';

const state = {
  activeCategory: 'all',
  searchQuery: '',
  defaultBreadStyle: 'vapor',
  step: 1, // 1=Pedido, 2=Entrega, 3=Pago, 4=Confirmación
  lines: [], // [{ key, itemId, breadStyleId, extrasIds, removedTags, qty }]
  fulfillmentMode: 'retiro',
  pickupEta: DELIVERY_CONFIG.pickupEtaOptions[0],
  pickupCustomTime: getDefaultPickupTime(),
  deliveryZoneId: DELIVERY_CONFIG.zones[0].id,
  address: '',
  addressRef: '',
  gpsCoords: null,
  customerName: '',
  customerPhone: '',
  paymentMethod: 'efectivo',
  cashGiven: '',
  notes: '',
  lastConfirmedOrder: null,
};

let orderHistory = [];

// Estado temporal del modal personalizador
const customizerState = {
  itemId: null,
  breadStyleId: 'vapor',
  extrasIds: new Set(),
  removedTags: new Set(),
  qty: 1,
};

const loadPersisted = () => {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.lines)) state.lines = parsed.lines;
      if (parsed.defaultBreadStyle) state.defaultBreadStyle = parsed.defaultBreadStyle;
      if (parsed.fulfillmentMode === 'retiro' || parsed.fulfillmentMode === 'delivery') {
        state.fulfillmentMode = parsed.fulfillmentMode;
      }
      if (parsed.pickupEta && DELIVERY_CONFIG.pickupEtaOptions.includes(parsed.pickupEta)) {
        state.pickupEta = parsed.pickupEta;
      }
      if (typeof parsed.pickupCustomTime === 'string') state.pickupCustomTime = parsed.pickupCustomTime;
      if (parsed.deliveryZoneId) state.deliveryZoneId = parsed.deliveryZoneId;
      if (typeof parsed.address === 'string') state.address = parsed.address;
      if (typeof parsed.addressRef === 'string') state.addressRef = parsed.addressRef;
      if (typeof parsed.customerName === 'string') state.customerName = parsed.customerName;
      if (typeof parsed.customerPhone === 'string') state.customerPhone = parsed.customerPhone;
      if (parsed.paymentMethod) state.paymentMethod = parsed.paymentMethod;
    }

    const histRaw = localStorage.getItem(HISTORY_KEY);
    if (histRaw) {
      const parsedHist = JSON.parse(histRaw);
      if (Array.isArray(parsedHist)) orderHistory = parsedHist.slice(0, 3);
    }
  } catch {
    // Ignorar en navegación privada restringida
  }
};

const savePersisted = () => {
  try {
    localStorage.setItem(
      STATE_KEY,
      JSON.stringify({
        lines: state.lines,
        defaultBreadStyle: state.defaultBreadStyle,
        fulfillmentMode: state.fulfillmentMode,
        pickupEta: state.pickupEta,
        pickupCustomTime: state.pickupCustomTime,
        deliveryZoneId: state.deliveryZoneId,
        address: state.address,
        addressRef: state.addressRef,
        customerName: state.customerName,
        customerPhone: state.customerPhone,
        paymentMethod: state.paymentMethod,
      })
    );
  } catch {
    // Ignorar
  }
};

const saveOrderToHistory = (orderSnapshot) => {
  orderHistory = [orderSnapshot, ...orderHistory].slice(0, 3);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(orderHistory));
  } catch {
    // Ignorar
  }
};

const els = {
  headerStatusPill: document.getElementById('header-status-pill'),
  heroStatusPill: document.getElementById('hero-status-pill'),
  heroStatusDetail: document.getElementById('hero-status-detail'),
  heroCountdown: document.getElementById('hero-countdown'),
  talcaClock: document.getElementById('talca-clock'),
  scheduleStatusPill: document.getElementById('schedule-status-pill'),
  scheduleList: document.getElementById('schedule-list'),

  heroModeSwitch: document.getElementById('hero-mode-switch'),
  heroModeNote: document.getElementById('hero-mode-note'),
  repeatLastOrderBtn: document.getElementById('repeat-last-order-btn'),
  shareSiteBtn: document.getElementById('share-site-btn'),
  copyAddressBtn: document.getElementById('copy-address-btn'),
  checkoutMiniBar: document.getElementById('checkout-mini-bar'),
  checkoutMiniCount: document.getElementById('checkout-mini-count'),
  checkoutMiniSubtotal: document.getElementById('checkout-mini-subtotal'),
  destacadosSection: document.getElementById('destacados'),
  siteHeader: document.querySelector('.site-header'),
  scrollProgress: document.getElementById('scroll-progress'),
  heroPhotoFrame: document.getElementById('hero-photo-frame'),
  backToTopBtn: document.getElementById('back-to-top'),
  waTooltip: document.querySelector('#completo-chat-btn .completo-bubble-tip'),
  emberCanvas: document.getElementById('ember-canvas'),

  photoLightbox: document.getElementById('photo-lightbox'),
  closeLightboxBtn: document.getElementById('close-lightbox-btn'),
  lightboxImg: document.getElementById('lightbox-img'),
  lightboxTitle: document.getElementById('lightbox-title'),
  lightboxPrice: document.getElementById('lightbox-price'),
  lightboxDesc: document.getElementById('lightbox-desc'),
  lightboxCustomizeBtn: document.getElementById('lightbox-customize-btn'),
  lightboxAddBtn: document.getElementById('lightbox-add-btn'),

  menuSearch: document.getElementById('menu-search'),
  menuSearchClear: document.getElementById('menu-search-clear'),
  categoryTabs: document.getElementById('category-tabs'),
  breadToggle: document.getElementById('bread-toggle'),
  breadDesc: document.getElementById('bread-description'),
  menuResultsMeta: document.getElementById('menu-results-meta'),
  menuGrid: document.getElementById('menu-grid'),

  headerCartCount: document.getElementById('header-cart-count'),
  openCartBtn: document.getElementById('open-cart-btn'),
  closeCartBtn: document.getElementById('close-cart-btn'),
  modalBackdrop: document.getElementById('modal-backdrop'),
  cartDrawer: document.getElementById('cart-drawer'),
  drawerBody: document.querySelector('#cart-drawer .drawer-body'),
  checkoutStepper: document.getElementById('checkout-stepper'),

  stepPanel1: document.getElementById('step-panel-1'),
  stepPanel2: document.getElementById('step-panel-2'),
  stepPanel3: document.getElementById('step-panel-3'),
  orderConfirmation: document.getElementById('order-confirmation'),
  drawerFooter: document.getElementById('drawer-footer'),

  freeDeliveryBanner: document.getElementById('free-delivery-banner'),
  freeDeliveryText: document.getElementById('free-delivery-text'),
  freeDeliveryBar: document.getElementById('free-delivery-bar'),
  cartEmpty: document.getElementById('cart-empty'),
  cartItems: document.getElementById('cart-items'),
  upsellBox: document.getElementById('upsell-box'),
  upsellList: document.getElementById('upsell-list'),
  historyBox: document.getElementById('history-box'),
  historyList: document.getElementById('history-list'),

  pickupFields: document.getElementById('pickup-fields'),
  pickupEta: document.getElementById('pickup-eta'),
  pickupCustomTimeWrap: document.getElementById('pickup-custom-time-wrap'),
  pickupCustomTime: document.getElementById('pickup-custom-time'),
  deliveryFields: document.getElementById('delivery-fields'),
  deliveryZone: document.getElementById('delivery-zone'),
  deliveryAddress: document.getElementById('delivery-address'),
  deliveryRef: document.getElementById('delivery-ref'),
  errorAddress: document.getElementById('error-address'),
  gpsBtn: document.getElementById('gps-btn'),
  gpsStatus: document.getElementById('gps-status'),

  customerName: document.getElementById('customer-name'),
  errorName: document.getElementById('error-name'),
  customerPhone: document.getElementById('customer-phone'),
  paymentCards: document.getElementById('payment-cards'),
  cashBox: document.getElementById('cash-box'),
  cashGiven: document.getElementById('cash-given'),
  errorCash: document.getElementById('error-cash'),
  cashChangePreview: document.getElementById('cash-change-preview'),
  customerNotes: document.getElementById('customer-notes'),
  checkoutSummaryCard: document.getElementById('checkout-summary-card'),

  cartTotalAmount: document.getElementById('cart-total-amount'),
  footerStep1: document.getElementById('footer-step-1'),
  footerStep2: document.getElementById('footer-step-2'),
  footerStep3: document.getElementById('footer-step-3'),
  toStep2Btn: document.getElementById('to-step-2-btn'),
  clearCartBtn: document.getElementById('clear-cart-btn'),
  backTo1Btn: document.getElementById('back-to-1-btn'),
  toStep3Btn: document.getElementById('to-step-3-btn'),
  backTo2Btn: document.getElementById('back-to-2-btn'),
  confirmOrderBtn: document.getElementById('confirm-order-btn'),

  confirmedCode: document.getElementById('confirmed-code'),
  ticketPreview: document.getElementById('ticket-preview'),
  confirmedWaLink: document.getElementById('confirmed-wa-link'),
  copyTicketBtn: document.getElementById('copy-ticket-btn'),
  printTicketBtn: document.getElementById('print-ticket-btn'),
  newOrderBtn: document.getElementById('new-order-btn'),

  mobileCartBar: document.getElementById('mobile-cart-bar'),
  mobileCartSummary: document.getElementById('mobile-cart-summary'),
  mobileCartTotal: document.getElementById('mobile-cart-total'),

  customizerModal: document.getElementById('customizer-modal'),
  customizerTitle: document.getElementById('customizer-title'),
  customizerSubtitle: document.getElementById('customizer-subtitle'),
  customizerBody: document.getElementById('customizer-body'),
  closeCustomizerBtn: document.getElementById('close-customizer-btn'),
  customizerDecBtn: document.getElementById('customizer-dec-btn'),
  customizerIncBtn: document.getElementById('customizer-inc-btn'),
  customizerQty: document.getElementById('customizer-qty'),
  customizerTotalPrice: document.getElementById('customizer-total-price'),
  customizerAddBtn: document.getElementById('customizer-add-btn'),

  menuToggleBtn: document.getElementById('menu-toggle-btn'),
  mobileNav: document.getElementById('mobile-nav'),
  toastContainer: document.getElementById('toast-container'),
};

const showToast = (message, options = {}) => {
  if (!els.toastContainer) return;
  const { actionLabel = '', onAction = null, duration = actionLabel ? 4600 : 2600 } = options;
  const toast = document.createElement('div');
  toast.className = actionLabel ? 'toast toast--with-action' : 'toast';

  const msgSpan = document.createElement('span');
  msgSpan.textContent = message;
  toast.appendChild(msgSpan);

  if (actionLabel && typeof onAction === 'function') {
    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.className = 'toast-action-btn';
    actionBtn.textContent = actionLabel;
    actionBtn.addEventListener('click', () => {
      toast.remove();
      onAction();
    });
    toast.appendChild(actionBtn);
  }

  els.toastContainer.appendChild(toast);
  window.setTimeout(() => {
    toast.remove();
  }, duration);
};

const scrollDrawerTop = () => {
  if (els.drawerBody) els.drawerBody.scrollTop = 0;
};

const syncBackdrop = () => {
  const drawerOpen = Boolean(els.cartDrawer?.classList.contains('is-open'));
  const customizerOpen = Boolean(els.customizerModal?.classList.contains('is-open'));
  const lightboxOpen = Boolean(els.photoLightbox?.classList.contains('is-open'));
  const anyOpen = drawerOpen || customizerOpen || lightboxOpen;
  if (els.modalBackdrop) {
    els.modalBackdrop.classList.toggle('is-open', anyOpen);
    els.modalBackdrop.setAttribute('aria-hidden', String(!anyOpen));
  }
  document.body.classList.toggle('modal-open', anyOpen);
};

const bumpCartBadge = () => {
  if (!els.headerCartCount) return;
  els.headerCartCount.classList.remove('is-bumping');
  void els.headerCartCount.offsetWidth;
  els.headerCartCount.classList.add('is-bumping');
};

const applyStatusPill = (pillEl, status) => {
  if (!pillEl) return;
  pillEl.classList.toggle('is-open', status.isOpen);
  pillEl.classList.toggle('is-closed', !status.isOpen);
  const label = pillEl.querySelector('.status-label');
  if (label) label.textContent = status.badgeText;
};

const renderScheduleAndStatus = () => {
  const status = getBusinessStatus(new Date());
  applyStatusPill(els.headerStatusPill, status);
  applyStatusPill(els.heroStatusPill, status);
  applyStatusPill(els.scheduleStatusPill, status);

  if (els.heroStatusDetail) els.heroStatusDetail.textContent = status.detailText;
  if (els.heroCountdown) {
    els.heroCountdown.hidden = !status.countdownText;
    els.heroCountdown.textContent = status.countdownText;
  }
  if (els.talcaClock) els.talcaClock.textContent = `Talca ${status.clockText} hrs`;

  if (els.scheduleList) {
    els.scheduleList.innerHTML = WEEKLY_SCHEDULE.map((row) => {
      const isToday = row.dayIndex === status.currentDayIndex;
      const isClosed = row.openHour === null;
      const classes = ['schedule-row', isToday ? 'is-today' : '', isClosed ? 'is-closed-day' : '']
        .filter(Boolean)
        .join(' ');
      return `
        <li class="${classes}">
          <span class="schedule-day">
            <span>${row.dayName}</span>
            ${isToday ? '<span class="today-tag">Hoy</span>' : ''}
            ${row.isLateNight ? '<span class="late-tag">Trasnoche</span>' : ''}
          </span>
          <span class="tabular">${row.label}</span>
        </li>
      `;
    }).join('');
  }
};

const renderHeroFulfillment = () => {
  if (!els.heroModeSwitch) return;
  els.heroModeSwitch.querySelectorAll('[data-mode]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.mode === state.fulfillmentMode);
  });
  if (els.heroModeNote) {
    els.heroModeNote.textContent =
      state.fulfillmentMode === 'delivery'
        ? 'Despacho en La Campiña ($1.000) · Gratis sobre $12.000'
        : 'Pasas directo por 9 Oriente (listo en 15–20 min)';
  }
  if (els.repeatLastOrderBtn) {
    els.repeatLastOrderBtn.hidden = orderHistory.length === 0;
  }
};

const renderCategoryTabs = () => {
  if (!els.categoryTabs) return;
  els.categoryTabs.innerHTML = MENU_CATEGORIES.map((cat) => {
    const active = state.activeCategory === cat.id;
    const count =
      cat.id === 'all'
        ? MENU_ITEMS.length
        : MENU_ITEMS.filter((item) => item.category === cat.id).length;
    return `
      <button
        type="button"
        role="tab"
        aria-selected="${active}"
        class="tab-btn ${active ? 'is-active' : ''}"
        data-category="${cat.id}"
      >
        <span>${cat.label}</span>
        <span class="tab-count tabular">${count}</span>
      </button>
    `;
  }).join('');
};

const renderBreadToggle = () => {
  if (!els.breadToggle) return;
  const current = BREAD_STYLES.find((b) => b.id === state.defaultBreadStyle) || BREAD_STYLES[0];
  if (els.breadDesc) els.breadDesc.textContent = current.description;
  const icons = {
    vapor: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v4M8 4v2M16 4v2"/><rect x="3" y="9" width="18" height="10" rx="5"/></svg>`,
    tostado: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`,
  };
  els.breadToggle.innerHTML = BREAD_STYLES.map((style) => {
    const active = style.id === state.defaultBreadStyle;
    return `
      <button
        type="button"
        class="bread-btn ${active ? 'is-active' : ''}"
        data-bread="${style.id}"
        aria-pressed="${active}"
      >
        ${icons[style.id] || ''}
        <span>${style.shortLabel}</span>
      </button>
    `;
  }).join('');
};

const getItemQtyInCart = (itemId) =>
  state.lines
    .filter((l) => l.itemId === itemId)
    .reduce((sum, l) => sum + l.qty, 0);

const addLineToCart = ({ itemId, breadStyleId, extrasIds = [], removedTags = [], qty = 1 }) => {
  const item = MENU_ITEMS.find((m) => m.id === itemId);
  if (!item) return;

  const effectiveBread = item.supportsBreadStyle ? breadStyleId || state.defaultBreadStyle : null;
  const key = computeLineKey(itemId, effectiveBread, extrasIds, removedTags);
  const existing = state.lines.find((l) => l.key === key);

  if (existing) {
    existing.qty += qty;
  } else {
    state.lines.push({
      key,
      itemId,
      breadStyleId: effectiveBread,
      extrasIds: [...extrasIds].sort(),
      removedTags: [...removedTags].sort(),
      qty,
    });
  }

  savePersisted();
  renderMenu();
  renderCheckout();
  bumpCartBadge();

  const cardToFlash =
    document.querySelector(`#menu-grid [data-quick-inc="${CSS.escape(itemId)}"]`)?.closest('.menu-card') ||
    document.querySelector(`#destacados [data-quick-inc="${CSS.escape(itemId)}"]`)?.closest('.bento-card');
  if (cardToFlash) {
    cardToFlash.classList.remove('is-just-added');
    void cardToFlash.offsetWidth;
    cardToFlash.classList.add('is-just-added');
  }

  showToast(`${item.name} agregado al pedido`);
};

const adjustLineQty = (key, delta) => {
  const idx = state.lines.findIndex((l) => l.key === key);
  if (idx === -1) return;
  state.lines[idx].qty += delta;
  if (state.lines[idx].qty <= 0) {
    state.lines.splice(idx, 1);
  }
  savePersisted();
  renderMenu();
  renderCheckout();
};

const adjustQuickItemQty = (itemId, delta) => {
  if (delta > 0) {
    addLineToCart({ itemId, breadStyleId: state.defaultBreadStyle, qty: 1 });
    return;
  }
  // Quitar de la última línea coincidente
  for (let i = state.lines.length - 1; i >= 0; i -= 1) {
    if (state.lines[i].itemId === itemId) {
      adjustLineQty(state.lines[i].key, -1);
      break;
    }
  }
};

const renderMenu = () => {
  if (!els.menuGrid) return;
  const q = state.searchQuery.trim().toLowerCase();

  const filtered = MENU_ITEMS.filter((item) => {
    const matchesCat = state.activeCategory === 'all' || item.category === state.activeCategory;
    if (!matchesCat) return false;
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q)
    );
  });

  if (els.menuResultsMeta) {
    const hasFilter = q.length > 0 || state.activeCategory !== 'all';
    els.menuResultsMeta.hidden = !hasFilter;
    if (hasFilter) {
      const catObj = MENU_CATEGORIES.find((c) => c.id === state.activeCategory);
      const countLabel = filtered.length === 1 ? '1 producto' : `${filtered.length} productos`;
      if (q.length > 0) {
        els.menuResultsMeta.innerHTML = `<span>Mostrando <strong>${countLabel}</strong> para "<strong>${escapeHtml(state.searchQuery.trim())}</strong>"</span>`;
      } else {
        els.menuResultsMeta.innerHTML = `<span>Mostrando <strong>${countLabel}</strong> en <strong>${escapeHtml(catObj?.label || '')}</strong></span>`;
      }
    }
  }

  if (filtered.length === 0) {
    els.menuGrid.innerHTML = `
      <div class="menu-empty">
        No encontramos productos para "<strong>${escapeHtml(state.searchQuery)}</strong>". Prueba buscando "italiano", "churrasco" o "papas".
        <div class="menu-empty-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-reset-search>Ver toda la carta</button>
        </div>
      </div>
    `;
    return;
  }

  const activeBread =
    BREAD_STYLES.find((b) => b.id === state.defaultBreadStyle) || BREAD_STYLES[0];

  els.menuGrid.innerHTML = filtered
    .map((item, index) => {
      const totalQty = getItemQtyInCart(item.id);
      const badgeHtml = item.badge ? `<span class="menu-badge">${escapeHtml(item.badge)}</span>` : '';
      const breadPill = item.supportsBreadStyle
        ? `<span class="bread-pill-inline">${escapeHtml(activeBread.shortLabel)}</span>`
        : '';
      const slidersSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`;
      const customizeBtn = item.supportsExtras
        ? `<button class="customize-btn" type="button" data-customize="${escapeHtml(item.id)}">${slidersSvg}<span>Personalizar</span></button>`
        : '';

      const qtyOrAdd =
        totalQty > 0
          ? `
            <div class="qty-control" aria-label="Cantidad de ${escapeHtml(item.name)}">
              <button class="qty-btn" type="button" data-quick-dec="${escapeHtml(item.id)}" aria-label="Quitar uno de ${escapeHtml(item.name)}">−</button>
              <span class="qty-value tabular">${totalQty}</span>
              <button class="qty-btn" type="button" data-quick-inc="${escapeHtml(item.id)}" aria-label="Agregar otro ${escapeHtml(item.name)}">+</button>
            </div>
          `
          : `<button class="add-btn" type="button" data-quick-inc="${escapeHtml(item.id)}">+ Agregar</button>`;

      return `
        <article class="menu-card spotlight-card menu-card-enter ${totalQty > 0 ? 'in-cart' : ''}" style="--stagger: ${Math.min(index, 6)};">
          <div class="menu-card-media" role="button" tabindex="0" data-preview-item="${escapeHtml(item.id)}" aria-label="Ver foto ampliada de ${escapeHtml(item.name)}">
            <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" loading="lazy" width="688" height="384" decoding="async" />
            ${badgeHtml}
            <span class="media-zoom-hint" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                <line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>
              </svg>
            </span>
          </div>
          <div class="menu-card-body">
            <div class="menu-card-top">
              <h3 class="menu-card-title">${escapeHtml(item.name)}</h3>
              <span class="menu-card-price tabular">${formatCLP(item.price)}</span>
            </div>
            <p class="menu-card-desc">${escapeHtml(item.description)}</p>
            <div class="menu-card-footer">
              ${breadPill}
              ${customizeBtn}
              <div class="card-actions">
                ${qtyOrAdd}
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
};

/* ==========================================================================
   Modal Personalizador
   ========================================================================== */

const renderCustomizer = () => {
  const item = MENU_ITEMS.find((m) => m.id === customizerState.itemId);
  if (!item || !els.customizerBody) return;

  if (els.customizerTitle) els.customizerTitle.textContent = item.name;
  if (els.customizerSubtitle) {
    els.customizerSubtitle.textContent = `Base ${formatCLP(item.price)} · Ajusta pan, extras o quites`;
  }

  const breadSection = item.supportsBreadStyle
    ? `
      <div>
        <div class="option-section-title">Estilo de pan</div>
        <div class="option-grid">
          ${BREAD_STYLES.map((b) => {
            const active = customizerState.breadStyleId === b.id;
            return `
              <button type="button" class="option-pill ${active ? 'is-selected' : ''}" data-cust-bread="${b.id}">
                <span>${b.shortLabel}</span>
                <span>Incluido</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `
    : '';

  const paidExtrasSection = `
    <div>
      <div class="option-section-title">Adicionales</div>
      <div class="option-grid">
        ${ITEM_EXTRAS.paidExtras
          .map((ex) => {
            const selected = customizerState.extrasIds.has(ex.id);
            return `
              <button type="button" class="option-pill ${selected ? 'is-selected' : ''}" data-cust-extra="${ex.id}">
                <span>${ex.label}</span>
                <span class="tabular">+${formatCLP(ex.price)}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    </div>
  `;

  const tagsSection = `
    <div>
      <div class="option-section-title">Preferencias sin costo</div>
      <div class="option-grid">
        ${ITEM_EXTRAS.freeTags
          .map((tag) => {
            const selected = customizerState.removedTags.has(tag);
            return `
              <button type="button" class="option-pill ${selected ? 'is-selected' : ''}" data-cust-tag="${tag}">
                <span>${tag}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    </div>
  `;

  els.customizerBody.innerHTML = `${breadSection}${paidExtrasSection}${tagsSection}`;

  const unitPrice = getLineUnitPrice({
    itemId: item.id,
    extrasIds: Array.from(customizerState.extrasIds),
  });
  if (els.customizerQty) els.customizerQty.textContent = String(customizerState.qty);
  if (els.customizerTotalPrice) {
    els.customizerTotalPrice.textContent = formatCLP(unitPrice * customizerState.qty);
  }
};

const openCustomizer = (itemId) => {
  const item = MENU_ITEMS.find((m) => m.id === itemId);
  if (!item || !els.customizerModal) return;

  lastFocusedEl = document.activeElement;
  customizerState.itemId = itemId;
  customizerState.breadStyleId = state.defaultBreadStyle;
  customizerState.extrasIds.clear();
  customizerState.removedTags.clear();
  customizerState.qty = 1;

  renderCustomizer();
  els.customizerModal.classList.add('is-open');
  els.customizerModal.setAttribute('aria-hidden', 'false');
  syncBackdrop();
  els.closeCustomizerBtn?.focus();
};

const closeCustomizer = () => {
  if (!els.customizerModal) return;
  els.customizerModal.classList.remove('is-open');
  els.customizerModal.setAttribute('aria-hidden', 'true');
  syncBackdrop();
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    lastFocusedEl.focus();
    lastFocusedEl = null;
  }
};

/* ==========================================================================
   Checkout Drawer 3 Pasos
   ========================================================================== */

const populateStaticSelects = () => {
  if (els.pickupEta) {
    els.pickupEta.innerHTML = DELIVERY_CONFIG.pickupEtaOptions
      .map((opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`)
      .join('');
    els.pickupEta.value = state.pickupEta;
  }

  if (els.pickupCustomTime) {
    els.pickupCustomTime.value = state.pickupCustomTime;
  }

  if (els.deliveryZone) {
    els.deliveryZone.innerHTML = DELIVERY_CONFIG.zones
      .map(
        (z) =>
          `<option value="${z.id}">${z.name} — ${formatCLP(z.fee)} (${z.eta})</option>`
      )
      .join('');
    els.deliveryZone.value = state.deliveryZoneId;
  }

  if (els.deliveryAddress) els.deliveryAddress.value = state.address;
  if (els.deliveryRef) els.deliveryRef.value = state.addressRef;
  if (els.customerName) els.customerName.value = state.customerName;
  if (els.customerPhone) els.customerPhone.value = state.customerPhone;
};

const renderPaymentCards = () => {
  if (!els.paymentCards) return;
  const checkSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;
  const payIcons = {
    efectivo: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>`,
    transferencia: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
    tarjeta: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>`,
  };
  els.paymentCards.innerHTML = PAYMENT_METHODS.map((pm) => {
    const active = pm.id === state.paymentMethod;
    return `
      <button type="button" class="payment-card ${active ? 'is-active' : ''}" data-payment="${pm.id}">
        <div class="payment-card-left">
          <span class="payment-icon">${payIcons[pm.id] || ''}</span>
          <div>
            <strong style="display: block; font-size: 0.92rem;">${pm.label}</strong>
            <span style="font-size: 0.78rem; color: var(--text-secondary);">${pm.hint}</span>
          </div>
        </div>
        <span style="color: var(--accent-mustard);">${active ? checkSvg : ''}</span>
      </button>
    `;
  }).join('');

  if (els.cashBox) {
    els.cashBox.hidden = state.paymentMethod !== 'efectivo';
  }
};

const renderCheckout = () => {
  const totals = calculateOrderTotals({
    lines: state.lines,
    fulfillmentMode: state.fulfillmentMode,
    deliveryZoneId: state.deliveryZoneId,
    cashGiven: state.cashGiven,
  });

  // Badges y barra móvil
  if (els.headerCartCount) els.headerCartCount.textContent = String(totals.itemCount);
  if (els.cartTotalAmount) els.cartTotalAmount.textContent = formatCLP(totals.total);
  if (els.waTooltip) {
    els.waTooltip.textContent = totals.itemCount > 0 ? '¿Dudas con tu pedido? Escríbenos' : currentFoodTip;
  }

  if (els.mobileCartBar) {
    els.mobileCartBar.hidden = totals.itemCount === 0;
    document.body.classList.toggle('has-mobile-cart-bar', totals.itemCount > 0);
    if (els.mobileCartSummary) {
      els.mobileCartSummary.textContent =
        totals.itemCount === 1 ? '1 producto en tu pedido' : `${totals.itemCount} productos en tu pedido`;
    }
    if (els.mobileCartTotal) {
      els.mobileCartTotal.textContent = `${formatCLP(totals.total)} · Continuar`;
    }
  }

  // Stepper & visibilidad de paneles
  const isConfirm = state.step === 4;
  if (els.checkoutStepper) els.checkoutStepper.hidden = isConfirm;
  if (els.drawerFooter) els.drawerFooter.hidden = isConfirm;
  if (els.stepPanel1) els.stepPanel1.hidden = state.step !== 1;
  if (els.stepPanel2) els.stepPanel2.hidden = state.step !== 2;
  if (els.stepPanel3) els.stepPanel3.hidden = state.step !== 3;
  if (els.orderConfirmation) els.orderConfirmation.hidden = !isConfirm;

  if (els.footerStep1) els.footerStep1.hidden = state.step !== 1;
  if (els.footerStep2) els.footerStep2.hidden = state.step !== 2;
  if (els.footerStep3) els.footerStep3.hidden = state.step !== 3;

  els.checkoutStepper?.querySelectorAll('[data-step]').forEach((btn) => {
    const s = Number(btn.dataset.step);
    btn.classList.toggle('is-active', s === state.step);
    btn.classList.toggle('is-done', s < state.step);
  });

  // Mini barra de resumen en pasos 2 y 3 + sincronización de botones en Bento
  if (els.checkoutMiniBar) {
    els.checkoutMiniBar.hidden = !(state.step === 2 || state.step === 3) || totals.itemCount === 0;
    if (els.checkoutMiniCount) {
      els.checkoutMiniCount.textContent =
        totals.itemCount === 1 ? 'Llevas 1 producto' : `Llevas ${totals.itemCount} productos`;
    }
    if (els.checkoutMiniSubtotal) {
      els.checkoutMiniSubtotal.textContent = `Subtotal: ${formatCLP(totals.subtotal)}`;
    }
  }

  document.querySelectorAll('#destacados [data-quick-inc]').forEach((btn) => {
    const qty = getItemQtyInCart(btn.dataset.quickInc);
    btn.textContent = qty > 0 ? `+ Agregar (${qty} en pedido)` : '+ Agregar';
  });

  // Banner envío gratis La Campiña
  if (els.freeDeliveryBanner) {
    const showBanner = totals.itemCount > 0;
    els.freeDeliveryBanner.hidden = !showBanner;
    if (showBanner && els.freeDeliveryText && els.freeDeliveryBar) {
      const threshold = DELIVERY_CONFIG.freeDeliveryThreshold;
      const pct = Math.min(100, Math.round((totals.subtotal / threshold) * 100));
      els.freeDeliveryBar.style.width = `${pct}%`;

      if (totals.subtotal >= threshold) {
        els.freeDeliveryText.innerHTML =
          '¡Tienes <strong>envío gratis</strong> en el sector de La Campiña!';
      } else {
        const diff = threshold - totals.subtotal;
        els.freeDeliveryText.innerHTML = `Te faltan <strong>${formatCLP(diff)}</strong> para envío gratis en La Campiña (o retira gratis en el local).`;
      }
    }
  }

  // Paso 1: Lista de ítems
  if (els.cartEmpty && els.cartItems) {
    els.cartEmpty.hidden = state.lines.length > 0;
    els.cartItems.innerHTML = state.lines
      .map((line) => {
        const item = MENU_ITEMS.find((m) => m.id === line.itemId);
        if (!item) return '';
        const unit = getLineUnitPrice(line);
        const detailParts = [];
        if (item.supportsBreadStyle && line.breadStyleId) {
          const b = BREAD_STYLES.find((x) => x.id === line.breadStyleId);
          if (b) detailParts.push(b.shortLabel);
        }
        if (line.extrasIds?.length) {
          const ex = line.extrasIds
            .map((id) => ITEM_EXTRAS.paidExtras.find((e) => e.id === id)?.label)
            .filter(Boolean);
          if (ex.length) detailParts.push(`+ ${ex.join(', ')}`);
        }
        if (line.removedTags?.length) {
          detailParts.push(line.removedTags.join(', '));
        }

        return `
          <li class="cart-item">
            <div class="cart-item-main">
              <img class="cart-item-thumb" src="${escapeHtml(item.image)}" alt="" width="52" height="52" loading="lazy" />
              <div class="cart-item-info">
                <strong>${escapeHtml(item.name)}</strong>
                ${detailParts.length ? `<div class="cart-item-details">${escapeHtml(detailParts.join(' · '))}</div>` : ''}
                <span class="cart-item-meta tabular">${line.qty} × ${formatCLP(unit)} = ${formatCLP(unit * line.qty)}</span>
                <button class="remove-line-btn" type="button" data-line-remove="${escapeHtml(line.key)}">Eliminar</button>
              </div>
            </div>
            <div class="qty-control">
              <button class="qty-btn" type="button" data-line-dec="${escapeHtml(line.key)}" aria-label="Quitar uno">−</button>
              <span class="qty-value tabular">${line.qty}</span>
              <button class="qty-btn" type="button" data-line-inc="${escapeHtml(line.key)}" aria-label="Agregar uno">+</button>
            </div>
          </li>
        `;
      })
      .join('');
  }

  if (els.toStep2Btn) els.toStep2Btn.disabled = state.lines.length === 0;

  // Upsell inteligente
  if (els.upsellBox && els.upsellList) {
    const inCartIds = new Set(state.lines.map((l) => l.itemId));
    const suggestions = ['bebida-lata', 'papas-individuales', 'bebida-15l']
      .map((id) => MENU_ITEMS.find((m) => m.id === id))
      .filter((item) => item && !inCartIds.has(item.id));

    els.upsellBox.hidden = state.lines.length === 0 || suggestions.length === 0;
    els.upsellList.innerHTML = suggestions
      .map(
        (s) =>
          `<button type="button" class="upsell-chip" data-upsell="${s.id}">+ ${s.name} (${formatCLP(s.price)})</button>`
      )
      .join('');
  }

  // Historial de pedidos recientes
  if (els.historyBox && els.historyList) {
    els.historyBox.hidden = orderHistory.length === 0;
    els.historyList.innerHTML = orderHistory
      .map(
        (ord, idx) => `
          <div class="history-item">
            <div>
              <strong>${escapeHtml(ord.orderCode)}</strong>
              <span style="color: var(--text-secondary);"> · ${ord.fulfillmentMode === 'delivery' ? 'Delivery' : 'Retiro'} · ${formatCLP(ord.total)}</span>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-repeat-idx="${idx}">Repetir</button>
          </div>
        `
      )
      .join('');
  }

  // Paso 2: Modalidad
  document.querySelectorAll('[data-fulfillment]').forEach((card) => {
    card.classList.toggle('is-active', card.dataset.fulfillment === state.fulfillmentMode);
  });
  if (els.pickupFields) els.pickupFields.hidden = state.fulfillmentMode !== 'retiro';
  if (els.pickupCustomTimeWrap) {
    els.pickupCustomTimeWrap.hidden =
      state.fulfillmentMode !== 'retiro' || state.pickupEta !== 'Programar hora';
  }
  if (els.deliveryFields) els.deliveryFields.hidden = state.fulfillmentMode !== 'delivery';

  // Paso 3: Pago y resumen
  renderPaymentCards();

  document.querySelectorAll('[data-bill]').forEach((btn) => {
    const val = btn.dataset.bill;
    const isExactMatch = val === 'exact' && totals.total > 0 && Number(state.cashGiven) === totals.total;
    const isFixedMatch = val !== 'exact' && state.cashGiven !== '' && Number(state.cashGiven) === Number(val);
    btn.classList.toggle('is-active', isExactMatch || isFixedMatch);
  });

  if (els.cashChangePreview) {
    if (state.paymentMethod !== 'efectivo' || !state.cashGiven) {
      els.cashChangePreview.textContent = '';
      els.cashChangePreview.classList.remove('is-warn');
    } else if (totals.cashInsufficient) {
      els.cashChangePreview.textContent = `Faltan ${formatCLP(totals.total - totals.cashGiven)} para cubrir el total.`;
      els.cashChangePreview.classList.add('is-warn');
    } else {
      els.cashChangePreview.textContent = `Vuelto a entregar: ${formatCLP(totals.cashChange)}`;
      els.cashChangePreview.classList.remove('is-warn');
    }
  }

  if (els.checkoutSummaryCard) {
    const pickupSummary =
      state.pickupEta === 'Programar hora' && state.pickupCustomTime
        ? `Retiro programado (${state.pickupCustomTime} hrs)`
        : `Retiro en local (${state.pickupEta})`;

    const modeLabel =
      state.fulfillmentMode === 'delivery'
        ? `Delivery (${totals.zone.name})`
        : pickupSummary;

    const feeLabel =
      state.fulfillmentMode === 'retiro'
        ? '$0'
        : totals.isFreeDelivery
          ? 'GRATIS'
          : formatCLP(totals.deliveryFee);

    els.checkoutSummaryCard.innerHTML = `
      <div class="summary-row"><span>Modalidad</span><strong>${modeLabel}</strong></div>
      <div class="summary-row"><span>Subtotal productos</span><span class="tabular">${formatCLP(totals.subtotal)}</span></div>
      <div class="summary-row"><span>Despacho</span><span class="tabular">${feeLabel}</span></div>
      <div class="summary-row is-total"><span>Total estimado</span><span class="tabular">${formatCLP(totals.total)}</span></div>
    `;
  }
};

const openDrawer = (targetStep = null) => {
  if (!els.cartDrawer) return;
  lastFocusedEl = document.activeElement;
  if (targetStep) state.step = targetStep;
  els.cartDrawer.classList.add('is-open');
  els.cartDrawer.setAttribute('aria-hidden', 'false');
  els.openCartBtn?.setAttribute('aria-expanded', 'true');
  renderCheckout();
  syncBackdrop();
  els.closeCartBtn?.focus();
};

const closeDrawer = () => {
  if (!els.cartDrawer) return;
  els.cartDrawer.classList.remove('is-open');
  els.cartDrawer.setAttribute('aria-hidden', 'true');
  els.openCartBtn?.setAttribute('aria-expanded', 'false');
  syncBackdrop();
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    lastFocusedEl.focus();
    lastFocusedEl = null;
  }
};

const clearValidationErrors = () => {
  if (els.errorAddress) els.errorAddress.hidden = true;
  if (els.errorName) els.errorName.hidden = true;
  if (els.errorCash) els.errorCash.hidden = true;
  els.deliveryAddress?.classList.remove('is-invalid');
  els.deliveryAddress?.removeAttribute('aria-invalid');
  els.customerName?.classList.remove('is-invalid');
  els.customerName?.removeAttribute('aria-invalid');
  els.cashGiven?.classList.remove('is-invalid');
  els.cashGiven?.removeAttribute('aria-invalid');
};

const repeatHistoryOrder = (idx) => {
  const snapshot = orderHistory[idx];
  if (!snapshot || !Array.isArray(snapshot.lines)) return;
  state.lines = snapshot.lines.map((l) => ({ ...l }));
  if (snapshot.fulfillmentMode) state.fulfillmentMode = snapshot.fulfillmentMode;
  if (snapshot.deliveryZoneId) state.deliveryZoneId = snapshot.deliveryZoneId;
  if (snapshot.address) state.address = snapshot.address;
  state.step = 1;
  savePersisted();
  populateStaticSelects();
  renderHeroFulfillment();
  renderMenu();
  openDrawer(1);
  showToast(`Pedido ${snapshot.orderCode} cargado en tu carrito`);
};

/* ==========================================================================
   Event Listeners
   ========================================================================== */

els.heroModeSwitch?.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-mode]');
  if (!btn) return;
  state.fulfillmentMode = btn.dataset.mode;
  savePersisted();
  renderHeroFulfillment();
  renderCheckout();
});

els.repeatLastOrderBtn?.addEventListener('click', () => repeatHistoryOrder(0));

els.menuSearch?.addEventListener('input', (event) => {
  state.searchQuery = event.target.value;
  if (els.menuSearchClear) els.menuSearchClear.hidden = state.searchQuery.length === 0;
  if (state.searchQuery.trim().length > 0 && state.activeCategory !== 'all') {
    state.activeCategory = 'all';
    renderCategoryTabs();
  }
  renderMenu();
});

els.menuSearchClear?.addEventListener('click', () => {
  state.searchQuery = '';
  if (els.menuSearch) {
    els.menuSearch.value = '';
    els.menuSearch.focus();
  }
  if (els.menuSearchClear) els.menuSearchClear.hidden = true;
  renderMenu();
});

els.categoryTabs?.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-category]');
  if (!btn) return;
  state.activeCategory = btn.dataset.category;
  renderCategoryTabs();
  renderMenu();
  const activeTabBtn = els.categoryTabs.querySelector(`[data-category="${CSS.escape(state.activeCategory)}"]`);
  activeTabBtn?.scrollIntoView({
    behavior: prefersReducedMotion ? 'auto' : 'smooth',
    inline: 'center',
    block: 'nearest',
  });
});

els.breadToggle?.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-bread]');
  if (!btn) return;
  state.defaultBreadStyle = btn.dataset.bread;
  savePersisted();
  renderBreadToggle();
  renderMenu();
});

const handleMenuOrBentoClick = (event) => {
  const resetBtn = event.target.closest('[data-reset-search]');
  if (resetBtn) {
    state.searchQuery = '';
    state.activeCategory = 'all';
    if (els.menuSearch) els.menuSearch.value = '';
    if (els.menuSearchClear) els.menuSearchClear.hidden = true;
    renderCategoryTabs();
    renderMenu();
    els.menuSearch?.focus();
    return;
  }
  const previewEl = event.target.closest('[data-preview-item]');
  if (previewEl) {
    openLightbox(previewEl.dataset.previewItem);
    return;
  }
  const custBtn = event.target.closest('[data-customize]');
  if (custBtn) {
    openCustomizer(custBtn.dataset.customize);
    return;
  }
  const incBtn = event.target.closest('[data-quick-inc]');
  if (incBtn) {
    adjustQuickItemQty(incBtn.dataset.quickInc, 1);
    return;
  }
  const decBtn = event.target.closest('[data-quick-dec]');
  if (decBtn) {
    adjustQuickItemQty(decBtn.dataset.quickDec, -1);
  }
};

els.menuGrid?.addEventListener('click', handleMenuOrBentoClick);
els.menuGrid?.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const previewEl = event.target.closest('[data-preview-item]');
  if (!previewEl) return;
  event.preventDefault();
  openLightbox(previewEl.dataset.previewItem);
});
els.destacadosSection?.addEventListener('click', handleMenuOrBentoClick);

// Lightbox de plato HD
let activeLightboxItemId = null;

const openLightbox = (itemId) => {
  const item = MENU_ITEMS.find((m) => m.id === itemId);
  if (!item || !els.photoLightbox) return;

  lastFocusedEl = document.activeElement;
  activeLightboxItemId = item.id;
  if (els.lightboxImg) {
    els.lightboxImg.src = item.image;
    els.lightboxImg.alt = item.name;
  }
  if (els.lightboxTitle) els.lightboxTitle.textContent = item.name;
  if (els.lightboxPrice) els.lightboxPrice.textContent = formatCLP(item.price);
  if (els.lightboxDesc) els.lightboxDesc.textContent = item.description;
  if (els.lightboxCustomizeBtn) els.lightboxCustomizeBtn.hidden = !item.supportsExtras;

  els.photoLightbox.classList.add('is-open');
  els.photoLightbox.setAttribute('aria-hidden', 'false');
  syncBackdrop();
  els.closeLightboxBtn?.focus();
};

const closeLightbox = () => {
  if (!els.photoLightbox) return;
  els.photoLightbox.classList.remove('is-open');
  els.photoLightbox.setAttribute('aria-hidden', 'true');
  syncBackdrop();
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    lastFocusedEl.focus();
    lastFocusedEl = null;
  }
};

els.closeLightboxBtn?.addEventListener('click', closeLightbox);
els.lightboxAddBtn?.addEventListener('click', () => {
  if (!activeLightboxItemId) return;
  addLineToCart({ itemId: activeLightboxItemId, breadStyleId: state.defaultBreadStyle, qty: 1 });
  closeLightbox();
});
els.lightboxCustomizeBtn?.addEventListener('click', () => {
  const id = activeLightboxItemId;
  if (!id) return;
  els.photoLightbox?.classList.remove('is-open');
  els.photoLightbox?.setAttribute('aria-hidden', 'true');
  openCustomizer(id);
});

// Compartir sitio (Web Share API + fallback portapapeles)
els.shareSiteBtn?.addEventListener('click', async () => {
  const shareUrl = 'https://deathztalker.github.io/tiaely/';
  const shareData = {
    title: 'Completos Tía Eli · La Campiña, Talca',
    text: 'Mira la carta y arma tu pedido con retiro o delivery en Completos Tía Eli (Talca).',
    url: shareUrl,
  };
  if (navigator.share) {
    try {
      await navigator.share(shareData);
      return;
    } catch {
      // Cancelado por usuario o no disponible
    }
  }
  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast('Enlace del local copiado para compartir');
  } catch {
    showToast(shareUrl);
  }
});

// Copiar dirección en Ubicación
els.copyAddressBtn?.addEventListener('click', async () => {
  const addr = 'Calle Nueve Oriente, La Campiña, Talca';
  try {
    await navigator.clipboard.writeText(addr);
    showToast('Dirección copiada: Calle Nueve Oriente, La Campiña');
  } catch {
    showToast(addr);
  }
});

// Customizer modal events
els.customizerBody?.addEventListener('click', (event) => {
  const breadBtn = event.target.closest('[data-cust-bread]');
  if (breadBtn) {
    customizerState.breadStyleId = breadBtn.dataset.custBread;
    renderCustomizer();
    return;
  }
  const extraBtn = event.target.closest('[data-cust-extra]');
  if (extraBtn) {
    const id = extraBtn.dataset.custExtra;
    if (customizerState.extrasIds.has(id)) customizerState.extrasIds.delete(id);
    else customizerState.extrasIds.add(id);
    renderCustomizer();
    return;
  }
  const tagBtn = event.target.closest('[data-cust-tag]');
  if (tagBtn) {
    const tag = tagBtn.dataset.custTag;
    if (customizerState.removedTags.has(tag)) customizerState.removedTags.delete(tag);
    else customizerState.removedTags.add(tag);
    renderCustomizer();
  }
});

els.customizerDecBtn?.addEventListener('click', () => {
  if (customizerState.qty > 1) {
    customizerState.qty -= 1;
    renderCustomizer();
  }
});

els.customizerIncBtn?.addEventListener('click', () => {
  customizerState.qty += 1;
  renderCustomizer();
});

els.customizerAddBtn?.addEventListener('click', () => {
  addLineToCart({
    itemId: customizerState.itemId,
    breadStyleId: customizerState.breadStyleId,
    extrasIds: Array.from(customizerState.extrasIds),
    removedTags: Array.from(customizerState.removedTags),
    qty: customizerState.qty,
  });
  closeCustomizer();
});

els.closeCustomizerBtn?.addEventListener('click', closeCustomizer);

// Cart drawer events
els.openCartBtn?.addEventListener('click', () => openDrawer(state.step === 4 ? 1 : state.step));
els.mobileCartBar?.addEventListener('click', () => openDrawer(1));
els.closeCartBtn?.addEventListener('click', closeDrawer);

els.modalBackdrop?.addEventListener('click', () => {
  if (els.photoLightbox?.classList.contains('is-open')) closeLightbox();
  else if (els.customizerModal?.classList.contains('is-open')) closeCustomizer();
  else closeDrawer();
});

const getFocusableElements = (container) => {
  if (!container) return [];
  const selectors = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',');
  return Array.from(container.querySelectorAll(selectors)).filter(
    (el) => !el.hidden && el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden'
  );
};

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (els.photoLightbox?.classList.contains('is-open')) closeLightbox();
    else if (els.customizerModal?.classList.contains('is-open')) closeCustomizer();
    else if (els.cartDrawer?.classList.contains('is-open')) closeDrawer();
    return;
  }

  if (event.key === 'Tab') {
    const activeDialog = els.photoLightbox?.classList.contains('is-open')
      ? els.photoLightbox
      : els.customizerModal?.classList.contains('is-open')
        ? els.customizerModal
        : els.cartDrawer?.classList.contains('is-open')
          ? els.cartDrawer
          : null;

    if (!activeDialog) return;
    const focusables = getFocusableElements(activeDialog);
    if (focusables.length === 0) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && (document.activeElement === first || !activeDialog.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !activeDialog.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  }
});

els.checkoutStepper?.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-step]');
  if (!btn) return;
  const target = Number(btn.dataset.step);
  if (target > 1 && state.lines.length === 0) return;
  if (target === 3 && state.fulfillmentMode === 'delivery' && state.address.trim().length < 6) {
    state.step = 2;
    scrollDrawerTop();
    renderCheckout();
    showToast('Ingresa tu dirección para el delivery primero');
    return;
  }
  state.step = target;
  scrollDrawerTop();
  renderCheckout();
});

els.cartItems?.addEventListener('click', (event) => {
  const removeBtn = event.target.closest('[data-line-remove]');
  if (removeBtn) {
    state.lines = state.lines.filter((l) => l.key !== removeBtn.dataset.lineRemove);
    savePersisted();
    renderMenu();
    renderCheckout();
    return;
  }
  const incBtn = event.target.closest('[data-line-inc]');
  if (incBtn) adjustLineQty(incBtn.dataset.lineInc, 1);
  const decBtn = event.target.closest('[data-line-dec]');
  if (decBtn) adjustLineQty(decBtn.dataset.lineDec, -1);
});

els.upsellList?.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-upsell]');
  if (!btn) return;
  addLineToCart({ itemId: btn.dataset.upsell, qty: 1 });
});

els.historyList?.addEventListener('click', (event) => {
  const btn = event.target.closest('[data-repeat-idx]');
  if (!btn) return;
  repeatHistoryOrder(Number(btn.dataset.repeatIdx));
});

els.clearCartBtn?.addEventListener('click', () => {
  if (state.lines.length === 0) return;
  const backup = state.lines.map((l) => ({ ...l }));
  state.lines = [];
  savePersisted();
  renderMenu();
  renderCheckout();
  showToast('Pedido vaciado', {
    actionLabel: 'Deshacer',
    onAction: () => {
      state.lines = backup;
      savePersisted();
      renderMenu();
      renderCheckout();
      showToast('Pedido restaurado');
    },
  });
});

els.toStep2Btn?.addEventListener('click', () => {
  if (state.lines.length === 0) return;
  state.step = 2;
  scrollDrawerTop();
  renderCheckout();
});

els.backTo1Btn?.addEventListener('click', () => {
  state.step = 1;
  scrollDrawerTop();
  renderCheckout();
});

document.querySelectorAll('[data-fulfillment]').forEach((card) => {
  card.addEventListener('click', () => {
    state.fulfillmentMode = card.dataset.fulfillment;
    clearValidationErrors();
    savePersisted();
    renderHeroFulfillment();
    renderCheckout();
  });
});

els.pickupEta?.addEventListener('change', (e) => {
  state.pickupEta = e.target.value;
  savePersisted();
  renderCheckout();
});

els.pickupCustomTime?.addEventListener('input', (e) => {
  state.pickupCustomTime = e.target.value;
  savePersisted();
  renderCheckout();
});

els.deliveryZone?.addEventListener('change', (e) => {
  state.deliveryZoneId = e.target.value;
  savePersisted();
  renderCheckout();
});

els.deliveryAddress?.addEventListener('input', (e) => {
  state.address = e.target.value;
  clearValidationErrors();
  savePersisted();
});

els.deliveryRef?.addEventListener('input', (e) => {
  state.addressRef = e.target.value;
  savePersisted();
});

els.gpsBtn?.addEventListener('click', () => {
  if (!navigator.geolocation) {
    if (els.gpsStatus) els.gpsStatus.textContent = 'Tu navegador no soporta GPS.';
    return;
  }
  if (els.gpsStatus) els.gpsStatus.textContent = 'Obteniendo ubicación...';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.gpsCoords = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      };
      if (els.gpsStatus) {
        els.gpsStatus.textContent = `Ubicación adjunta (${state.gpsCoords.lat.toFixed(4)}, ${state.gpsCoords.lng.toFixed(4)})`;
      }
      showToast('Ubicación GPS adjuntada al delivery');
    },
    () => {
      if (els.gpsStatus) {
        els.gpsStatus.textContent = 'Permiso denegado; puedes escribir tu dirección arriba.';
      }
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
});

els.toStep3Btn?.addEventListener('click', () => {
  clearValidationErrors();
  if (state.fulfillmentMode === 'delivery' && state.address.trim().length < 6) {
    if (els.errorAddress) {
      els.errorAddress.textContent = 'Ingresa tu calle/pasaje y numeración para el delivery.';
      els.errorAddress.hidden = false;
    }
    els.deliveryAddress?.classList.add('is-invalid');
    els.deliveryAddress?.setAttribute('aria-invalid', 'true');
    els.deliveryAddress?.focus();
    return;
  }
  state.step = 3;
  scrollDrawerTop();
  renderCheckout();
});

els.backTo2Btn?.addEventListener('click', () => {
  state.step = 2;
  scrollDrawerTop();
  renderCheckout();
});

els.customerName?.addEventListener('input', (e) => {
  state.customerName = e.target.value;
  clearValidationErrors();
  savePersisted();
});

els.customerPhone?.addEventListener('input', (e) => {
  state.customerPhone = e.target.value;
  savePersisted();
});

els.paymentCards?.addEventListener('click', (event) => {
  const card = event.target.closest('[data-payment]');
  if (!card) return;
  state.paymentMethod = card.dataset.payment;
  clearValidationErrors();
  savePersisted();
  renderCheckout();
});

els.cashGiven?.addEventListener('input', (e) => {
  state.cashGiven = e.target.value;
  clearValidationErrors();
  renderCheckout();
});

document.querySelectorAll('[data-bill]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const totals = calculateOrderTotals({
      lines: state.lines,
      fulfillmentMode: state.fulfillmentMode,
      deliveryZoneId: state.deliveryZoneId,
    });
    const val = btn.dataset.bill === 'exact' ? totals.total : Number(btn.dataset.bill);
    state.cashGiven = String(val);
    if (els.cashGiven) els.cashGiven.value = state.cashGiven;
    clearValidationErrors();
    renderCheckout();
  });
});

els.customerNotes?.addEventListener('input', (e) => {
  state.notes = e.target.value;
});

els.confirmOrderBtn?.addEventListener('click', () => {
  clearValidationErrors();
  const totals = calculateOrderTotals({
    lines: state.lines,
    fulfillmentMode: state.fulfillmentMode,
    deliveryZoneId: state.deliveryZoneId,
    cashGiven: state.cashGiven,
  });

  const check = validateCheckout({
    lines: state.lines,
    fulfillmentMode: state.fulfillmentMode,
    deliveryZoneId: state.deliveryZoneId,
    address: state.address,
    customerName: state.customerName,
    paymentMethod: state.paymentMethod,
    cashGiven: state.cashGiven,
    total: totals.total,
  });

  if (!check.valid) {
    if (check.errors.customerName && els.errorName) {
      els.errorName.textContent = check.errors.customerName;
      els.errorName.hidden = false;
      els.customerName?.classList.add('is-invalid');
      els.customerName?.setAttribute('aria-invalid', 'true');
      els.customerName?.focus();
    }
    if (check.errors.cashGiven && els.errorCash) {
      els.errorCash.textContent = check.errors.cashGiven;
      els.errorCash.hidden = false;
      els.cashGiven?.classList.add('is-invalid');
      els.cashGiven?.setAttribute('aria-invalid', 'true');
    }
    if (check.errors.address) {
      state.step = 2;
      scrollDrawerTop();
      renderCheckout();
      if (els.errorAddress) {
        els.errorAddress.textContent = check.errors.address;
        els.errorAddress.hidden = false;
      }
      els.deliveryAddress?.classList.add('is-invalid');
      els.deliveryAddress?.setAttribute('aria-invalid', 'true');
    }
    return;
  }

  const now = new Date();
  const orderCode = generateOrderCode(now);
  const payload = {
    orderCode,
    createdAt: now,
    lines: state.lines.map((l) => ({ ...l })),
    fulfillmentMode: state.fulfillmentMode,
    pickupEta: state.pickupEta,
    pickupCustomTime: state.pickupCustomTime,
    deliveryZoneId: state.deliveryZoneId,
    address: state.address,
    addressRef: state.addressRef,
    gpsCoords: state.gpsCoords,
    paymentMethod: state.paymentMethod,
    cashGiven: state.cashGiven,
    customerName: state.customerName,
    customerPhone: state.customerPhone,
    notes: state.notes,
  };

  const ticketText = buildOrderTicketText(payload);
  const waUrl = buildWhatsAppOrderUrl(payload);

  state.lastConfirmedOrder = {
    orderCode,
    ticketText,
    waUrl,
    total: totals.total,
  };

  saveOrderToHistory({
    orderCode,
    total: totals.total,
    fulfillmentMode: state.fulfillmentMode,
    deliveryZoneId: state.deliveryZoneId,
    address: state.address,
    lines: state.lines.map((l) => ({ ...l })),
  });

  if (els.confirmedCode) els.confirmedCode.textContent = `#${orderCode}`;
  if (els.ticketPreview) els.ticketPreview.textContent = ticketText;
  if (els.confirmedWaLink) els.confirmedWaLink.href = waUrl;

  state.step = 4;
  scrollDrawerTop();
  renderHeroFulfillment();
  renderCheckout();
  showToast(`Pedido #${orderCode} listo para enviar`);

  // Intentar abrir WhatsApp directamente tras acción explícita del usuario
  window.open(waUrl, '_blank', 'noopener,noreferrer');
});

els.copyTicketBtn?.addEventListener('click', async () => {
  if (!state.lastConfirmedOrder) return;
  try {
    await navigator.clipboard.writeText(state.lastConfirmedOrder.ticketText);
    showToast('Resumen copiado al portapapeles');
  } catch {
    showToast('No se pudo copiar automáticamente; selecciona el ticket.');
  }
});

els.printTicketBtn?.addEventListener('click', () => {
  window.print();
});

els.newOrderBtn?.addEventListener('click', () => {
  state.lines = [];
  state.notes = '';
  state.cashGiven = '';
  state.step = 1;
  if (els.customerNotes) els.customerNotes.value = '';
  if (els.cashGiven) els.cashGiven.value = '';
  savePersisted();
  renderMenu();
  renderCheckout();
});

// Mobile menu (animated .is-open)
const closeMobileNav = () => {
  if (!els.mobileNav) return;
  els.mobileNav.classList.remove('is-open');
  els.mobileNav.setAttribute('aria-hidden', 'true');
  els.menuToggleBtn?.setAttribute('aria-expanded', 'false');
};

els.menuToggleBtn?.addEventListener('click', () => {
  if (!els.mobileNav) return;
  const willOpen = !els.mobileNav.classList.contains('is-open');
  els.mobileNav.classList.toggle('is-open', willOpen);
  els.mobileNav.setAttribute('aria-hidden', String(!willOpen));
  els.menuToggleBtn.setAttribute('aria-expanded', String(willOpen));
});

els.mobileNav?.addEventListener('click', (event) => {
  if (event.target.tagName === 'A') {
    closeMobileNav();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && els.mobileNav?.classList.contains('is-open')) {
    closeMobileNav();
  }
});

// Reveal on scroll + Scroll-Spy + Header shadow + Scroll progress + Back to top
let scrollRafPending = false;
const updateScrollEffects = () => {
  scrollRafPending = false;
  const scrollY = window.scrollY;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const progress = docHeight > 0 ? Math.min(1, Math.max(0, scrollY / docHeight)) : 0;

  if (els.siteHeader) {
    els.siteHeader.classList.toggle('is-scrolled', scrollY > 12);
    els.siteHeader.style.setProperty('--scroll-progress', progress.toFixed(4));
  }
  if (els.backToTopBtn) {
    els.backToTopBtn.classList.toggle('is-visible', scrollY > 520);
  }
};

window.addEventListener(
  'scroll',
  () => {
    if (!scrollRafPending) {
      scrollRafPending = true;
      window.requestAnimationFrame(updateScrollEffects);
    }
  },
  { passive: true }
);
updateScrollEffects();

els.backToTopBtn?.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// Desktop Pointer Effects: Specular Spotlight + Hero 3D Micro-Tilt
const supportsFinePointer =
  window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (supportsFinePointer) {
  let activeSpotCard = null;
  let spotRaf = null;
  let spotX = 0;
  let spotY = 0;

  document.addEventListener(
    'pointermove',
    (event) => {
      const card = event.target.closest?.('.spotlight-card');
      if (!card) return;
      activeSpotCard = card;
      spotX = event.clientX;
      spotY = event.clientY;
      if (!spotRaf) {
        spotRaf = window.requestAnimationFrame(() => {
          spotRaf = null;
          if (!activeSpotCard) return;
          const rect = activeSpotCard.getBoundingClientRect();
          activeSpotCard.style.setProperty('--mx', `${spotX - rect.left}px`);
          activeSpotCard.style.setProperty('--my', `${spotY - rect.top}px`);
        });
      }
    },
    { passive: true }
  );

  if (els.heroPhotoFrame) {
    els.heroPhotoFrame.addEventListener(
      'pointermove',
      (event) => {
        const rect = els.heroPhotoFrame.getBoundingClientRect();
        const nx = (event.clientX - rect.left) / rect.width - 0.5;
        const ny = (event.clientY - rect.top) / rect.height - 0.5;
        els.heroPhotoFrame.style.setProperty('--tilt-y', `${(nx * 4.5).toFixed(2)}deg`);
        els.heroPhotoFrame.style.setProperty('--tilt-x', `${(-ny * 4.5).toFixed(2)}deg`);
      },
      { passive: true }
    );
    els.heroPhotoFrame.addEventListener('pointerleave', () => {
      els.heroPhotoFrame.style.setProperty('--tilt-x', '0deg');
      els.heroPhotoFrame.style.setProperty('--tilt-y', '0deg');
    });
  }

  // Micro-atracción magnética sutil en CTAs principales (±4px)
  document.querySelectorAll('.btn-magnetic').forEach((btn) => {
    btn.addEventListener(
      'pointermove',
      (event) => {
        const rect = btn.getBoundingClientRect();
        const dx = ((event.clientX - rect.left) / rect.width - 0.5) * 8;
        const dy = ((event.clientY - rect.top) / rect.height - 0.5) * 6;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      },
      { passive: true }
    );
    btn.addEventListener('pointerleave', () => {
      btn.style.transform = '';
    });
  });
}

// Canvas sutil de brasas / bokeh nocturno (DPR-aware, respeta prefers-reduced-motion y document.hidden)
if (els.emberCanvas && !prefersReducedMotion) {
  const ctx = els.emberCanvas.getContext('2d');
  if (ctx) {
    const isDesktop = window.innerWidth >= 768;
    const count = isDesktop ? 28 : 14;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = null;

    const resizeCanvas = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      els.emberCanvas.width = Math.floor(width * dpr);
      els.emberCanvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });

    const colors = ['rgba(245, 184, 46, ', 'rgba(224, 70, 50, ', 'rgba(250, 243, 232, '];
    const particles = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.4,
      vy: 0.16 + Math.random() * 0.34,
      vx: (Math.random() - 0.5) * 0.18,
      alpha: 0.12 + Math.random() * 0.26,
      color: colors[idx % colors.length],
    }));

    const tickEmbers = () => {
      if (document.hidden) {
        rafId = null;
        return;
      }
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.y -= p.vy;
        p.x += p.vx;
        if (p.y < -12) {
          p.y = height + 12;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `${p.color}${p.alpha})`;
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(tickEmbers);
    };

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !rafId) {
        rafId = window.requestAnimationFrame(tickEmbers);
      }
    });

    rafId = window.requestAnimationFrame(tickEmbers);
  }
}

const navLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
const trackedSections = ['destacados', 'carta', 'historia', 'respaldo', 'ubicacion', 'preguntas']
  .map((id) => document.getElementById(id))
  .filter(Boolean);

if ('IntersectionObserver' in window && trackedSections.length > 0) {
  const spyObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const activeId = `#${entry.target.id}`;
        navLinks.forEach((link) => {
          link.classList.toggle('is-active', link.getAttribute('href') === activeId);
        });
      });
    },
    { rootMargin: '-35% 0px -55% 0px' }
  );
  trackedSections.forEach((sec) => spyObserver.observe(sec));
}

const revealEls = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );
  revealEls.forEach((el) => observer.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add('is-visible'));
}

// Rotación animada ("danza") entre todos los alimentos en el globito de WhatsApp
const initFoodBubbleCarousel = () => {
  const chatBtn = document.getElementById('completo-chat-btn');
  if (!chatBtn) return;
  const foodSprites = Array.from(chatBtn.querySelectorAll('.food-sprite'));
  if (foodSprites.length === 0) return;

  let activeFoodIdx = 0;
  currentFoodTip = foodSprites[0].dataset.foodTip || currentFoodTip;
  if (els.waTooltip && state.lines.length === 0) {
    els.waTooltip.textContent = currentFoodTip;
  }

  if (foodSprites.length <= 1 || prefersReducedMotion) return;

  let isPaused = false;
  chatBtn.addEventListener('mouseenter', () => {
    isPaused = true;
  });
  chatBtn.addEventListener('mouseleave', () => {
    isPaused = false;
  });
  chatBtn.addEventListener('focusin', () => {
    isPaused = true;
  });
  chatBtn.addEventListener('focusout', () => {
    isPaused = false;
  });

  window.setInterval(() => {
    if (document.hidden || isPaused) return;
    const outgoing = foodSprites[activeFoodIdx];
    activeFoodIdx = (activeFoodIdx + 1) % foodSprites.length;
    const incoming = foodSprites[activeFoodIdx];

    outgoing.classList.remove('is-active');
    outgoing.classList.add('is-leaving');
    window.setTimeout(() => {
      outgoing.classList.remove('is-leaving');
    }, 360);

    incoming.classList.add('is-active');
    currentFoodTip = incoming.dataset.foodTip || '¿Pedimos por WhatsApp?';
    if (els.waTooltip && state.lines.length === 0) {
      els.waTooltip.textContent = currentFoodTip;
    }
  }, 3200);
};

// Inicialización
loadPersisted();
populateStaticSelects();
renderScheduleAndStatus();
renderHeroFulfillment();
renderCategoryTabs();
renderBreadToggle();
renderMenu();
renderCheckout();
initFoodBubbleCarousel();
window.setInterval(renderScheduleAndStatus, 30000);
