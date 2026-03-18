export type Role = 'admin' | 'supervisor' | 'driver' | 'agent'

export type DeliveryStatus =
  | 'pending'
  | 'delivered'
  | 'failed'
  | 'incident'
  | 'inTransit'
  | 'withAgent'

export type SyncStatus = 'pending' | 'synced' | 'error'

export type EvidenceType =
  | 'agencyReceipt'
  | 'customerReceipt'
  | 'signedGuide'
  | 'incidentPhoto'
  | 'dispatchGuide'

export type EventKind =
  | 'journeyStart'
  | 'journeyEnd'
  | 'movement'
  | 'delivery'
  | 'incident'
  | 'agencyDispatch'
  | 'agentPickup'
  | 'finalDelivery'
  | 'sync'

export type MobileAction =
  | 'movement'
  | 'delivery'
  | 'incident'
  | 'agencyDispatch'
  | 'agentPickup'
  | 'finalDelivery'

export interface AppUser {
  id: string
  name: string
  email: string
  password: string
  role: Role
  zone: string
  phone: string
  status: 'active' | 'idle' | 'offline'
}

export interface GeoPoint {
  lat: number
  lng: number
  accuracy: number
  timestamp: string
}

export interface Evidence {
  id: string
  type: EvidenceType
  title: string
  capturedAt: string
  url: string
}

export interface TimelineEvent {
  id: string
  kind: EventKind
  title: string
  description: string
  actorId: string
  at: string
  statusSnapshot: DeliveryStatus
  syncStatus: SyncStatus
  geo?: GeoPoint
  evidences: Evidence[]
}

export interface Delivery {
  id: string
  guideNumber: string
  clientName: string
  destination: string
  region: string
  channel: 'urban' | 'province'
  assignedTo: string
  provinceAgentId?: string
  status: DeliveryStatus
  syncStatus: SyncStatus
  startedAt: string
  endedAt?: string
  kilometers: number
  observations: string
  agencyName?: string
  trackingCode?: string
  geoTarget: {
    lat: number
    lng: number
  }
  lastGeo?: GeoPoint
  evidences: Evidence[]
  history: TimelineEvent[]
}

export interface Journal {
  id: string
  date: string
  driverId: string
  status: 'open' | 'closed'
  startedAt: string
  endedAt?: string
  observations: string
}

export interface ImportBatch {
  id: string
  name: string
  createdAt: string
  rows: number
  status: 'processed' | 'queued'
  notes: string
}

export interface AppState {
  deliveries: Delivery[]
  journals: Journal[]
  users: AppUser[]
  imports: ImportBatch[]
  lastSyncAt: string
}

export const roleLabels: Record<Role, string> = {
  admin: 'Administrador',
  supervisor: 'Supervisor / Operador',
  driver: 'Repartidor',
  agent: 'Agente de Provincia',
}

export const roleDescriptions: Record<Role, string> = {
  admin: 'Gestiona usuarios, exportaciones y trazabilidad completa.',
  supervisor: 'Monitorea entregas, incidencias y desempeño diario.',
  driver: 'Registra bitácora, entregas, incidencias y despachos.',
  agent: 'Confirma recojos en agencia y cierra entregas finales.',
}

export const statusLabels: Record<DeliveryStatus, string> = {
  pending: 'Pendiente',
  delivered: 'Entregado',
  failed: 'No entregado',
  incident: 'Incidencia',
  inTransit: 'En tránsito interprovincial',
  withAgent: 'En poder del agente',
}

export const syncLabels: Record<SyncStatus, string> = {
  pending: 'Pendiente de sincronización',
  synced: 'Sincronizado',
  error: 'Error de sincronización',
}

export const evidenceLabels: Record<EvidenceType, string> = {
  agencyReceipt: 'Boleta de agencia',
  customerReceipt: 'Recepción del cliente',
  signedGuide: 'Guía de remisión firmada',
  incidentPhoto: 'Evidencia de incidencia',
  dispatchGuide: 'Guía física despachada',
}

