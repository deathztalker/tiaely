/**
 * Motor puro y testeable de horarios, precios, validación y tickets WhatsApp
 * para Completos Tía Eli.
 */

import {
  BUSINESS,
  WEEKLY_SCHEDULE,
  DELIVERY_CONFIG,
  PAYMENT_METHODS,
  BREAD_STYLES,
  ITEM_EXTRAS,
  MENU_ITEMS,
} from './data.js';

const WEEKDAY_MAP = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function formatCLP(amount) {
  const safe = Math.round(Number(amount) || 0);
  return '$' + new Intl.NumberFormat('es-CL').format(safe);
}

export function getSantiagoParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Santiago',
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const lookup = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const dayIndex = WEEKDAY_MAP[lookup.weekday];
  const hour = Number(lookup.hour) % 24;
  const minute = Number(lookup.minute);

  return {
    dayIndex,
    hour,
    minute,
    clockText: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    dateText: `${lookup.day}/${lookup.month}/${lookup.year}`,
  };
}

function formatHour(hour) {
  const normalized = ((hour % 24) + 24) % 24;
  return `${String(normalized).padStart(2, '0')}:00`;
}

function formatDuration(minutes) {
  const safe = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs > 0 && mins > 0) return `${hrs} h ${mins} min`;
  if (hrs > 0) return `${hrs} h`;
  return `${mins} min`;
}

export function getBusinessStatus(date = new Date()) {
  const { dayIndex, hour, minute, clockText } = getSantiagoParts(date);
  const nowMinutes = hour * 60 + minute;

  const byDay = new Map(WEEKLY_SCHEDULE.map((item) => [item.dayIndex, item]));
  const prevDayIndex = (dayIndex + 6) % 7;
  const prevSchedule = byDay.get(prevDayIndex);
  const todaySchedule = byDay.get(dayIndex);

  // Turno trasnoche del día anterior (closeHour > 24 -> madrugada siguiente)
  if (prevSchedule && prevSchedule.openHour !== null && prevSchedule.closeHour > 24) {
    const spilloverMinutes = (prevSchedule.closeHour - 24) * 60;
    if (nowMinutes < spilloverMinutes) {
      return {
        isOpen: true,
        activeDayIndex: prevDayIndex,
        currentDayIndex: dayIndex,
        clockText,
        countdownText: `Cierra en ${formatDuration(spilloverMinutes - nowMinutes)}`,
        badgeText: 'ABIERTO AHORA',
        detailText: `Turno trasnoche de ${prevSchedule.dayName} · Cierra a las ${formatHour(prevSchedule.closeHour)}`,
      };
    }
  }

  // Turno normal del día en curso
  if (todaySchedule && todaySchedule.openHour !== null) {
    const openMinutes = todaySchedule.openHour * 60;
    const closeMinutes = todaySchedule.closeHour * 60;

    if (nowMinutes >= openMinutes && nowMinutes < closeMinutes) {
      return {
        isOpen: true,
        activeDayIndex: dayIndex,
        currentDayIndex: dayIndex,
        clockText,
        countdownText: `Cierra en ${formatDuration(closeMinutes - nowMinutes)}`,
        badgeText: 'ABIERTO AHORA',
        detailText: `Atendiendo hoy hasta las ${formatHour(todaySchedule.closeHour)}`,
      };
    }

    if (nowMinutes < openMinutes) {
      return {
        isOpen: false,
        activeDayIndex: dayIndex,
        currentDayIndex: dayIndex,
        clockText,
        countdownText: `Abre hoy en ${formatDuration(openMinutes - nowMinutes)}`,
        badgeText: 'CERRADO AHORA',
        detailText: `Abre hoy a las ${formatHour(todaySchedule.openHour)}`,
      };
    }
  }

  for (let offset = 1; offset <= 7; offset += 1) {
    const candidateIndex = (dayIndex + offset) % 7;
    const candidate = byDay.get(candidateIndex);
    if (candidate && candidate.openHour !== null) {
      const whenLabel = offset === 1 ? 'mañana' : `el ${candidate.dayName}`;
      return {
        isOpen: false,
        activeDayIndex: dayIndex,
        currentDayIndex: dayIndex,
        clockText,
        countdownText: '',
        badgeText: 'CERRADO AHORA',
        detailText: `Próxima apertura: ${whenLabel} a las ${formatHour(candidate.openHour)}`,
      };
    }
  }

  return {
    isOpen: false,
    activeDayIndex: dayIndex,
    currentDayIndex: dayIndex,
    clockText,
    countdownText: '',
    badgeText: 'CERRADO',
    detailText: 'Consulta disponibilidad por WhatsApp',
  };
}

/**
 * Genera una clave determinística por ítem + pan + extras + quites.
 */
