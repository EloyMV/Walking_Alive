const originalRouteExamples = [
    {
      title: 'Ruta del Cares', location: 'picos-de-europa', category: 'senderismo', guide: 'carlos',
      distanceKm: 12, difficulty: 'moderada', durationMinutes: 240, price: '35.00', minimumAge: 12,
      url_image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
      description: 'Recorrido guiado de ejemplo por la garganta del Cares, entre paredes de roca y miradores.',
      recommendedEquipment: 'Botas de senderismo, agua, comida y protección solar'
    },
    {
      title: 'Caminito del Rey', location: 'el-chorro', category: 'senderismo', guide: 'luna',
      distanceKm: 7.7, difficulty: 'moderada', durationMinutes: 180, price: '30.00', minimumAge: 12,
      url_image: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=1200&q=80',
      description: 'Ruta de ejemplo por las pasarelas del desfiladero de los Gaitanes.',
      recommendedEquipment: 'Calzado cerrado, agua y ropa cómoda'
    },
    {
      title: 'Ascensión al Mulhacén', location: 'sierra-nevada', category: 'montana', guide: 'carlos',
      distanceKm: 20, difficulty: 'difícil', durationMinutes: 480, price: '65.00', minimumAge: 18,
      url_image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80',
      description: 'Jornada de ejemplo de alta montaña para participantes con experiencia y buena preparación física.',
      recommendedEquipment: 'Botas de montaña, abrigo, impermeable, comida y agua'
    },
    {
      title: 'Murallas y casco antiguo de Girona', location: 'girona', category: 'cultural', guide: 'oriol',
      distanceKm: 4.5, difficulty: 'fácil', durationMinutes: 120, price: '18.00', minimumAge: 6,
      url_image: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1200&q=80',
      description: 'Paseo por calles históricas, plazas y miradores del casco antiguo de Girona.',
      recommendedEquipment: 'Calzado cómodo, agua y cámara de fotos'
    },
    {
      title: 'Senderismo al castillo de Sant Miquel', location: 'girona', category: 'senderismo', guide: 'luna',
      distanceKm: 10, difficulty: 'moderada', durationMinutes: 210, price: '25.00', minimumAge: 10,
      url_image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=80',
      description: 'Recorrido de ejemplo por caminos de bosque hasta un mirador del entorno de Girona.',
      recommendedEquipment: 'Zapatillas de senderismo, agua y tentempié'
    },
    {
      title: 'Miradores de Collserola', location: 'barcelona', category: 'senderismo', guide: 'luna',
      distanceKm: 9, difficulty: 'moderada', durationMinutes: 180, price: '22.00', minimumAge: 10,
      url_image: 'https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1200&q=80',
      description: 'Ruta de ejemplo por senderos de Collserola con vistas sobre Barcelona.',
      recommendedEquipment: 'Calzado de senderismo, agua y protección solar'
    },
    {
      title: 'Paseo cultural por Montjuïc', location: 'barcelona', category: 'cultural', guide: 'oriol',
      distanceKm: 5, difficulty: 'fácil', durationMinutes: 150, price: '20.00', minimumAge: 6,
      url_image: 'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1200&q=80',
      description: 'Paseo guiado de ejemplo por jardines, miradores y espacios históricos de Montjuïc.',
      recommendedEquipment: 'Calzado cómodo, gorra y agua'
    },
    {
      title: 'Senderos de la Albufera', location: 'albufera-de-valencia', category: 'senderismo', guide: 'luna',
      distanceKm: 6, difficulty: 'fácil', durationMinutes: 120, price: '24.00', minimumAge: 6,
      url_image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=80',
      description: 'Paseo de ejemplo para conocer los paisajes y observar las aves del entorno de la Albufera.',
      recommendedEquipment: 'Calzado cómodo, agua, prismáticos y repelente de insectos'
    }
  ];