export const actionLabels: Record<MobileAction, string> = {
  movement: 'Movimiento / entrega',
  delivery: 'Entrega urbana',
  incident: 'Incidencia',
  agencyDispatch: 'Despacho en agencia',
  agentPickup: 'Recojo por agente',
  finalDelivery: 'Entrega final provincia',
}

export const demoScript = [
  {
    flow: 'Flujo urbano directo',
    steps: [
      'Iniciar jornada desde el teléfono del repartidor.',
      'Registrar movimiento con guía, destino, kilometraje y GPS.',
      'Adjuntar evidencias y confirmar entrega.',
      'Ver la entrega sincronizada en el panel operativo.',
    ],
  },
  {
    flow: 'Flujo offline y sincronización',
    steps: [
      'Activar el modo sin conexión.',
      'Registrar una incidencia o entrega sin internet.',
      'Revisar cola pendiente con estados pendiente / error.',
      'Restaurar conectividad para sincronización automática.',
    ],
  },
  {
    flow: 'Flujo provincias tercerizado',
    steps: [
      'Registrar despacho en agencia con tracking y fotos.',
      'Validar cambio a estado en tránsito interprovincial.',
      'Ingresar como agente de provincia y confirmar recojo.',
      'Cerrar la entrega final al cliente con evidencia definitiva.',
    ],
  },
]

export const requirementCoverage = [
  'RF-01 Autenticación con roles y recuperación demo.',
  'RF-02 Gestión de usuarios por rol.',
  'RF-03 Bitácora diaria de jornada.',
  'RF-04 Registro de movimiento o entrega.',
  'RF-05 Evidencias fotográficas múltiples.',
  'RF-06 Estados de entrega.',
  'RF-07 Registro de incidencias.',
  'RF-08 Panel web con filtros.',
  'RF-09 Detalle completo de entrega.',
  'RF-10 Dashboard gerencial.',
  'RF-11 Reportes operativos.',
  'RF-12 Exportación a Excel.',
  'RF-13 Importación de Excel / CSV demo.',
  'RF-14 Consulta de bitácora diaria.',
  'RF-15 Captura GPS con validación.',
  'RF-16 Despacho en agencia.',
  'RF-17 Gestión por agente de provincia.',
  'RF-18 Registro offline.',
  'RF-19 Sincronización automática.',
  'RF-20 Gestión de pendientes.',
]

export const openDecisions = [
  'Catálogo definitivo de estados de entrega.',
  'Campos obligatorios por tipo de operación mobile.',
  'Política de edición luego del cierre de una entrega.',
  'Tiempo de retención de evidencias fotográficas.',
  'Plantilla definitiva de exportación Excel.',
  'Si una guía puede representar múltiples bultos o equipos.',
]

const referencePoints: Record<string, { lat: number; lng: number }> = {
  lima: { lat: -12.0464, lng: -77.0428 },
  surco: { lat: -12.138, lng: -76.9919 },
  miraflores: { lat: -12.1202, lng: -77.0282 },
  arequipa: { lat: -16.409, lng: -71.5375 },
  cusco: { lat: -13.5319, lng: -71.9675 },
  trujillo: { lat: -8.1091, lng: -79.0215 },
}

function svgData(label: string, accent: string, tone: string) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="520" viewBox="0 0 720 520">` +
    `<defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">` +
    `<stop offset="0%" stop-color="${accent}" /><stop offset="100%" stop-color="${tone}" />` +
    `</linearGradient></defs>` +
    `<rect width="720" height="520" rx="36" fill="url(#g)" />` +
    `<circle cx="600" cy="100" r="72" fill="rgba(255,255,255,0.16)" />` +
    `<circle cx="120" cy="420" r="88" fill="rgba(255,255,255,0.12)" />` +
    `<text x="56" y="116" font-family="Arial, sans-serif" font-size="24" fill="white" opacity="0.78">Evidencia registrada</text>` +
    `<text x="56" y="196" font-family="Arial, sans-serif" font-size="46" font-weight="700" fill="white">${label}</text>` +
    `<text x="56" y="250" font-family="Arial, sans-serif" font-size="22" fill="white" opacity="0.86">Codilabs Demo Logistics Suite</text>` +
    `<rect x="56" y="300" width="240" height="92" rx="24" fill="rgba(7,15,29,0.18)" stroke="rgba(255,255,255,0.34)" />` +
    `<text x="84" y="354" font-family="Arial, sans-serif" font-size="20" fill="white">Trazabilidad + GPS + foto</text>` +
    `</svg>`
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
}

