/**
 * Datos del negocio, zonas de despacho, extras y carta de Completos Tía Eli.
 * Edita este archivo para actualizar precios, productos, horarios o cobertura.
 * Funciona directamente en GitHub Pages sin compilación.
 */

export const BUSINESS = {
  name: 'Completos Tía Eli',
  shortName: 'Tía Eli',
  tagline: 'Sabor de barrio y trasnoche en La Campiña',
  locationShort: 'Calle Nueve Oriente, La Campiña, Talca',
  addressFull: 'Calle Nueve Oriente, Sector La Campiña, Talca, Región del Maule, Chile',
  phoneDisplay: '+56 9 5630 9478',
  phoneHref: 'tel:+56956309478',
  whatsappNumber: '56956309478',
  rating: 4.7,
  reviewCount: 18,
  priceRange: '$1.000 – $5.000',
  coordinates: {
    lat: -35.4601,
    lng: -71.6625,
  },
  googleMapsUrl:
    'https://www.google.com/maps/search/?api=1&query=Completos+Tia+Eli+Calle+Nueve+Oriente+La+Campi%C3%B1a+Talca+Maule',
  googleMapsEmbedUrl:
    'https://maps.google.com/maps?q=Completos+Tia+Eli,+Calle+Nueve+Oriente,+La+Campi%C3%B1a,+Maule&t=&z=16&ie=UTF8&iwloc=&output=embed',
  wazeUrl: 'https://waze.com/ul?ll=-35.4601,-71.6625&navigate=yes',
};

/**
 * Horarios reales según ficha de Google Maps (hora oficial Chile: America/Santiago).
 * Los días 0..6 corresponden a Domingo..Sábado.
 * closeHour > 24 indica cierre en la madrugada del día siguiente (ej. 28 = 04:00 AM).
 */
export const WEEKLY_SCHEDULE = [
  { dayIndex: 1, dayName: 'Lunes', shortName: 'Lun', openHour: null, closeHour: null, label: 'Cerrado', isLateNight: false },
  { dayIndex: 2, dayName: 'Martes', shortName: 'Mar', openHour: null, closeHour: null, label: 'Cerrado', isLateNight: false },
  { dayIndex: 3, dayName: 'Miércoles', shortName: 'Mié', openHour: 19, closeHour: 24, label: '19:00 – 00:00', isLateNight: false },
  { dayIndex: 4, dayName: 'Jueves', shortName: 'Jue', openHour: 19, closeHour: 24, label: '19:00 – 00:00', isLateNight: false },
  { dayIndex: 5, dayName: 'Viernes', shortName: 'Vie', openHour: 19, closeHour: 28, label: '19:00 – 04:00', isLateNight: true },
  { dayIndex: 6, dayName: 'Sábado', shortName: 'Sáb', openHour: 19, closeHour: 28, label: '19:00 – 04:00', isLateNight: true },
  { dayIndex: 0, dayName: 'Domingo', shortName: 'Dom', openHour: 19, closeHour: 24, label: '19:00 – 00:00', isLateNight: false },
];

export const DELIVERY_CONFIG = {
  freeDeliveryThreshold: 12000,
  pickupEtaOptions: [
    'Lo antes posible (15–20 min)',
    'En 30 minutos',
    'En 45 minutos',
    'Programar hora (indicar en notas)',
  ],
  zones: [
    {
      id: 'la-campina',
      name: 'La Campiña (sector local)',
      fee: 1000,
      eta: '20–30 min',
      freeEligible: true,
    },
    {
      id: 'sectores-cercanos',
      name: 'Culenar / Doña Ignacia / Brisas del Maule / El Portal',
      fee: 1500,
      eta: '25–35 min',
      freeEligible: false,
    },
    {
      id: 'talca-otros',
      name: 'Talca Centro y otros sectores (confirmar cobertura)',
      fee: 2000,
      eta: '35–45 min',
      freeEligible: false,
    },
  ],
};

export const PAYMENT_METHODS = [
  {
    id: 'efectivo',
    label: 'Efectivo',
    hint: 'Puedes indicar con cuánto pagas para llevar el vuelto listo.',
  },
  {
    id: 'transferencia',
    label: 'Transferencia bancaria',
    hint: 'Te enviamos los datos de cuenta al confirmar por WhatsApp.',
  },
  {
    id: 'tarjeta',
    label: 'Débito / Crédito',
    hint: 'Pago presencial al retirar o con repartidor (consultar disponibilidad).',
  },
];