export const additionalRouteExamples = [
  {
    title: 'Lagos y miradores de Covadonga', location: 'picos-de-europa', category: 'montana', guide: 'carlos',
    distanceKm: 10, difficulty: 'moderada', durationMinutes: 240, price: '42.00', minimumAge: 12,
    url_image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80',
    description: 'Experiencia de ejemplo entre lagos, praderas y miradores de los Picos de Europa.',
    recommendedEquipment: 'Botas de montaña, impermeable, agua y comida'
  },
  {
    title: 'Bosques de las Gavarres', location: 'girona', category: 'senderismo', guide: 'luna',
    distanceKm: 8, difficulty: 'moderada', durationMinutes: 180, price: '28.00', minimumAge: 8,
    url_image: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=80',
    description: 'Ruta de ejemplo entre bosques y caminos del entorno de Girona, con varias opciones de recorrido.',
    recommendedEquipment: 'Calzado de senderismo, agua, gorra y tentempié'
  },
  {
    title: 'Jardines y senderos de Montjuïc', location: 'barcelona', category: 'senderismo', guide: 'oriol',
    distanceKm: 6, difficulty: 'fácil', durationMinutes: 150, price: '23.00', minimumAge: 6,
    url_image: 'https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=1200&q=80',
    description: 'Paseo de ejemplo por jardines, escaleras y miradores de Montjuïc a diferentes ritmos.',
    recommendedEquipment: 'Calzado cómodo, agua y protección solar'
  },
  {
    title: 'Atardecer en la Albufera', location: 'albufera-de-valencia', category: 'senderismo', guide: 'luna',
    distanceKm: 5, difficulty: 'fácil', durationMinutes: 120, price: '26.00', minimumAge: 6,
    url_image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80',
    description: 'Recorrido de ejemplo para descubrir los senderos y paisajes de la Albufera a última hora del día.',
    recommendedEquipment: 'Calzado cómodo, agua, repelente y prismáticos'
  },
  {
    title: 'Valles y acequias de la Alpujarra', location: 'sierra-nevada', category: 'montana', guide: 'carlos',
    distanceKm: 14, difficulty: 'moderada', durationMinutes: 300, price: '48.00', minimumAge: 12,
    url_image: 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1200&q=80',
    description: 'Itinerario de ejemplo entre pueblos, acequias y paisajes de montaña, con recorridos cortos y ampliados.',
    recommendedEquipment: 'Botas de montaña, abrigo, impermeable, comida y agua'
  }
];

export const routeExamples = [...originalRouteExamples, ...additionalRouteExamples];

// Datos orientativos del catálogo de demostración. La dificultad también depende del terreno.
export function buildExampleVariants(route, example) {
  const baseCents = Math.round(Number(example.price) * 100);
  const distance = (factor) => Math.max(1, Math.round(route.distanceKm * factor * 10) / 10);
  const duration = (factor) => Math.max(30, Math.round((route.durationMinutes || example.durationMinutes) * factor / 15) * 15);
  const options = [
    { suffix: 'sin-transporte', code: 'BASE', label: 'Recorrido clásico', distanceKm: route.distanceKm, difficulty: route.difficulty, factor: 1, cents: baseCents },
    { suffix: 'con-transporte', code: 'BUS', label: 'Recorrido clásico con transporte', distanceKm: route.distanceKm, difficulty: route.difficulty, factor: 1, cents: baseCents + 1500, includesTransport: true },
    { suffix: 'corta', code: 'SHORT', label: 'Recorrido corto', distanceKm: distance(.5), difficulty: route.difficulty === 'difícil' ? 'moderada' : 'fácil', factor: .5, cents: Math.round(baseCents * .75) },
    { suffix: 'ampliada', code: 'LONG', label: 'Recorrido ampliado', distanceKm: distance(1.5), difficulty: route.difficulty === 'fácil' ? 'moderada' : 'difícil', factor: 1.5, cents: Math.round(baseCents * 1.35) }
  ];
  return options.map((option) => ({
    routeId: route._id,
    name: option.label,
    description: option.includesTransport ? 'Incluye guía y traslado desde el punto de encuentro.' : 'Incluye guía; desplazamiento por cuenta del participante.',
    sku: route.slug + '-' + option.code,
    slug: route.slug + '-' + option.suffix,
    price: Math.floor(option.cents / 100) + '.' + String(option.cents % 100).padStart(2, '0'),
    currency: 'EUR',
    capacity: option.difficulty === 'difícil' ? 8 : 20,
    minimumAge: example.minimumAge,
    includesTransport: Boolean(option.includesTransport),
    distanceKm: option.distanceKm,
    difficulty: option.difficulty,
    durationMinutes: duration(option.factor),
    url_image: [example.url_image],
    status: 'available', isActive: true
  }));
}