export function createEvidence(
  type: EvidenceType,
  title: string,
  capturedAt: string,
): Evidence {
  const palettes: Record<EvidenceType, [string, string]> = {
    agencyReceipt: ['#1565c0', '#0b1f4d'],
    customerReceipt: ['#188b5f', '#0d3d3a'],
    signedGuide: ['#ef6c00', '#8a2d08'],
    incidentPhoto: ['#b3261e', '#3d0d18'],
    dispatchGuide: ['#7b61ff', '#25306f'],
  }

  const [accent, tone] = palettes[type]

  return {
    id: crypto.randomUUID(),
    type,
    title,
    capturedAt,
    url: svgData(title, accent, tone),
  }
}

export function createGeoPoint(
  base: { lat: number; lng: number },
  accuracy = 9,
): GeoPoint {
  const offset = accuracy < 12 ? 0.00003 : 0.00008
  return {
    lat: Number((base.lat + offset).toFixed(6)),
    lng: Number((base.lng - offset).toFixed(6)),
    accuracy,
    timestamp: new Date().toISOString(),
  }
}

export function distanceInMeters(
  pointA: { lat: number; lng: number },
  pointB: { lat: number; lng: number },
) {
  const toRadians = (value: number) => (value * Math.PI) / 180
  const earthRadius = 6371000
  const deltaLat = toRadians(pointB.lat - pointA.lat)
  const deltaLng = toRadians(pointB.lng - pointA.lng)
  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(pointA.lat)) *
      Math.cos(toRadians(pointB.lat)) *
      Math.sin(deltaLng / 2) ** 2

  return Math.round(earthRadius * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))))
}

export function buildTimelineEvent(input: {
  kind: EventKind
  title: string
  description: string
  actorId: string
  at: string
  statusSnapshot: DeliveryStatus
  syncStatus: SyncStatus
  geo?: GeoPoint
  evidences?: Evidence[]
}): TimelineEvent {
  return {
    id: crypto.randomUUID(),
    kind: input.kind,
    title: input.title,
    description: input.description,
    actorId: input.actorId,
    at: input.at,
    statusSnapshot: input.statusSnapshot,
    syncStatus: input.syncStatus,
    geo: input.geo,
    evidences: input.evidences ?? [],
  }
}

function baseUsers(): AppUser[] {
  return [
    {
      id: 'user-admin',
      name: 'Ana Paredes',
      email: 'ana.admin@codilabs.demo',
      password: 'Demo2026!',
      role: 'admin',
      zone: 'Lima Metropolitana',
      phone: '+51 999 102 200',
      status: 'active',
    },
    {
      id: 'user-supervisor',
      name: 'Luis Vega',
      email: 'luis.supervisor@codilabs.demo',
      password: 'Demo2026!',
      role: 'supervisor',
      zone: 'Centro y Sur',
      phone: '+51 999 102 201',
      status: 'active',
    },
    {
      id: 'user-driver',
      name: 'Carlos Rojas',
      email: 'carlos.reparto@codilabs.demo',
      password: 'Demo2026!',
      role: 'driver',
      zone: 'Lima Clínica',
      phone: '+51 999 102 202',
      status: 'active',
    },
    {
      id: 'user-agent',
      name: 'Elena Quispe',
      email: 'elena.provincia@codilabs.demo',
      password: 'Demo2026!',
      role: 'agent',
      zone: 'Sur Andino',
      phone: '+51 999 102 203',
      status: 'idle',
    },
  ]
}