export const BREAD_STYLES = [
  {
    id: 'vapor',
    label: 'Pan al vapor (estilo Talca)',
    shortLabel: 'Pan al vapor',
    description: 'Blandito y calentito a baño maría, el clásico sello talquino.',
  },
  {
    id: 'tostado',
    label: 'Pan tostado en plancha',
    shortLabel: 'Pan tostado',
    description: 'Con un toque crujiente dorado por fuera.',
  },
];

export const ITEM_EXTRAS = {
  paidExtras: [
    { id: 'extra-palta', label: 'Extra palta', price: 500 },
    { id: 'extra-queso', label: 'Extra queso fundido', price: 500 },
    { id: 'extra-tocino', label: 'Extra tocino', price: 600 },
    { id: 'pote-mayo', label: 'Pote mayo casera', price: 300 },
  ],
  freeTags: [
    'Sin tomate',
    'Sin mayo',
    'Sin chucrut',
    'Con ají verde',
    'Salsas aparte',
  ],
};

export const MENU_CATEGORIES = [
  { id: 'all', label: 'Toda la carta' },
  { id: 'promos', label: 'Promos Bajón' },
  { id: 'completos', label: 'Completos y As' },
  { id: 'churrascos', label: 'Churrascos y Burgers' },
  { id: 'papas', label: 'Papas y Bajón' },
  { id: 'bebidas', label: 'Bebidas' },
];