export function computeLineKey(itemId, breadStyleId = null, extrasIds = [], removedTags = []) {
  const sortedExtras = [...extrasIds].sort().join(',');
  const sortedTags = [...removedTags].sort().join(',');
  return `${itemId}|${breadStyleId || 'none'}|${sortedExtras}|${sortedTags}`;
}

/**
 * Resuelve el precio unitario de una línea (producto base + extras pagados).
 */
export function getLineUnitPrice(line) {
  const item = MENU_ITEMS.find((m) => m.id === line.itemId);
  if (!item) return 0;

  const extrasSum = (line.extrasIds || []).reduce((sum, extraId) => {
    const extra = ITEM_EXTRAS.paidExtras.find((e) => e.id === extraId);
    return sum + (extra ? extra.price : 0);
  }, 0);

  return item.price + extrasSum;
}

/**
 * Calcula subtotal, costo de delivery, envío gratis, total y vuelto.
 */
export function calculateOrderTotals({
  lines = [],
  fulfillmentMode = 'retiro',
  deliveryZoneId = 'la-campina',
  cashGiven = null,
}) {
  const itemCount = lines.reduce((sum, l) => sum + (Number(l.qty) || 0), 0);
  const subtotal = lines.reduce(
    (sum, l) => sum + getLineUnitPrice(l) * (Number(l.qty) || 0),
    0
  );

  const zone =
    DELIVERY_CONFIG.zones.find((z) => z.id === deliveryZoneId) ||
    DELIVERY_CONFIG.zones[0];

  const threshold = DELIVERY_CONFIG.freeDeliveryThreshold;
  let deliveryFee = 0;
  let isFreeDelivery = false;
  let freeDeliveryRemaining = 0;

  if (fulfillmentMode === 'delivery' && itemCount > 0) {
    if (zone.freeEligible) {
      if (subtotal >= threshold) {
        deliveryFee = 0;
        isFreeDelivery = true;
        freeDeliveryRemaining = 0;
      } else {
        deliveryFee = zone.fee;
        freeDeliveryRemaining = threshold - subtotal;
      }
    } else {
      deliveryFee = zone.fee;
      freeDeliveryRemaining = 0;
    }
  }

  const total = subtotal + deliveryFee;

  let cashChange = null;
  let cashInsufficient = false;
  const parsedCash =
    cashGiven !== null && cashGiven !== '' && !Number.isNaN(Number(cashGiven))
      ? Number(cashGiven)
      : null;

  if (parsedCash !== null && parsedCash > 0) {
    if (parsedCash >= total) {
      cashChange = parsedCash - total;
    } else {
      cashInsufficient = true;
    }
  }

  return {
    itemCount,
    subtotal,
    deliveryFee,
    isFreeDelivery,
    freeDeliveryRemaining,
    zone,
    total,
    cashGiven: parsedCash,
    cashChange,
    cashInsufficient,
  };
}

export function generateOrderCode(date = new Date()) {
  const { hour, minute } = getSantiagoParts(date);
  const sec = date.getSeconds();
  const ms = date.getMilliseconds();
  const num = ((hour * 3600 + minute * 60 + sec) * 7 + ms) % 9000 + 1000;
  return `TE-${num}`;
}