export function createInitialState(): AppState {
  const users = baseUsers()
  const now = '2026-03-17T18:20:00.000Z'

  const deliveryUrbanClosed: Delivery = {
    id: 'delivery-urban-1',
    guideNumber: 'GR-984512',
    clientName: 'Clínica San Gabriel',
    destination: 'Av. La Marina 2955, Lima',
    region: 'Lima',
    channel: 'urban',
    assignedTo: 'user-driver',
    status: 'delivered',
    syncStatus: 'synced',
    startedAt: '2026-03-17T12:04:00.000Z',
    endedAt: '2026-03-17T12:27:00.000Z',
    kilometers: 14,
    observations: 'Entrega de monitor multiparámetro con conformidad del área biomédica.',
    geoTarget: referencePoints.lima,
    lastGeo: createGeoPoint(referencePoints.lima, 8),
    evidences: [
      createEvidence('customerReceipt', 'Recepción de clínica', '2026-03-17T12:24:00.000Z'),
      createEvidence('signedGuide', 'Guía firmada', '2026-03-17T12:25:00.000Z'),
    ],
    history: [
      buildTimelineEvent({
        kind: 'movement',
        title: 'Salida a destino',
        description: 'Ruta iniciada desde almacén central.',
        actorId: 'user-driver',
        at: '2026-03-17T12:04:00.000Z',
        statusSnapshot: 'pending',
        syncStatus: 'synced',
        geo: createGeoPoint(referencePoints.surco, 10),
      }),
      buildTimelineEvent({
        kind: 'delivery',
        title: 'Entrega confirmada',
        description: 'Cliente recibió equipo y firmó guía.',
        actorId: 'user-driver',
        at: '2026-03-17T12:27:00.000Z',
        statusSnapshot: 'delivered',
        syncStatus: 'synced',
        geo: createGeoPoint(referencePoints.lima, 8),
        evidences: [
          createEvidence('customerReceipt', 'Recepción de clínica', '2026-03-17T12:24:00.000Z'),
          createEvidence('signedGuide', 'Guía firmada', '2026-03-17T12:25:00.000Z'),
        ],
      }),
    ],
  }

  const deliveryUrbanPending: Delivery = {
    id: 'delivery-urban-2',
    guideNumber: 'GR-984514',
    clientName: 'Hospital del Niño',
    destination: 'Av. Brasil 600, Lima',
    region: 'Lima',
    channel: 'urban',
    assignedTo: 'user-driver',
    status: 'pending',
    syncStatus: 'synced',
    startedAt: '2026-03-17T14:20:00.000Z',
    kilometers: 22,
    observations: 'Pendiente de validación del área de recepción.',
    geoTarget: referencePoints.lima,
    lastGeo: createGeoPoint(referencePoints.miraflores, 11),
    evidences: [],
    history: [
      buildTimelineEvent({
        kind: 'movement',
        title: 'En ruta',
        description: 'Unidad salió hacia sede hospitalaria.',
        actorId: 'user-driver',
        at: '2026-03-17T14:20:00.000Z',
        statusSnapshot: 'pending',
        syncStatus: 'synced',
        geo: createGeoPoint(referencePoints.miraflores, 11),
      }),
    ],
  }

  const deliveryUrbanIssue: Delivery = {
    id: 'delivery-urban-3',
    guideNumber: 'GR-984518',
    clientName: 'Clínica Delgado',
    destination: 'Av. Angamos Oeste 300, Lima',
    region: 'Lima',
    channel: 'urban',
    assignedTo: 'user-driver',
    status: 'incident',
    syncStatus: 'error',
    startedAt: '2026-03-17T15:10:00.000Z',
    endedAt: '2026-03-17T15:24:00.000Z',
    kilometers: 31,
    observations: 'No se permitió el ingreso por diferencia en horario de recepción.',
    geoTarget: referencePoints.miraflores,
    lastGeo: createGeoPoint(referencePoints.miraflores, 13),
    evidences: [
      createEvidence('incidentPhoto', 'Puerta cerrada', '2026-03-17T15:23:00.000Z'),
    ],
    history: [
      buildTimelineEvent({
        kind: 'incident',
        title: 'Incidencia registrada',
        description: 'Se documenta restricción de ingreso y se solicita reprogramación.',
        actorId: 'user-driver',
        at: '2026-03-17T15:24:00.000Z',
        statusSnapshot: 'incident',
        syncStatus: 'error',
        geo: createGeoPoint(referencePoints.miraflores, 13),
        evidences: [
          createEvidence('incidentPhoto', 'Puerta cerrada', '2026-03-17T15:23:00.000Z'),
        ],
      }),
    ],
  }

  const deliveryProvinceTransit: Delivery = {
    id: 'delivery-province-1',
    guideNumber: 'GR-984521',
    clientName: 'Hospital Regional de Arequipa',
    destination: 'Av. Alcides Carrión s/n, Arequipa',
    region: 'Arequipa',
    channel: 'province',
    assignedTo: 'user-driver',
    provinceAgentId: 'user-agent',
    status: 'inTransit',
    syncStatus: 'synced',
    startedAt: '2026-03-17T10:02:00.000Z',
    endedAt: '2026-03-17T10:38:00.000Z',
    kilometers: 19,
    observations: 'Despacho entregado a agencia interprovincial con tracking verificado.',
    agencyName: 'Transportes Pacífico Cargo',
    trackingCode: 'AQP-TRK-4471',
    geoTarget: referencePoints.arequipa,
    lastGeo: createGeoPoint(referencePoints.lima, 8),
    evidences: [
      createEvidence('agencyReceipt', 'Boleta de agencia', '2026-03-17T10:31:00.000Z'),
      createEvidence('dispatchGuide', 'Guía física de despacho', '2026-03-17T10:32:00.000Z'),
    ],
    history: [
      buildTimelineEvent({
        kind: 'agencyDispatch',
        title: 'Despacho en agencia',
        description: 'Mercadería dejada en agencia con tracking AQP-TRK-4471.',
        actorId: 'user-driver',
        at: '2026-03-17T10:38:00.000Z',
        statusSnapshot: 'inTransit',
        syncStatus: 'synced',
        geo: createGeoPoint(referencePoints.lima, 8),
        evidences: [
          createEvidence('agencyReceipt', 'Boleta de agencia', '2026-03-17T10:31:00.000Z'),
          createEvidence('dispatchGuide', 'Guía física de despacho', '2026-03-17T10:32:00.000Z'),
        ],
      }),
    ],
  }

  const deliveryProvinceAgent: Delivery = {
    id: 'delivery-province-2',
    guideNumber: 'GR-984530',
    clientName: 'Clínica San Juan de Dios',
    destination: 'Av. de la Cultura 720, Cusco',
    region: 'Cusco',
    channel: 'province',
    assignedTo: 'user-driver',
    provinceAgentId: 'user-agent',
    status: 'withAgent',
    syncStatus: 'pending',
    startedAt: '2026-03-17T09:10:00.000Z',
    endedAt: '2026-03-17T16:50:00.000Z',
    kilometers: 24,
    observations: 'Agente local retiró el equipo y está programando entrega final.',
    agencyName: 'Andes Cargo Cusco',
    trackingCode: 'CUS-TRK-8820',
    geoTarget: referencePoints.cusco,
    lastGeo: createGeoPoint(referencePoints.cusco, 9),
    evidences: [
      createEvidence('agencyReceipt', 'Boleta Andes Cargo', '2026-03-17T09:30:00.000Z'),
    ],
    history: [
      buildTimelineEvent({
        kind: 'agencyDispatch',
        title: 'Despacho interprovincial',
        description: 'Enviado desde Lima a Cusco con tracking CUS-TRK-8820.',
        actorId: 'user-driver',
        at: '2026-03-17T09:34:00.000Z',
        statusSnapshot: 'inTransit',
        syncStatus: 'synced',
        geo: createGeoPoint(referencePoints.lima, 9),
        evidences: [createEvidence('agencyReceipt', 'Boleta Andes Cargo', '2026-03-17T09:30:00.000Z')],
      }),
      buildTimelineEvent({
        kind: 'agentPickup',
        title: 'Recojo por agente',
        description: 'Agente provincial retira mercadería en agencia local.',
        actorId: 'user-agent',
        at: '2026-03-17T16:50:00.000Z',
        statusSnapshot: 'withAgent',
        syncStatus: 'pending',
        geo: createGeoPoint(referencePoints.cusco, 9),
      }),
    ],
  }

  const deliveryProvinceClosed: Delivery = {
    id: 'delivery-province-3',
    guideNumber: 'GR-984535',
    clientName: 'Hospital Belén de Trujillo',
    destination: 'Jr. Bolognesi 450, Trujillo',
    region: 'La Libertad',
    channel: 'province',
    assignedTo: 'user-driver',
    provinceAgentId: 'user-agent',
    status: 'delivered',
    syncStatus: 'synced',
    startedAt: '2026-03-16T11:10:00.000Z',
    endedAt: '2026-03-17T11:48:00.000Z',
    kilometers: 28,
    observations: 'Entrega final con evidencia fotográfica y confirmación del cliente.',
    agencyName: 'Norte Express',
    trackingCode: 'TRU-TRK-2012',
    geoTarget: referencePoints.trujillo,
    lastGeo: createGeoPoint(referencePoints.trujillo, 7),
    evidences: [
      createEvidence('customerReceipt', 'Recepción final Trujillo', '2026-03-17T11:45:00.000Z'),
      createEvidence('signedGuide', 'Guía firmada Trujillo', '2026-03-17T11:46:00.000Z'),
    ],
    history: [
      buildTimelineEvent({
        kind: 'agencyDispatch',
        title: 'Salida a provincia',
        description: 'Guía entregada a Norte Express.',
        actorId: 'user-driver',
        at: '2026-03-16T11:10:00.000Z',
        statusSnapshot: 'inTransit',
        syncStatus: 'synced',
        geo: createGeoPoint(referencePoints.lima, 8),
      }),
      buildTimelineEvent({
        kind: 'agentPickup',
        title: 'Recojo en agencia',
        description: 'Agente provincial retiró equipo para entrega final.',
        actorId: 'user-agent',
        at: '2026-03-17T09:12:00.000Z',
        statusSnapshot: 'withAgent',
        syncStatus: 'synced',
        geo: createGeoPoint(referencePoints.trujillo, 10),
      }),
      buildTimelineEvent({
        kind: 'finalDelivery',
        title: 'Entrega final completada',
        description: 'Cliente final recibió el equipo y se cerró la guía.',
        actorId: 'user-agent',
        at: '2026-03-17T11:48:00.000Z',
        statusSnapshot: 'delivered',
        syncStatus: 'synced',
        geo: createGeoPoint(referencePoints.trujillo, 7),
        evidences: [
          createEvidence('customerReceipt', 'Recepción final Trujillo', '2026-03-17T11:45:00.000Z'),
          createEvidence('signedGuide', 'Guía firmada Trujillo', '2026-03-17T11:46:00.000Z'),
        ],
      }),
    ],
  }

  return {
    deliveries: [
      deliveryUrbanClosed,
      deliveryUrbanPending,
      deliveryUrbanIssue,
      deliveryProvinceTransit,
      deliveryProvinceAgent,
      deliveryProvinceClosed,
    ],
    journals: [
      {
        id: 'journal-2026-03-17-driver',
        date: '2026-03-17',
        driverId: 'user-driver',
        status: 'open',
        startedAt: '2026-03-17T07:05:00.000Z',
        observations: 'Jornada iniciada con 6 guías asignadas y 2 despachos a provincia.',
      },
    ],
    users,
    imports: [
      {
        id: 'import-2026-03-17-01',
        name: 'manifiesto_manana_17032026.xlsx',
        createdAt: '2026-03-17T06:40:00.000Z',
        rows: 24,
        status: 'processed',
        notes: 'Precarga de guías para Lima, Arequipa y Cusco.',
      },
    ],
    lastSyncAt: now,
  }
}
