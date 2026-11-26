const accountStatuses = [
  { value: 'enabled', label: 'Habilitado' },
  { value: 'disabled', label: 'Deshabilitado' },
  { value: 'archived', label: 'Archivado' }
];

const publicationStatuses = [
  { value: 'draft', label: 'Borrador' },
  { value: 'published', label: 'Publicado' },
  { value: 'archived', label: 'Archivado' }
];

const availabilityStatuses = [
  { value: 'available', label: 'Disponible' },
  { value: 'unavailable', label: 'No disponible' },
  { value: 'archived', label: 'Archivado' }
];

const descriptionField = { name: 'description', label: 'Descripción', type: 'textarea', maxLength: 10000 };
const phoneField = { name: 'phone', label: 'Teléfono', type: 'text', maxLength: 30, nullable: true };

export const entityConfigs = [
  {
    key: 'categories', singular: 'categoría', plural: 'Categorías', titleField: 'name',
    description: 'Organiza las experiencias y encuentra el tipo de aventura que buscas.',
    defaultStatus: 'published', statusOptions: publicationStatuses, imageGallery: true,
    fields: [
      { name: 'name', label: 'Nombre', type: 'text', required: true, minLength: 2, maxLength: 100 },
      descriptionField
    ],
    listFields: []
  },
  {
    key: 'locations', singular: 'ubicación', plural: 'Ubicaciones', titleField: 'name',
    description: 'Guarda los lugares y puntos de encuentro de tus próximas rutas.',
    defaultStatus: 'published', statusOptions: publicationStatuses, imageGallery: true,
    fields: [
      { name: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 150 },
      descriptionField,
      { name: 'meetingPoint', label: 'Punto de encuentro', type: 'textarea', maxLength: 5000 },
      { name: 'city', label: 'Ciudad', type: 'text', maxLength: 100 },
      { name: 'region', label: 'Región', type: 'text', maxLength: 100 },
      { name: 'country', label: 'País', type: 'text', maxLength: 100 },
      { name: 'latitude', label: 'Latitud', type: 'number', min: -90, max: 90, step: 'any', nullable: true },
      { name: 'longitude', label: 'Longitud', type: 'number', min: -180, max: 180, step: 'any', nullable: true }
    ],
    listFields: ['city', 'region', 'meetingPoint'],
    listSummary: ['country']
  },
  {
    key: 'guides', singular: 'guía', plural: 'Guías', titleField: 'name',
    description: 'Gestiona a quienes conocen cada sendero y acompañan tus aventuras.',
    defaultStatus: 'available', statusOptions: availabilityStatuses, imageGallery: true,
    fields: [
      { name: 'userId', label: 'Usuario asociado', type: 'relation', relation: 'users', required: true },
      { name: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 150 },
      descriptionField,
      { name: 'email', label: 'Correo electrónico', type: 'text', required: true, maxLength: 150, lowercase: true },
      phoneField,
      { name: 'licenseNumber', label: 'Número de licencia', type: 'text', required: true, maxLength: 100 },
      { name: 'specialty', label: 'Especialidad', type: 'text', maxLength: 150 }
    ],
    listFields: ['userId', 'specialty', 'licenseNumber'],
    listSummary: ['email', 'phone']
  },
  {
    key: 'variants', singular: 'variante', plural: 'Variantes', titleField: 'name',
    description: 'Define precios, plazas y opciones para disfrutar de cada ruta.',
    defaultStatus: 'available', statusOptions: availabilityStatuses, imageGallery: true,
    fields: [
      { name: 'routeId', label: 'Ruta', type: 'relation', relation: 'routes', required: true },
      { name: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 150 },
      descriptionField,
      { name: 'sku', label: 'SKU', type: 'text', required: true, maxLength: 100 },
      { name: 'price', label: 'Precio', type: 'number', required: true, min: 0, step: 'any', decimal: true },
      { name: 'currency', label: 'Moneda (código ISO)', type: 'text', required: true, maxLength: 3, uppercase: true, defaultValue: 'EUR', pattern: '^[A-Z]{3}$', help: 'Tres letras, por ejemplo EUR o USD.' },
      { name: 'capacity', label: 'Plazas', type: 'number', required: true, min: 0, step: 1, integer: true },
      { name: 'distanceKm', label: 'Kilómetros de esta variante', type: 'number', min: 0.1, step: 'any', nullable: true, help: 'Vacío para usar la distancia de la ruta.' },
      { name: 'difficulty', label: 'Dificultad de esta variante', type: 'select', nullable: true, options: [{ value: '', label: 'Usar dificultad de la ruta' }, { value: 'fácil', label: 'Fácil' }, { value: 'moderada', label: 'Moderada' }, { value: 'difícil', label: 'Difícil' }] },
      { name: 'durationMinutes', label: 'Duración de esta variante (minutos)', type: 'number', min: 1, step: 1, integer: true, nullable: true, help: 'Vacío para usar la duración de la ruta.' },
      { name: 'minimumAge', label: 'Edad mínima', type: 'number', min: 0, step: 1, integer: true, defaultValue: 0 },
      { name: 'includesTransport', label: 'Incluye transporte', type: 'checkbox', defaultValue: false }
    ],
    listFields: ['routeId', 'price', 'distanceKm', 'difficulty', 'capacity'],
    listSummary: ['sku']
  },
  {
    key: 'users', singular: 'usuario', plural: 'Usuarios', titleField: 'name',
    description: 'Gestiona las personas que dan vida a WalkingAlive y sus roles.',
    defaultStatus: 'enabled', statusOptions: accountStatuses, imageGallery: true,
    fields: [
      { name: 'roleId', label: 'Rol', type: 'relation', relation: 'roles', required: true },
      { name: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 150 },
      { name: 'lastName', label: 'Apellidos', type: 'text', required: true, maxLength: 150 },
      { name: 'username', label: 'Nombre de usuario', type: 'text', maxLength: 50, editOptional: true, lowercase: true, pattern: '^[a-z0-9_.-]{3,50}$', help: 'Opcional. Permite iniciar sesión también con este nombre. Vacío al editar conserva el actual.' },
      { name: 'email', label: 'Correo electrónico', type: 'email', required: true, maxLength: 150, lowercase: true },
      { name: 'password', label: 'Contraseña', type: 'password', required: true, editOptional: true, minLength: 8, maxLength: 128, help: 'Mínimo 8 caracteres. Al editar, déjala vacía para conservar la actual.' },
      phoneField
    ],
    listFields: ['roleId', 'email', 'phone'],
    listSummary: ['username']
  },
  {
    key: 'roles', singular: 'rol', plural: 'Roles', titleField: 'name',
    description: 'Organiza los roles de las personas que forman parte de la comunidad.',
    defaultStatus: 'enabled', statusOptions: accountStatuses,
    fields: [
      { name: 'name', label: 'Nombre', type: 'text', required: true, maxLength: 50 },
      descriptionField
    ],
    listFields: []
  }
];

export const getEntityConfig = (key) => entityConfigs.find((config) => config.key === key);