export function validateCheckout({
  lines = [],
  fulfillmentMode = 'retiro',
  deliveryZoneId = 'la-campina',
  address = '',
  customerName = '',
  paymentMethod = 'efectivo',
  cashGiven = null,
  total = 0,
}) {
  const errors = {};

  if (!lines || lines.length === 0) {
    errors.cart = 'Agrega al menos un producto antes de confirmar.';
  }

  if (!customerName || customerName.trim().length < 2) {
    errors.customerName = 'Ingresa tu nombre para identificar el pedido.';
  }

  if (fulfillmentMode === 'delivery') {
    const zoneExists = DELIVERY_CONFIG.zones.some((z) => z.id === deliveryZoneId);
    if (!zoneExists) {
      errors.deliveryZoneId = 'Selecciona una zona de despacho válida.';
    }
    if (!address || address.trim().length < 6) {
      errors.address = 'Ingresa la calle y numeración o pasaje para el delivery.';
    }
  }

  if (paymentMethod === 'efectivo' && cashGiven !== null && cashGiven !== '') {
    const amount = Number(cashGiven);
    if (Number.isNaN(amount) || amount < total) {
      errors.cashGiven = `El monto en efectivo debe ser al menos ${formatCLP(total)}.`;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Construye el texto completo del ticket de pedido para cocina / WhatsApp.
 */
export function buildOrderTicketText(payload) {
  const {
    orderCode = generateOrderCode(),
    createdAt = new Date(),
    lines = [],
    fulfillmentMode = 'retiro',
    pickupEta = DELIVERY_CONFIG.pickupEtaOptions[0],
    pickupCustomTime = '',
    deliveryZoneId = 'la-campina',
    address = '',
    addressRef = '',
    gpsCoords = null,
    paymentMethod = 'efectivo',
    cashGiven = null,
    customerName = '',
    customerPhone = '',
    notes = '',
  } = payload;

  const totals = calculateOrderTotals({
    lines,
    fulfillmentMode,
    deliveryZoneId,
    cashGiven,
  });

  const { clockText, dateText } = getSantiagoParts(
    createdAt instanceof Date ? createdAt : new Date(createdAt)
  );
  const paymentObj =
    PAYMENT_METHODS.find((p) => p.id === paymentMethod) || PAYMENT_METHODS[0];

  const out = [
    `Hola Tía Eli, te dejo mi pedido (*${orderCode}*):`,
    `Fecha: ${dateText} · ${clockText} hrs`,
    '',
    fulfillmentMode === 'delivery'
      ? `*Entrega:* DESPACHO A DOMICILIO (${totals.zone.name} · est. ${totals.zone.eta})`
      : `*Entrega:* RETIRO EN EL LOCAL (${BUSINESS.locationShort})`,
  ];

  if (fulfillmentMode === 'retiro') {
    const etaLine =
      pickupEta === 'Programar hora' && pickupCustomTime && pickupCustomTime.trim()
        ? `Programado para las ${pickupCustomTime.trim()} hrs`
        : pickupEta;
    out.push(`*Retiro estimado:* ${etaLine}`);
  } else {
    out.push(`*Dirección:* ${address.trim()}`);
    if (addressRef && addressRef.trim()) {
      out.push(`*Referencia:* ${addressRef.trim()}`);
    }
    if (gpsCoords && typeof gpsCoords.lat === 'number' && typeof gpsCoords.lng === 'number') {
      out.push(`*Ubicación GPS:* https://maps.google.com/?q=${gpsCoords.lat.toFixed(6)},${gpsCoords.lng.toFixed(6)}`);
    }
  }

  out.push('');
  out.push('*Detalle del pedido:*');

  lines.forEach((line) => {
    const item = MENU_ITEMS.find((m) => m.id === line.itemId);
    if (!item) return;

    const unitPrice = getLineUnitPrice(line);
    const lineSubtotal = unitPrice * line.qty;
    out.push(`• ${line.qty}x ${item.name} — ${formatCLP(lineSubtotal)}`);

    const details = [];
    if (item.supportsBreadStyle && line.breadStyleId) {
      const bread = BREAD_STYLES.find((b) => b.id === line.breadStyleId);
      if (bread) details.push(bread.shortLabel);
    }
    if (line.extrasIds && line.extrasIds.length > 0) {
      const extraNames = line.extrasIds
        .map((id) => ITEM_EXTRAS.paidExtras.find((e) => e.id === id)?.label)
        .filter(Boolean);
      if (extraNames.length > 0) details.push(`+ ${extraNames.join(', ')}`);
    }
    if (line.removedTags && line.removedTags.length > 0) {
      details.push(line.removedTags.join(', '));
    }
    if (details.length > 0) {
      out.push(`   ↳ ${details.join(' · ')}`);
    }
  });

  out.push('');
  out.push(`*Subtotal:* ${formatCLP(totals.subtotal)}`);
  if (fulfillmentMode === 'delivery') {
    out.push(
      totals.isFreeDelivery
        ? '*Despacho:* GRATIS (envío bonificado)'
        : `*Despacho referencial:* ${formatCLP(totals.deliveryFee)}`
    );
  } else {
    out.push('*Retiro en local:* $0');
  }
  out.push(`*TOTAL ESTIMADO:* ${formatCLP(totals.total)}`);

  out.push('');
  out.push(`*Medio de pago:* ${paymentObj.label}`);
  if (paymentMethod === 'efectivo' && totals.cashGiven !== null && totals.cashChange !== null) {
    out.push(`*Paga con:* ${formatCLP(totals.cashGiven)} (vuelto: ${formatCLP(totals.cashChange)})`);
  }

  out.push(`*Cliente:* ${customerName.trim()}`);
  if (customerPhone && customerPhone.trim()) {
    out.push(`*Teléfono:* ${customerPhone.trim()}`);
  }
  if (notes && notes.trim()) {
    out.push(`*Notas:* ${notes.trim()}`);
  }

  out.push('');
  out.push('¿Me confirmas si está todo ok y cuánto demora? ¡Muchas gracias!');

  return out.join('\n');
}

export function buildWhatsAppOrderUrl(payload) {
  const text = buildOrderTicketText(payload);
  return `https://wa.me/${BUSINESS.whatsappNumber}?text=${encodeURIComponent(text)}`;
}