export const MENU_ITEMS = [
  // Promos Bajón
  {
    id: 'promo-bajon-x2',
    category: 'promos',
    name: 'Promo Bajón x2',
    description: '2 Completos Italianos + 1 porción de papas fritas individuales + 1 bebida lata.',
    price: 5500,
    badge: 'Promo',
    supportsBreadStyle: true,
    supportsExtras: true,
    image: './assets/menu-promos.jpg',
  },
  {
    id: 'combo-churrasco-full',
    category: 'promos',
    name: 'Combo Churrasco Full',
    description: '1 Churrasco Italiano generoso + papas fritas individuales + 1 bebida lata helada.',
    price: 6800,
    badge: 'Más pedido',
    supportsBreadStyle: true,
    supportsExtras: true,
    image: './assets/menu-promos.jpg',
  },
  {
    id: 'combo-duo-trasnoche',
    category: 'promos',
    name: 'Combo Dúo Trasnoche',
    description: '2 Completos Italianos + 1 Salchipapas Tía Eli + 1 bebida familiar 1.5 L.',
    price: 9500,
    badge: 'Para compartir',
    supportsBreadStyle: true,
    supportsExtras: true,
    image: './assets/menu-promos.jpg',
  },

  // Completos y As
  {
    id: 'completo-italiano',
    category: 'completos',
    name: 'Completo Italiano',
    description: 'Vienesa, abundante palta fresca molida, tomate picado y mayo casera de la casa.',
    price: 2000,
    badge: 'Favorito',
    supportsBreadStyle: true,
    supportsExtras: true,
    image: './assets/hero-completo.jpg',
  },
  {
    id: 'completo-dinamico',
    category: 'completos',
    name: 'Completo Dinámico',
    description: 'Vienesa con palta, tomate, chucrut, salsa americana y mayo casera.',
    price: 2300,
    badge: 'Talquino',
    supportsBreadStyle: true,
    supportsExtras: true,
    image: './assets/hero-completo.jpg',
  },
  {
    id: 'completo-clasico',
    category: 'completos',
    name: 'Completo Clásico',
    description: 'La receta de siempre: vienesa, tomate fresco, chucrut, americana y mayo.',
    price: 1900,
    badge: null,
    supportsBreadStyle: true,
    supportsExtras: true,
    image: './assets/hero-completo.jpg',
  },
  {
    id: 'completo-luco',
    category: 'completos',
    name: 'Completo Luco',
    description: 'Vienesa acompañada de queso mantecoso bien derretido en pan tibio.',
    price: 2400,
    badge: null,
    supportsBreadStyle: true,
    supportsExtras: true,
    image: './assets/hero-completo.jpg',
  },
  {
    id: 'as-italiano',
    category: 'completos',
    name: 'As Italiano',
    description: 'Carne picada a la plancha en formato completo con palta, tomate y mayo casera.',
    price: 3200,
    badge: 'Trasnoche',
    supportsBreadStyle: true,
    supportsExtras: true,
    image: './assets/menu-churrasco.jpg',
  },

  // Churrascos y Burgers
  {
    id: 'churrasco-italiano',
    category: 'churrascos',
    name: 'Churrasco Italiano',
    description: 'Láminas de carne a la plancha, palta cremosa, tomate fresco y mayonesa casera.',
    price: 4200,
    badge: 'Favorito',
    supportsBreadStyle: true,
    supportsExtras: true,
    image: './assets/menu-churrasco.jpg',
  },
  {
    id: 'churrasco-chacarero',
    category: 'churrascos',
    name: 'Churrasco Chacarero',
    description: 'Carne a la plancha, porotos verdes cocidos, tomate, ají verde opcional y mayo.',
    price: 4500,
    badge: null,
    supportsBreadStyle: true,
    supportsExtras: true,
    image: './assets/menu-churrasco.jpg',
  },
  {
    id: 'barros-luco',
    category: 'churrascos',
    name: 'Barros Luco',
    description: 'Generosa porción de carne a la plancha con queso fundido en pan calentito.',
    price: 4000,
    badge: null,
    supportsBreadStyle: true,
    supportsExtras: true,
    image: './assets/menu-churrasco.jpg',
  },
  {
    id: 'hamburguesa-italiana',
    category: 'churrascos',
    name: 'Hamburguesa Casera Italiana',
    description: 'Hamburguesa jugosa a la plancha con palta, tomate y mayonesa de la casa.',
    price: 3500,
    badge: null,
    supportsBreadStyle: true,
    supportsExtras: true,
    image: './assets/menu-churrasco.jpg',
  },

  // Papas y Bajón
  {
    id: 'papas-individuales',
    category: 'papas',
    name: 'Papas Fritas Individuales',
    description: 'Crujientes y doradas al momento, con pocillo de mayo casera o ketchup.',
    price: 2000,
    badge: null,
    supportsBreadStyle: false,
    supportsExtras: false,
    image: './assets/menu-papas.jpg',
  },
  {
    id: 'salchipapas-tia-eli',
    category: 'papas',
    name: 'Salchipapas Tía Eli',
    description: 'Papas fritas crujientes con vienesas doradas en rodajas y salsas a elección.',
    price: 3200,
    badge: 'Trasnoche',
    supportsBreadStyle: false,
    supportsExtras: false,
    image: './assets/menu-papas.jpg',
  },
  {
    id: 'papas-familiares',
    category: 'papas',
    name: 'Papas Fritas Familiares',
    description: 'Porción grande ideal para compartir entre amigos o en familia.',
    price: 3800,
    badge: 'Para compartir',
    supportsBreadStyle: false,
    supportsExtras: false,
    image: './assets/menu-papas.jpg',
  },
  {
    id: 'chorrillana-barrio',
    category: 'papas',
    name: 'Chorrillana de Barrio',
    description: 'Base de papas fritas con carne picada, cebolla caramelizada y huevo frito.',
    price: 5000,
    badge: 'Para compartir',
    supportsBreadStyle: false,
    supportsExtras: false,
    image: './assets/menu-papas.jpg',
  },

  // Bebidas
  {
    id: 'agua-jugo',
    category: 'bebidas',
    name: 'Agua Mineral o Jugo Individual',
    description: 'Bien helados para acompañar tu pedido.',
    price: 1000,
    badge: null,
    supportsBreadStyle: false,
    supportsExtras: false,
    image: './assets/menu-bebidas.svg',
  },
  {
    id: 'bebida-lata',
    category: 'bebidas',
    name: 'Bebida Lata 350 ml',
    description: 'Variedades clásicas bien frías (consultar sabores disponibles).',
    price: 1200,
    badge: null,
    supportsBreadStyle: false,
    supportsExtras: false,
    image: './assets/menu-bebidas.svg',
  },
  {
    id: 'bebida-15l',
    category: 'bebidas',
    name: 'Bebida Familiar 1.5 L',
    description: 'Ideal para acompañar chorrillanas, papas grandes o combos.',
    price: 2500,
    badge: null,
    supportsBreadStyle: false,
    supportsExtras: false,
    image: './assets/menu-bebidas.svg',
  },
];
