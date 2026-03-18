import { useDeferredValue, useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import './App.css'
import {
  actionLabels,
  buildTimelineEvent,
  createEvidence,
  createGeoPoint,
  createInitialState,
  demoScript,
  distanceInMeters,
  evidenceLabels,
  openDecisions,
  requirementCoverage,
  roleDescriptions,
  roleLabels,
  statusLabels,
  syncLabels,
  type AppState,
  type AppUser,
  type Delivery,
  type DeliveryStatus,
  type EvidenceType,
  type ImportBatch,
  type MobileAction,
  type Role,
  type SyncStatus,
  type TimelineEvent,
} from './demoData'

type WebTab = 'dashboard' | 'operations' | 'journals' | 'users' | 'reports' | 'imports'
type MobileTab = 'journey' | 'register' | 'pending' | 'province'

type FilterState = {
  query: string
  status: DeliveryStatus | 'all'
  assignedTo: string | 'all'
  region: string | 'all'
  channel: 'all' | 'urban' | 'province'
}

type MobileFormState = {
  guideNumber: string
  clientName: string
  destination: string
  kilometers: string
  observations: string
  agencyName: string
  trackingCode: string
  motive: string
  evidenceTypes: EvidenceType[]
}

const storageKey = 'codilabs-logistics-demo-state'
const sessionKey = 'codilabs-logistics-demo-session'
const recoveryMessage =
  'Recuperación demo: el flujo dispara envío de enlace temporal por correo y obliga a cambio de contraseña en el siguiente acceso.'

const webTabs: Array<{
  id: WebTab
  label: string
  roles: Role[]
}> = [
  { id: 'dashboard', label: 'Dashboard', roles: ['admin', 'supervisor'] },
  { id: 'operations', label: 'Operación', roles: ['admin', 'supervisor'] },
  { id: 'journals', label: 'Bitácora', roles: ['admin', 'supervisor', 'driver'] },
  { id: 'users', label: 'Usuarios', roles: ['admin'] },
  { id: 'reports', label: 'Reportes', roles: ['admin', 'supervisor'] },
  { id: 'imports', label: 'Import / Export', roles: ['admin'] },
]

const mobileTabs: Array<{
  id: MobileTab
  label: string
}> = [
  { id: 'journey', label: 'Jornada' },
  { id: 'register', label: 'Registrar' },
  { id: 'pending', label: 'Pendientes' },
  { id: 'province', label: 'Provincia' },
]

function getStoredState() {
  const raw = window.localStorage.getItem(storageKey)
  if (!raw) {
    return createInitialState()
  }

  try {
    return JSON.parse(raw) as AppState
  } catch {
    return createInitialState()
  }
}

function getStoredSession() {
  return window.localStorage.getItem(sessionKey)
}

function formatDateTime(value?: string) {
  if (!value) return 'Sin registro'
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function formatHour(value?: string) {
  if (!value) return '--:--'
  return new Intl.DateTimeFormat('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function formatDay(value?: string) {
  if (!value) return 'Sin fecha'
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
  }).format(new Date(value))
}

function inferRegion(destination: string) {
  const normalized = destination.toLowerCase()

  if (normalized.includes('arequipa')) return 'Arequipa'
  if (normalized.includes('cusco')) return 'Cusco'
  if (normalized.includes('trujillo')) return 'La Libertad'
  return 'Lima'
}

function getTargetGeo(region: string) {
  switch (region) {
    case 'Arequipa':
      return { lat: -16.409, lng: -71.5375 }
    case 'Cusco':
      return { lat: -13.5319, lng: -71.9675 }
    case 'La Libertad':
      return { lat: -8.1091, lng: -79.0215 }
    default:
      return { lat: -12.0464, lng: -77.0428 }
  }
}

function statusClass(status: DeliveryStatus) {
  return `status-pill status-${status}`
}

function syncClass(syncStatus: SyncStatus) {
  return `sync-pill sync-${syncStatus}`
}

function emptyMobileForm(): MobileFormState {
  return {
    guideNumber: '',
    clientName: '',
    destination: '',
    kilometers: '',
    observations: '',
    agencyName: '',
    trackingCode: '',
    motive: '',
    evidenceTypes: [],
  }
}

function buildMobileForm(action: MobileAction, delivery?: Delivery): MobileFormState {
  const base = emptyMobileForm()
  if (!delivery) {
    if (action === 'delivery') {
      return { ...base, evidenceTypes: ['customerReceipt', 'signedGuide'] }
    }
    if (action === 'incident') {
      return { ...base, evidenceTypes: ['incidentPhoto'] }
    }
    if (action === 'agencyDispatch') {
      return { ...base, evidenceTypes: ['agencyReceipt', 'dispatchGuide'] }
    }
    if (action === 'finalDelivery') {
      return { ...base, evidenceTypes: ['customerReceipt', 'signedGuide'] }
    }
    return base
  }

  return {
    guideNumber: delivery.guideNumber,
    clientName: delivery.clientName,
    destination: delivery.destination,
    kilometers: String(delivery.kilometers),
    observations: delivery.observations,
    agencyName: delivery.agencyName ?? '',
    trackingCode: delivery.trackingCode ?? '',
    motive: '',
    evidenceTypes:
      action === 'incident'
        ? ['incidentPhoto']
        : action === 'agencyDispatch'
          ? ['agencyReceipt', 'dispatchGuide']
          : action === 'delivery' || action === 'finalDelivery'
            ? ['customerReceipt', 'signedGuide']
            : [],
  }
}

function buildExportMarkup(deliveries: Delivery[], users: AppUser[]) {
  const userMap = new Map(users.map((user) => [user.id, user.name]))
  const rows = deliveries
    .map(
      (delivery) => `<tr>
        <td>${delivery.guideNumber}</td>
        <td>${delivery.clientName}</td>
        <td>${delivery.destination}</td>
        <td>${userMap.get(delivery.assignedTo) ?? 'Sin asignar'}</td>
        <td>${statusLabels[delivery.status]}</td>
        <td>${formatHour(delivery.startedAt)}</td>
        <td>${formatHour(delivery.endedAt)}</td>
        <td>${delivery.kilometers}</td>
        <td>${delivery.observations}</td>
        <td>${delivery.channel === 'urban' ? 'Urbano' : 'Provincia'}</td>
      </tr>`,
    )
    .join('')

  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <style>
      body { font-family: Arial, sans-serif; padding: 16px; }
      h1 { font-size: 20px; margin-bottom: 8px; }
      table { border-collapse: collapse; width: 100%; }
      th, td { border: 1px solid #d4d9e2; padding: 8px; font-size: 12px; text-align: left; }
      th { background: #edf2ff; }
    </style>
  </head>
  <body>
    <h1>Bitácora operativa exportada</h1>
    <p>Empresa demo de transporte de equipos médicos - ${formatDay(new Date().toISOString())}</p>
    <table>
      <thead>
        <tr>
          <th>Guía</th>
          <th>Cliente</th>
          <th>Destino</th>
          <th>Responsable</th>
          <th>Estado</th>
          <th>Hora inicio</th>
          <th>Hora fin</th>
          <th>Kilómetros</th>
          <th>Observaciones</th>
          <th>Canal</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  </body>
</html>`
}

function parseImportText(
  text: string,
  fileName: string,
): Array<{
  guideNumber: string
  clientName: string
  destination: string
  region: string
  channel: 'urban' | 'province'
}> {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  if (lines.length < 2) {
    throw new Error(`El archivo ${fileName} no contiene filas suficientes para importar.`)
  }

  const separator = lines[0].includes(';') ? ';' : ','
  const headers = lines[0].split(separator).map((cell) => cell.trim().toLowerCase())
  const rows = lines.slice(1)

  return rows.map((row) => {
    const values = row.split(separator).map((cell) => cell.trim())
    const record = Object.fromEntries(headers.map((header, index) => [header, values[index] ?? '']))
    return {
      guideNumber: record.guia || record.guide || record.guidenum || record.guianumero,
      clientName: record.cliente || record.client || 'Cliente importado',
      destination: record.destino || record.destination || 'Destino pendiente',
      region: record.region || record.región || inferRegion(record.destino || record.destination || ''),
      channel:
        record.canal === 'province' || record.canal === 'provincia'
          ? ('province' as const)
          : ('urban' as const),
    }
  })
}

function MetricCard(props: {
  label: string
  value: string
  tone?: 'neutral' | 'success' | 'warning' | 'danger'
  caption: string
}) {
  return (
    <article className={`metric-card metric-${props.tone ?? 'neutral'}`}>
      <span className="metric-label">{props.label}</span>
      <strong>{props.value}</strong>
      <p>{props.caption}</p>
    </article>
  )
}

function EvidenceCard({ evidence }: { evidence: Delivery['evidences'][number] }) {
  return (
    <figure className="evidence-card">
      <img src={evidence.url} alt={evidence.title} />
      <figcaption>
        <strong>{evidence.title}</strong>
        <span>{evidenceLabels[evidence.type]}</span>
        <time>{formatDateTime(evidence.capturedAt)}</time>
      </figcaption>
    </figure>
  )
}

function TimelineRow(props: {
  event: TimelineEvent
  actorName: string
}) {
  return (
    <article className="timeline-row">
      <div className="timeline-dot" />
      <div className="timeline-body">
        <header>
          <strong>{props.event.title}</strong>
          <span className={syncClass(props.event.syncStatus)}>{syncLabels[props.event.syncStatus]}</span>
        </header>
        <p>{props.event.description}</p>
        <div className="timeline-meta">
          <span>{props.actorName}</span>
          <time>{formatDateTime(props.event.at)}</time>
          <span>{statusLabels[props.event.statusSnapshot]}</span>
          {props.event.geo ? (
            <span>
              GPS {props.event.geo.lat}, {props.event.geo.lng}
            </span>
          ) : null}
        </div>
      </div>
    </article>
  )
}

function App() {
  const [appState, setAppState] = useState<AppState>(() => getStoredState())
  const [sessionUserId, setSessionUserId] = useState<string | null>(() => getStoredSession())
  const [isOnline, setIsOnline] = useState(true)
  const [activeWebTab, setActiveWebTab] = useState<WebTab>('dashboard')
  const [activeMobileTab, setActiveMobileTab] = useState<MobileTab>('journey')
  const [selectedDeliveryId, setSelectedDeliveryId] = useState(appState.deliveries[0]?.id ?? '')
  const [selectedAction, setSelectedAction] = useState<MobileAction>('movement')
  const [filters, setFilters] = useState<FilterState>({
    query: '',
    status: 'all',
    assignedTo: 'all',
    region: 'all',
    channel: 'all',
  })
  const [loginForm, setLoginForm] = useState({
    email: 'ana.admin@codilabs.demo',
    password: 'Demo2026!',
  })
  const [loginError, setLoginError] = useState('')
  const [showRecovery, setShowRecovery] = useState(false)
  const [flashMessage, setFlashMessage] = useState('Demo cargada con datos persistentes en localStorage.')
  const [importMessage, setImportMessage] = useState('')
  const [mobileForm, setMobileForm] = useState<MobileFormState>(() =>
    buildMobileForm('movement', appState.deliveries[0]),
  )

  const deferredQuery = useDeferredValue(filters.query)
  const currentUser = appState.users.find((user) => user.id === sessionUserId) ?? null
  const availableTabs = webTabs.filter((tab) => !currentUser || tab.roles.includes(currentUser.role))
  const selectedDelivery =
    appState.deliveries.find((delivery) => delivery.id === selectedDeliveryId) ?? appState.deliveries[0]
  const journal = appState.journals.find((item) => item.driverId === 'user-driver')
  const userMap = new Map(appState.users.map((user) => [user.id, user]))
  const filteredDeliveries = appState.deliveries.filter((delivery) => {
    const queryMatch =
      deferredQuery.length === 0 ||
      [delivery.guideNumber, delivery.clientName, delivery.destination]
        .join(' ')
        .toLowerCase()
        .includes(deferredQuery.toLowerCase())

    const statusMatch = filters.status === 'all' || delivery.status === filters.status
    const assignedMatch = filters.assignedTo === 'all' || delivery.assignedTo === filters.assignedTo
    const regionMatch = filters.region === 'all' || delivery.region === filters.region
    const channelMatch = filters.channel === 'all' || delivery.channel === filters.channel
    return queryMatch && statusMatch && assignedMatch && regionMatch && channelMatch
  })
  const pendingSyncDeliveries = appState.deliveries.filter((delivery) => delivery.syncStatus === 'pending')
  const syncErrors = appState.deliveries.filter((delivery) => delivery.syncStatus === 'error')
  const deliveredCount = appState.deliveries.filter((delivery) => delivery.status === 'delivered').length
  const incidentCount = appState.deliveries.filter((delivery) => delivery.status === 'incident').length
  const directFlowCount = appState.deliveries.filter((delivery) => delivery.channel === 'urban').length
  const provinceFlowCount = appState.deliveries.filter((delivery) => delivery.channel === 'province').length
  const gpsDistance =
    selectedDelivery?.lastGeo
      ? distanceInMeters(selectedDelivery.geoTarget, {
          lat: selectedDelivery.lastGeo.lat,
          lng: selectedDelivery.lastGeo.lng,
        })
      : 0

  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(appState))
  }, [appState])

  useEffect(() => {
    if (sessionUserId) {
      window.localStorage.setItem(sessionKey, sessionUserId)
    } else {
      window.localStorage.removeItem(sessionKey)
    }
  }, [sessionUserId])

  useEffect(() => {
    if (!selectedDeliveryId && appState.deliveries[0]) {
      setSelectedDeliveryId(appState.deliveries[0].id)
    }
  }, [appState.deliveries, selectedDeliveryId])

  useEffect(() => {
    setMobileForm(buildMobileForm(selectedAction, selectedDelivery))
  }, [selectedAction, selectedDelivery])

  useEffect(() => {
    if (!currentUser) return
    if (availableTabs.some((tab) => tab.id === activeWebTab)) return
    setActiveWebTab(availableTabs[0]?.id ?? 'journals')
  }, [activeWebTab, availableTabs, currentUser])

  useEffect(() => {
    if (!isOnline || pendingSyncDeliveries.length === 0) return

    const timeoutId = window.setTimeout(() => {
      setAppState((current) => ({
        ...current,
        deliveries: current.deliveries.map((delivery) => {
          if (delivery.syncStatus !== 'pending') return delivery
          return {
            ...delivery,
            syncStatus: 'synced',
            history: [
              ...delivery.history,
              buildTimelineEvent({
                kind: 'sync',
                title: 'Sincronización automática',
                description: 'El registro se replicó en el panel web al recuperar conectividad.',
                actorId: currentUser?.id ?? 'user-supervisor',
                at: new Date().toISOString(),
                statusSnapshot: delivery.status,
                syncStatus: 'synced',
                geo: delivery.lastGeo,
              }),
            ],
          }
        }),
        lastSyncAt: new Date().toISOString(),
      }))
      setFlashMessage(`Se sincronizaron ${pendingSyncDeliveries.length} registros pendientes.`)
    }, 1200)

    return () => window.clearTimeout(timeoutId)
  }, [currentUser?.id, isOnline, pendingSyncDeliveries.length, pendingSyncDeliveries])

  useEffect(() => {
    if (!flashMessage) return
    const timeoutId = window.setTimeout(() => setFlashMessage(''), 3200)
    return () => window.clearTimeout(timeoutId)
  }, [flashMessage])

  function handleLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const user = appState.users.find(
      (candidate) =>
        candidate.email.toLowerCase() === loginForm.email.toLowerCase() &&
        candidate.password === loginForm.password,
    )

    if (!user) {
      setLoginError('Credenciales inválidas para la demo. Usa uno de los accesos sugeridos.')
      return
    }

    setSessionUserId(user.id)
    setLoginError('')
    setShowRecovery(false)
    setFlashMessage(`Sesión iniciada como ${roleLabels[user.role]}.`)
  }

  function resetDemo() {
    const state = createInitialState()
    setAppState(state)
    setSelectedDeliveryId(state.deliveries[0]?.id ?? '')
    setSelectedAction('movement')
    setMobileForm(buildMobileForm('movement', state.deliveries[0]))
    setImportMessage('')
    setFlashMessage('Se restauró la demo al estado base.')
  }

  function handleLogout() {
    setSessionUserId(null)
    setFlashMessage('Sesión cerrada. Los datos de demo permanecen guardados localmente.')
  }

  function retrySync(deliveryId: string) {
    setAppState((current) => ({
      ...current,
      deliveries: current.deliveries.map((delivery) => {
        if (delivery.id !== deliveryId) return delivery
        return {
          ...delivery,
          syncStatus: isOnline ? 'synced' : 'pending',
          history: [
            ...delivery.history,
            buildTimelineEvent({
              kind: 'sync',
              title: isOnline ? 'Reintento exitoso' : 'Reintento en cola',
              description: isOnline
                ? 'El error fue corregido y el registro quedó sincronizado.'
                : 'El registro quedó en cola hasta recuperar conectividad.',
              actorId: currentUser?.id ?? 'user-supervisor',
              at: new Date().toISOString(),
              statusSnapshot: delivery.status,
              syncStatus: isOnline ? 'synced' : 'pending',
              geo: delivery.lastGeo,
            }),
          ],
        }
      }),
      lastSyncAt: isOnline ? new Date().toISOString() : current.lastSyncAt,
    }))
    setFlashMessage(isOnline ? 'Reintento ejecutado con éxito.' : 'Reintento guardado en cola offline.')
  }

  function handleEvidenceToggle(type: EvidenceType) {
    setMobileForm((current) => ({
      ...current,
      evidenceTypes: current.evidenceTypes.includes(type)
        ? current.evidenceTypes.filter((entry) => entry !== type)
        : [...current.evidenceTypes, type],
    }))
  }

  function handleActionPreset(action: MobileAction, guideNumber?: string) {
    const delivery = appState.deliveries.find((item) => item.guideNumber === guideNumber) ?? selectedDelivery
    setSelectedAction(action)
    if (delivery) {
      setSelectedDeliveryId(delivery.id)
      setMobileForm(buildMobileForm(action, delivery))
    } else {
      setMobileForm(buildMobileForm(action))
    }
    setActiveMobileTab('register')
  }

  function handleMobileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!currentUser) {
      setFlashMessage('Necesitas iniciar sesión para registrar eventos.')
      return
    }

    const guideNumber = mobileForm.guideNumber.trim().toUpperCase()
    const destination = mobileForm.destination.trim()
    const clientName = mobileForm.clientName.trim() || 'Cliente por confirmar'
    const kilometers = Number(mobileForm.kilometers)
    const observations = mobileForm.observations.trim()
    const existingDelivery =
      appState.deliveries.find((delivery) => delivery.guideNumber === guideNumber) ?? selectedDelivery

    if (!guideNumber || !destination || Number.isNaN(kilometers)) {
      setFlashMessage('Completa guía, destino y kilómetros antes de registrar.')
      return
    }

    if (
      existingDelivery &&
      existingDelivery.status === 'delivered' &&
      selectedAction !== 'movement' &&
      selectedAction !== 'incident'
    ) {
      setFlashMessage('La demo bloquea ediciones operativas sobre entregas cerradas para resaltar trazabilidad inmutable.')
      return
    }

    if (selectedAction === 'agencyDispatch' && (!mobileForm.agencyName.trim() || !mobileForm.trackingCode.trim())) {
      setFlashMessage('Despacho en agencia requiere nombre de agencia y clave de recojo / tracking.')
      return
    }

    if (selectedAction === 'incident' && !mobileForm.motive.trim()) {
      setFlashMessage('La incidencia requiere motivo para el reporte operativo.')
      return
    }

    const region = inferRegion(destination)
    const geoTarget = existingDelivery?.geoTarget ?? getTargetGeo(region)
    const geo = createGeoPoint(geoTarget, selectedAction === 'incident' ? 13 : 8)
    const syncStatus: SyncStatus = isOnline ? 'synced' : 'pending'
    const submittedAt = new Date().toISOString()
    const evidenceTypes =
      mobileForm.evidenceTypes.length > 0
        ? mobileForm.evidenceTypes
        : selectedAction === 'delivery' || selectedAction === 'finalDelivery'
          ? (['customerReceipt', 'signedGuide'] satisfies EvidenceType[])
          : selectedAction === 'agencyDispatch'
            ? (['agencyReceipt', 'dispatchGuide'] satisfies EvidenceType[])
            : selectedAction === 'incident'
              ? (['incidentPhoto'] satisfies EvidenceType[])
              : []
    const evidences = evidenceTypes.map((type) =>
      createEvidence(type, `${evidenceLabels[type]} ${guideNumber}`, submittedAt),
    )

    const newStatus: DeliveryStatus =
      selectedAction === 'delivery' || selectedAction === 'finalDelivery'
        ? 'delivered'
        : selectedAction === 'incident'
          ? 'incident'
          : selectedAction === 'agencyDispatch'
            ? 'inTransit'
            : selectedAction === 'agentPickup'
              ? 'withAgent'
              : 'pending'

    const timelineTitle =
      selectedAction === 'movement'
        ? 'Movimiento registrado'
        : selectedAction === 'delivery'
          ? 'Entrega urbana completada'
          : selectedAction === 'incident'
            ? 'Incidencia operativa'
            : selectedAction === 'agencyDispatch'
              ? 'Despacho en agencia'
              : selectedAction === 'agentPickup'
                ? 'Recojo confirmado por agente'
                : 'Entrega final en provincia'

    const description =
      selectedAction === 'movement'
        ? `Ruta iniciada o actualizada hacia ${destination}.`
        : selectedAction === 'delivery'
          ? `Entrega directa a ${clientName} con evidencias fotográficas y geolocalización.`
          : selectedAction === 'incident'
            ? `Incidencia: ${mobileForm.motive.trim()}. ${observations || 'Se notificó al panel operativo.'}`
            : selectedAction === 'agencyDispatch'
              ? `Mercadería despachada vía ${mobileForm.agencyName.trim()} con tracking ${mobileForm.trackingCode.trim()}.`
              : selectedAction === 'agentPickup'
                ? `Agente provincial tomó control de la guía ${guideNumber} para reparto local.`
                : `Cierre de entrega final para ${clientName} con conformidad del cliente.`

    const eventKind =
      selectedAction === 'movement'
        ? 'movement'
        : selectedAction === 'delivery'
          ? 'delivery'
          : selectedAction === 'incident'
            ? 'incident'
            : selectedAction === 'agencyDispatch'
              ? 'agencyDispatch'
              : selectedAction === 'agentPickup'
                ? 'agentPickup'
                : 'finalDelivery'

    const timelineEvent = buildTimelineEvent({
      kind: eventKind,
      title: timelineTitle,
      description,
      actorId: currentUser.id,
      at: submittedAt,
      statusSnapshot: newStatus,
      syncStatus,
      geo,
      evidences,
    })

    setAppState((current) => {
      const candidate = current.deliveries.find((delivery) => delivery.guideNumber === guideNumber)
      const nextDelivery: Delivery = candidate
        ? {
            ...candidate,
            clientName,
            destination,
            region,
            channel:
              selectedAction === 'agencyDispatch' ||
              selectedAction === 'agentPickup' ||
              selectedAction === 'finalDelivery'
                ? 'province'
                : candidate.channel,
            provinceAgentId:
              selectedAction === 'agencyDispatch' || selectedAction === 'agentPickup' || selectedAction === 'finalDelivery'
                ? current.users.find((user) => user.role === 'agent')?.id
                : candidate.provinceAgentId,
            status: newStatus,
            syncStatus,
            startedAt: candidate.startedAt ?? submittedAt,
            endedAt:
              selectedAction === 'delivery' ||
              selectedAction === 'incident' ||
              selectedAction === 'agencyDispatch' ||
              selectedAction === 'agentPickup' ||
              selectedAction === 'finalDelivery'
                ? submittedAt
                : candidate.endedAt,
            kilometers,
            observations,
            agencyName:
              selectedAction === 'agencyDispatch' ? mobileForm.agencyName.trim() : candidate.agencyName,
            trackingCode:
              selectedAction === 'agencyDispatch'
                ? mobileForm.trackingCode.trim()
                : candidate.trackingCode,
            geoTarget,
            lastGeo: geo,
            evidences: [...candidate.evidences, ...evidences],
            history: [...candidate.history, timelineEvent],
          }
        : {
            id: crypto.randomUUID(),
            guideNumber,
            clientName,
            destination,
            region,
            channel:
              selectedAction === 'agencyDispatch' ||
              selectedAction === 'agentPickup' ||
              selectedAction === 'finalDelivery'
                ? 'province'
                : 'urban',
            assignedTo:
              currentUser.role === 'driver'
                ? currentUser.id
                : current.users.find((user) => user.role === 'driver')?.id ?? currentUser.id,
            provinceAgentId:
              selectedAction === 'agencyDispatch' ||
              selectedAction === 'agentPickup' ||
              selectedAction === 'finalDelivery'
                ? current.users.find((user) => user.role === 'agent')?.id
                : undefined,
            status: newStatus,
            syncStatus,
            startedAt: submittedAt,
            endedAt:
              selectedAction === 'movement'
                ? undefined
                : submittedAt,
            kilometers,
            observations,
            agencyName: mobileForm.agencyName.trim() || undefined,
            trackingCode: mobileForm.trackingCode.trim() || undefined,
            geoTarget,
            lastGeo: geo,
            evidences,
            history: [timelineEvent],
          }

      const nextDeliveries = candidate
        ? current.deliveries.map((delivery) => (delivery.guideNumber === guideNumber ? nextDelivery : delivery))
        : [nextDelivery, ...current.deliveries]

      return {
        ...current,
        deliveries: nextDeliveries,
        lastSyncAt: isOnline ? submittedAt : current.lastSyncAt,
      }
    })

    setSelectedDeliveryId(existingDelivery?.id ?? '')
    setMobileForm(buildMobileForm(selectedAction))
    setActiveMobileTab('pending')
    setFlashMessage(
      isOnline
        ? `${actionLabels[selectedAction]} registrada y visible en el panel web.`
        : `${actionLabels[selectedAction]} guardada offline. Quedó en cola de sincronización.`,
    )
  }

  function handleImportSeed() {
    const submittedAt = new Date().toISOString()
    const templateRows = [
      {
        guideNumber: 'GR-990001',
        clientName: 'Clínica Los Olivos',
        destination: 'Av. Universitaria 2200, Lima',
        region: 'Lima',
        channel: 'urban' as const,
      },
      {
        guideNumber: 'GR-990002',
        clientName: 'Hospital Regional del Cusco',
        destination: 'Av. Huayruropata 650, Cusco',
        region: 'Cusco',
        channel: 'province' as const,
      },
    ]

    setAppState((current) => ({
      ...current,
      deliveries: [
        ...templateRows.map((row) => ({
          id: crypto.randomUUID(),
          guideNumber: row.guideNumber,
          clientName: row.clientName,
          destination: row.destination,
          region: row.region,
          channel: row.channel,
          assignedTo: current.users.find((user) => user.role === 'driver')?.id ?? 'user-driver',
          provinceAgentId: row.channel === 'province' ? current.users.find((user) => user.role === 'agent')?.id : undefined,
          status: 'pending' as const,
          syncStatus: 'synced' as const,
          startedAt: submittedAt,
          kilometers: 0,
          observations: 'Precargado desde manifiesto de demostración.',
          geoTarget: getTargetGeo(row.region),
          lastGeo: undefined,
          evidences: [],
          history: [
            buildTimelineEvent({
              kind: 'movement',
              title: 'Guía importada',
              description: 'La guía fue precargada para planificación operativa.',
              actorId: currentUser?.id ?? 'user-admin',
              at: submittedAt,
              statusSnapshot: 'pending',
              syncStatus: 'synced',
            }),
          ],
        })),
        ...current.deliveries,
      ],
      imports: [
        {
          id: crypto.randomUUID(),
          name: 'plantilla_demo_importacion.csv',
          createdAt: submittedAt,
          rows: templateRows.length,
          status: 'processed',
          notes: 'Carga rápida desde plantilla de demo.',
        },
        ...current.imports,
      ],
      lastSyncAt: submittedAt,
    }))
    setImportMessage('Plantilla demo importada. Se agregaron 2 nuevas guías al backlog.')
  }

  function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      try {
        const text = typeof reader.result === 'string' ? reader.result : ''
        const rows = parseImportText(text, file.name)
        const submittedAt = new Date().toISOString()

        setAppState((current) => ({
          ...current,
          deliveries: [
            ...rows.map((row) => ({
              id: crypto.randomUUID(),
              guideNumber: row.guideNumber || `GR-${Math.floor(Math.random() * 900000 + 100000)}`,
              clientName: row.clientName,
              destination: row.destination,
              region: row.region,
              channel: row.channel,
              assignedTo: current.users.find((user) => user.role === 'driver')?.id ?? 'user-driver',
              provinceAgentId: row.channel === 'province' ? current.users.find((user) => user.role === 'agent')?.id : undefined,
              status: 'pending' as const,
              syncStatus: 'synced' as const,
              startedAt: submittedAt,
              kilometers: 0,
              observations: `Importado desde ${file.name}.`,
              geoTarget: getTargetGeo(row.region),
              lastGeo: undefined,
              evidences: [],
              history: [
                buildTimelineEvent({
                  kind: 'movement',
                  title: 'Guía importada',
                  description: `Carga masiva desde ${file.name}.`,
                  actorId: currentUser?.id ?? 'user-admin',
                  at: submittedAt,
                  statusSnapshot: 'pending',
                  syncStatus: 'synced',
                }),
              ],
            })),
            ...current.deliveries,
          ],
          imports: [
            {
              id: crypto.randomUUID(),
              name: file.name,
              createdAt: submittedAt,
              rows: rows.length,
              status: 'processed',
              notes: 'Carga generada desde archivo local.',
            },
            ...current.imports,
          ],
          lastSyncAt: submittedAt,
        }))
        setImportMessage(`Archivo ${file.name} procesado con ${rows.length} filas.`)
      } catch (error) {
        setImportMessage(error instanceof Error ? error.message : 'No se pudo procesar el archivo.')
      }
    }
    reader.readAsText(file)
    event.target.value = ''
  }

  function exportExcel() {
    const blob = new Blob([buildExportMarkup(filteredDeliveries, appState.users)], {
      type: 'application/vnd.ms-excel',
    })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `bitacora-operativa-${new Date().toISOString().slice(0, 10)}.xls`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(link.href)
    setFlashMessage('Se generó el archivo Excel compatible con la bitácora actual.')
  }

  if (!currentUser) {
    return (
      <main className="login-shell">
        <section className="login-panel">
          <div className="brand-block">
            <p className="eyebrow">Codilabs Demo Suite</p>
            <h1>Gestión de bitácora y entregas para equipos médicos</h1>
            <p className="hero-copy">
              Demo integral dentro de React: móvil para campo, panel administrativo, operación offline, trazabilidad GPS,
              evidencias y reportes gerenciales en una sola experiencia.
            </p>
            <div className="coverage-badges">
              <span>20 RF cubiertos</span>
              <span>Offline + sync</span>
              <span>Flujo urbano y provincia</span>
            </div>
          </div>

          <form className="login-card" onSubmit={handleLoginSubmit}>
            <header>
              <span className="eyebrow">Acceso demo</span>
              <h2>Ingresar</h2>
            </header>

            <label>
              Correo
              <input
                type="email"
                value={loginForm.email}
                onChange={(event) => setLoginForm((current) => ({ ...current, email: event.target.value }))}
              />
            </label>

            <label>
              Contraseña
              <input
                type="password"
                value={loginForm.password}
                onChange={(event) => setLoginForm((current) => ({ ...current, password: event.target.value }))}
              />
            </label>

            <button type="submit" className="primary-button">
              Ingresar a la demo
            </button>

            <button
              type="button"
              className="ghost-button"
              onClick={() => setShowRecovery((current) => !current)}
            >
              Recuperación de contraseña
            </button>

            {showRecovery ? <p className="inline-note">{recoveryMessage}</p> : null}
            {loginError ? <p className="error-note">{loginError}</p> : null}
          </form>
        </section>

        <section className="role-grid">
          {appState.users.map((user) => (
            <article key={user.id} className="role-card">
              <div>
                <span className="eyebrow">{roleLabels[user.role]}</span>
                <h3>{user.name}</h3>
              </div>
              <p>{roleDescriptions[user.role]}</p>
              <dl>
                <div>
                  <dt>Correo</dt>
                  <dd>{user.email}</dd>
                </div>
                <div>
                  <dt>Password</dt>
                  <dd>{user.password}</dd>
                </div>
              </dl>
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setLoginForm({ email: user.email, password: user.password })
                  setLoginError('')
                }}
              >
                Usar este acceso
              </button>
            </article>
          ))}
        </section>
      </main>
    )
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Empresa de Transporte de Equipos Médicos</p>
          <h1>Bitácora operativa, entregas y trazabilidad end-to-end</h1>
        </div>
        <div className="topbar-actions">
          <button type="button" className="ghost-button" onClick={resetDemo}>
            Reiniciar demo
          </button>
          <button type="button" className="ghost-button" onClick={handleLogout}>
            Cerrar sesión
          </button>
        </div>
      </header>

      <section className="hero-banner">
        <div className="hero-panel">
          <div className="hero-summary">
            <p>
              Sustituye bitácoras físicas y Excel por un flujo digital con captura móvil, evidencia fotográfica,
              geolocalización, operación offline, sincronización automática y visibilidad web en tiempo real.
            </p>
            <div className="coverage-badges">
              <span>{roleLabels[currentUser.role]}</span>
              <span>{isOnline ? 'Conectado' : 'Sin conexión'}</span>
              <span>Última sincronización: {formatDateTime(appState.lastSyncAt)}</span>
            </div>
          </div>
          <div className="hero-controls">
            <div className="toggle-card">
              <span className="eyebrow">Conectividad</span>
              <button
                type="button"
                className={`toggle-button ${isOnline ? 'is-online' : 'is-offline'}`}
                onClick={() => setIsOnline((current) => !current)}
              >
                {isOnline ? 'Online / sincronizando' : 'Offline / guardado local'}
              </button>
              <p>La cola offline se sincroniza automáticamente cuando el modo online vuelve a estar activo.</p>
            </div>
            <div className="toggle-card">
              <span className="eyebrow">Cambio de rol</span>
              <div className="role-switches">
                {appState.users.map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    className={user.id === currentUser.id ? 'role-chip active' : 'role-chip'}
                    onClick={() => setSessionUserId(user.id)}
                  >
                    {roleLabels[user.role]}
                  </button>
                ))}
              </div>
              <p>Se mantiene el mismo dataset para recorrer el demo desde cada perspectiva operacional.</p>
            </div>
          </div>
        </div>

        <div className="hero-script">
          {demoScript.map((flow) => (
            <article key={flow.flow} className="flow-card">
              <h3>{flow.flow}</h3>
              <ol>
                {flow.steps.map((step, index) => (
                  <li key={`${flow.flow}-${step}`}>
                    <span>{index + 1}</span>
                    <p>{step}</p>
                  </li>
                ))}
              </ol>
              <div className="flow-actions">
                {flow.flow === 'Flujo urbano directo' ? (
                  <button type="button" className="secondary-button" onClick={() => handleActionPreset('delivery', 'GR-984514')}>
                    Preparar entrega urbana
                  </button>
                ) : null}
                {flow.flow === 'Flujo offline y sincronización' ? (
                  <button type="button" className="secondary-button" onClick={() => handleActionPreset('incident', 'GR-984518')}>
                    Preparar incidencia offline
                  </button>
                ) : null}
                {flow.flow === 'Flujo provincias tercerizado' ? (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => handleActionPreset('agencyDispatch', 'GR-984521')}
                  >
                    Preparar flujo provincia
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      </section>

      {flashMessage ? (
        <aside className="flash-banner">
          <strong>Estado demo</strong>
          <p>{flashMessage}</p>
        </aside>
      ) : null}

      <section className="metrics-grid">
        <MetricCard
          label="Entregas del día"
          value={String(appState.deliveries.length)}
          caption="Base operativa activa entre reparto urbano y despachos a provincia."
        />
        <MetricCard
          label="Completadas"
          value={String(deliveredCount)}
          tone="success"
          caption="Incluye cierres urbanos y entregas finales realizadas por agente."
        />
        <MetricCard
          label="Incidencias"
          value={String(incidentCount)}
          tone="danger"
          caption="Registros con motivo, evidencia y auditoría de sincronización."
        />
        <MetricCard
          label="Pendientes sync"
          value={String(pendingSyncDeliveries.length)}
          tone="warning"
          caption="Eventos guardados localmente mientras la app está sin conexión."
        />
        <MetricCard
          label="Flujo urbano"
          value={String(directFlowCount)}
          caption="Entregas directas administradas por repartidor desde celular."
        />
        <MetricCard
          label="Flujo provincia"
          value={String(provinceFlowCount)}
          caption="Despacho, recojo y entrega final con agente tercerizado."
        />
      </section>

      <section className="workspace-grid">
        <article className="workspace-panel">
          <header className="section-head">
            <div>
              <span className="eyebrow">Aplicación web</span>
              <h2>Panel administrativo y gerencial</h2>
            </div>
            <nav className="tabs">
              {availableTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={activeWebTab === tab.id ? 'tab active' : 'tab'}
                  onClick={() => setActiveWebTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </header>

          {activeWebTab === 'dashboard' ? (
            <section className="stack">
              <div className="dashboard-grid">
                <article className="insight-card">
                  <header>
                    <span className="eyebrow">RF-10 Dashboard gerencial</span>
                    <h3>Desempeño por responsable</h3>
                  </header>
                  <div className="bar-stack">
                    {appState.users
                      .filter((user) => user.role === 'driver' || user.role === 'agent')
                      .map((user) => {
                        const total = appState.deliveries.filter(
                          (delivery) => delivery.assignedTo === user.id || delivery.provinceAgentId === user.id,
                        ).length
                        const delivered = appState.deliveries.filter(
                          (delivery) =>
                            (delivery.assignedTo === user.id || delivery.provinceAgentId === user.id) &&
                            delivery.status === 'delivered',
                        ).length
                        const percentage = total === 0 ? 0 : Math.round((delivered / total) * 100)

                        return (
                          <div key={user.id} className="bar-row">
                            <div className="bar-labels">
                              <strong>{user.name}</strong>
                              <span>
                                {delivered}/{total} completadas
                              </span>
                            </div>
                            <div className="progress-track">
                              <span style={{ width: `${percentage}%` }} />
                            </div>
                          </div>
                        )
                      })}
                  </div>
                </article>

                <article className="insight-card">
                  <header>
                    <span className="eyebrow">RF-06 Estados operativos</span>
                    <h3>Catálogo visible para validación</h3>
                  </header>
                  <div className="pill-row">
                    {(Object.keys(statusLabels) as DeliveryStatus[]).map((status) => (
                      <span key={status} className={statusClass(status)}>
                        {statusLabels[status]}
                      </span>
                    ))}
                  </div>
                  <p className="muted">
                    La demo permite recorrer estados pendientes, entregados, incidencias, tránsito interprovincial y control
                    por agente.
                  </p>
                </article>

                <article className="insight-card">
                  <header>
                    <span className="eyebrow">RNF-06 Trazabilidad</span>
                    <h3>Última sincronización</h3>
                  </header>
                  <p className="large-value">{formatDateTime(appState.lastSyncAt)}</p>
                  <p className="muted">
                    Cada evento crea una línea inmutable en la historia de la guía. Las guías cerradas quedan bloqueadas para
                    edición operativa.
                  </p>
                </article>
              </div>

              <article className="insight-card">
                <header>
                  <span className="eyebrow">Cobertura funcional</span>
                  <h3>Requerimientos incluidos en la demo</h3>
                </header>
                <div className="coverage-grid">
                  {requirementCoverage.map((item) => (
                    <span key={item} className="coverage-item">
                      {item}
                    </span>
                  ))}
                </div>
              </article>
            </section>
          ) : null}

          {activeWebTab === 'operations' ? (
            <section className="stack">
              <article className="filter-panel">
                <header>
                  <span className="eyebrow">RF-08 Consulta de entregas</span>
                  <h3>Filtros operativos</h3>
                </header>
                <div className="filters">
                  <input
                    type="search"
                    placeholder="Guía, cliente o destino"
                    value={filters.query}
                    onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))}
                  />
                  <select
                    value={filters.status}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        status: event.target.value as FilterState['status'],
                      }))
                    }
                  >
                    <option value="all">Todos los estados</option>
                    {(Object.keys(statusLabels) as DeliveryStatus[]).map((status) => (
                      <option key={status} value={status}>
                        {statusLabels[status]}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filters.assignedTo}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        assignedTo: event.target.value,
                      }))
                    }
                  >
                    <option value="all">Todos los repartidores</option>
                    {appState.users
                      .filter((user) => user.role === 'driver')
                      .map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.name}
                        </option>
                      ))}
                  </select>
                  <select
                    value={filters.region}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        region: event.target.value,
                      }))
                    }
                  >
                    <option value="all">Todas las regiones</option>
                    {Array.from(new Set(appState.deliveries.map((delivery) => delivery.region))).map((region) => (
                      <option key={region} value={region}>
                        {region}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filters.channel}
                    onChange={(event) =>
                      setFilters((current) => ({
                        ...current,
                        channel: event.target.value as FilterState['channel'],
                      }))
                    }
                  >
                    <option value="all">Todos los canales</option>
                    <option value="urban">Urbano</option>
                    <option value="province">Provincia</option>
                  </select>
                </div>
              </article>

              <div className="operations-grid">
                <article className="table-card">
                  <header>
                    <span className="eyebrow">RF-09 Detalle de entrega</span>
                    <h3>Tablero operativo</h3>
                  </header>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Guía</th>
                          <th>Cliente</th>
                          <th>Destino</th>
                          <th>Estado</th>
                          <th>Sync</th>
                          <th>Responsable</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredDeliveries.map((delivery) => (
                          <tr
                            key={delivery.id}
                            className={delivery.id === selectedDelivery.id ? 'is-selected' : ''}
                            onClick={() => setSelectedDeliveryId(delivery.id)}
                          >
                            <td>{delivery.guideNumber}</td>
                            <td>{delivery.clientName}</td>
                            <td>{delivery.destination}</td>
                            <td>
                              <span className={statusClass(delivery.status)}>{statusLabels[delivery.status]}</span>
                            </td>
                            <td>
                              <span className={syncClass(delivery.syncStatus)}>{syncLabels[delivery.syncStatus]}</span>
                            </td>
                            <td>{userMap.get(delivery.assignedTo)?.name ?? 'Sin asignar'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>

                <aside className="detail-card">
                  <header>
                    <span className="eyebrow">Guía seleccionada</span>
                    <h3>{selectedDelivery.guideNumber}</h3>
                  </header>
                  <div className="detail-grid">
                    <div>
                      <span>Cliente</span>
                      <strong>{selectedDelivery.clientName}</strong>
                    </div>
                    <div>
                      <span>Destino</span>
                      <strong>{selectedDelivery.destination}</strong>
                    </div>
                    <div>
                      <span>Responsable</span>
                      <strong>{userMap.get(selectedDelivery.assignedTo)?.name ?? 'Sin asignar'}</strong>
                    </div>
                    <div>
                      <span>Canal</span>
                      <strong>{selectedDelivery.channel === 'urban' ? 'Directo urbano' : 'Provincia'}</strong>
                    </div>
                    <div>
                      <span>Tracking</span>
                      <strong>{selectedDelivery.trackingCode ?? 'No aplica'}</strong>
                    </div>
                    <div>
                      <span>Kilómetros</span>
                      <strong>{selectedDelivery.kilometers} km</strong>
                    </div>
                  </div>

                  <div className="gps-card">
                    <div>
                      <span className="eyebrow">RF-15 Geolocalización</span>
                      <h4>Validación contra radio de 15 m</h4>
                    </div>
                    <strong className={gpsDistance <= 15 ? 'gps-ok' : 'gps-warning'}>
                      {gpsDistance} m {gpsDistance <= 15 ? 'dentro de tolerancia' : 'fuera de tolerancia'}
                    </strong>
                    <p>
                      {selectedDelivery.lastGeo
                        ? `Último punto ${selectedDelivery.lastGeo.lat}, ${selectedDelivery.lastGeo.lng} a las ${formatHour(
                            selectedDelivery.lastGeo.timestamp,
                          )}.`
                        : 'La guía aún no registra confirmación GPS.'}
                    </p>
                  </div>

                  <div className="stack mini-gap">
                    <h4>Observaciones</h4>
                    <p className="muted">{selectedDelivery.observations}</p>
                  </div>

                  <div className="stack mini-gap">
                    <h4>Evidencias</h4>
                    <div className="evidence-grid">
                      {selectedDelivery.evidences.length > 0 ? (
                        selectedDelivery.evidences.slice(-4).map((evidence) => (
                          <EvidenceCard key={evidence.id} evidence={evidence} />
                        ))
                      ) : (
                        <p className="muted">La guía no tiene evidencias registradas aún.</p>
                      )}
                    </div>
                  </div>

                  <div className="stack mini-gap">
                    <h4>Timeline inmutable</h4>
                    <div className="timeline-list">
                      {selectedDelivery.history
                        .slice()
                        .reverse()
                        .map((event) => (
                          <TimelineRow
                            key={event.id}
                            event={event}
                            actorName={userMap.get(event.actorId)?.name ?? 'Operador'}
                          />
                        ))}
                    </div>
                  </div>
                </aside>
              </div>
            </section>
          ) : null}

          {activeWebTab === 'journals' ? (
            <section className="stack">
              <article className="insight-card">
                <header>
                  <span className="eyebrow">RF-03 y RF-14</span>
                  <h3>Bitácora diaria del repartidor</h3>
                </header>
                <div className="detail-grid">
                  <div>
                    <span>Fecha</span>
                    <strong>{journal?.date ?? '2026-03-17'}</strong>
                  </div>
                  <div>
                    <span>Repartidor</span>
                    <strong>{userMap.get(journal?.driverId ?? 'user-driver')?.name ?? 'N/D'}</strong>
                  </div>
                  <div>
                    <span>Estado de jornada</span>
                    <strong>{journal?.status === 'open' ? 'En curso' : 'Cerrada'}</strong>
                  </div>
                  <div>
                    <span>Inicio</span>
                    <strong>{formatDateTime(journal?.startedAt)}</strong>
                  </div>
                </div>
                <p className="muted">{journal?.observations}</p>
              </article>

              <article className="table-card">
                <header>
                  <span className="eyebrow">Resumen diario</span>
                  <h3>Movimientos registrados</h3>
                </header>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Guía</th>
                        <th>Inicio</th>
                        <th>Fin</th>
                        <th>Km</th>
                        <th>Estado</th>
                        <th>Observaciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {appState.deliveries
                        .filter((delivery) => delivery.assignedTo === 'user-driver')
                        .map((delivery) => (
                          <tr key={delivery.id}>
                            <td>{delivery.guideNumber}</td>
                            <td>{formatHour(delivery.startedAt)}</td>
                            <td>{formatHour(delivery.endedAt)}</td>
                            <td>{delivery.kilometers}</td>
                            <td>{statusLabels[delivery.status]}</td>
                            <td>{delivery.observations}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </article>
            </section>
          ) : null}

          {activeWebTab === 'users' ? (
            <section className="stack">
              <article className="insight-card">
                <header>
                  <span className="eyebrow">RF-02 Gestión de usuarios</span>
                  <h3>Roles y permisos mínimos</h3>
                </header>
                <div className="user-grid">
                  {appState.users.map((user) => (
                    <article key={user.id} className="user-card">
                      <header>
                        <span className="eyebrow">{roleLabels[user.role]}</span>
                        <h4>{user.name}</h4>
                      </header>
                      <p>{roleDescriptions[user.role]}</p>
                      <dl>
                        <div>
                          <dt>Correo</dt>
                          <dd>{user.email}</dd>
                        </div>
                        <div>
                          <dt>Zona</dt>
                          <dd>{user.zone}</dd>
                        </div>
                        <div>
                          <dt>Teléfono</dt>
                          <dd>{user.phone}</dd>
                        </div>
                        <div>
                          <dt>Estado</dt>
                          <dd>{user.status}</dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
              </article>
            </section>
          ) : null}

          {activeWebTab === 'reports' ? (
            <section className="stack">
              <div className="dashboard-grid">
                <article className="insight-card">
                  <header>
                    <span className="eyebrow">RF-11 Reportes operativos</span>
                    <h3>Entregas del día</h3>
                  </header>
                  <p className="large-value">{appState.deliveries.length}</p>
                  <p className="muted">Incluye entregas urbanas, provincias, incidencias y pendientes de jornada.</p>
                </article>
                <article className="insight-card">
                  <header>
                    <span className="eyebrow">Por repartidor</span>
                    <h3>Productividad</h3>
                  </header>
                  <p className="large-value">
                    {appState.deliveries.filter((delivery) => delivery.assignedTo === 'user-driver').length} movimientos
                  </p>
                  <p className="muted">Se consolidan kilómetros, cierres y excepciones por responsable.</p>
                </article>
                <article className="insight-card">
                  <header>
                    <span className="eyebrow">Historial de entregas</span>
                    <h3>Auditoría</h3>
                  </header>
                  <p className="large-value">
                    {appState.deliveries.reduce((accumulator, delivery) => accumulator + delivery.history.length, 0)} eventos
                  </p>
                  <p className="muted">Cada hito conserva fecha, actor, GPS y estado de sincronización.</p>
                </article>
              </div>

              <article className="insight-card">
                <header>
                  <span className="eyebrow">RNF y validaciones</span>
                  <h3>Decisiones de negocio por cerrar</h3>
                </header>
                <div className="decision-list">
                  {openDecisions.map((decision) => (
                    <article key={decision} className="decision-card">
                      <strong>Pendiente de validación</strong>
                      <p>{decision}</p>
                    </article>
                  ))}
                </div>
              </article>
            </section>
          ) : null}

          {activeWebTab === 'imports' ? (
            <section className="stack">
              <div className="dashboard-grid">
                <article className="insight-card">
                  <header>
                    <span className="eyebrow">RF-12 Exportación</span>
                    <h3>Excel compatible</h3>
                  </header>
                  <p className="muted">
                    Genera una planilla con formato cercano a la bitácora manual actual para entregas del día, operador,
                    kilómetros y observaciones.
                  </p>
                  <button type="button" className="primary-button" onClick={exportExcel}>
                    Exportar bitácora a Excel
                  </button>
                </article>

                <article className="insight-card">
                  <header>
                    <span className="eyebrow">RF-13 Importación</span>
                    <h3>Precarga de guías</h3>
                  </header>
                  <p className="muted">
                    La demo acepta CSV con columnas `guia`, `cliente`, `destino`, `region`, `canal` y también ofrece una
                    carga rápida de ejemplo.
                  </p>
                  <div className="button-row">
                    <button type="button" className="secondary-button" onClick={handleImportSeed}>
                      Cargar plantilla demo
                    </button>
                    <label className="file-button">
                      Importar archivo
                      <input type="file" accept=".csv,.txt" onChange={handleImportFile} />
                    </label>
                  </div>
                  {importMessage ? <p className="inline-note">{importMessage}</p> : null}
                </article>
              </div>

              <article className="table-card">
                <header>
                  <span className="eyebrow">Historial de cargas</span>
                  <h3>Lotes importados</h3>
                </header>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Archivo</th>
                        <th>Fecha</th>
                        <th>Filas</th>
                        <th>Estado</th>
                        <th>Notas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {appState.imports.map((batch: ImportBatch) => (
                        <tr key={batch.id}>
                          <td>{batch.name}</td>
                          <td>{formatDateTime(batch.createdAt)}</td>
                          <td>{batch.rows}</td>
                          <td>{batch.status}</td>
                          <td>{batch.notes}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            </section>
          ) : null}
        </article>

        <article className="workspace-panel phone-panel">
          <header className="section-head">
            <div>
              <span className="eyebrow">Aplicación móvil</span>
              <h2>Repartidor y agente de provincia</h2>
            </div>
            <nav className="tabs compact-tabs">
              {mobileTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={activeMobileTab === tab.id ? 'tab active' : 'tab'}
                  onClick={() => setActiveMobileTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </header>

          <div className="phone-frame">
            <div className="phone-topbar">
              <div>
                <strong>{currentUser.name}</strong>
                <span>{roleLabels[currentUser.role]}</span>
              </div>
              <span className={isOnline ? 'network-pill online' : 'network-pill offline'}>
                {isOnline ? '4G / sincronizado' : 'Modo offline'}
              </span>
            </div>

            {activeMobileTab === 'journey' ? (
              <section className="phone-screen">
                <article className="phone-card">
                  <span className="eyebrow">RF-03 Bitácora diaria</span>
                  <h3>Jornada del repartidor</h3>
                  <div className="detail-grid">
                    <div>
                      <span>Inicio</span>
                      <strong>{formatDateTime(journal?.startedAt)}</strong>
                    </div>
                    <div>
                      <span>Estado</span>
                      <strong>{journal?.status === 'open' ? 'Activa' : 'Cerrada'}</strong>
                    </div>
                    <div>
                      <span>Guías activas</span>
                      <strong>{appState.deliveries.filter((delivery) => delivery.assignedTo === 'user-driver').length}</strong>
                    </div>
                    <div>
                      <span>Km acumulados</span>
                      <strong>
                        {appState.deliveries
                          .filter((delivery) => delivery.assignedTo === 'user-driver')
                          .reduce((accumulator, delivery) => accumulator + delivery.kilometers, 0)}{' '}
                        km
                      </strong>
                    </div>
                  </div>
                  <p className="muted">{journal?.observations}</p>
                </article>

                <article className="phone-card">
                  <span className="eyebrow">Ruta actual</span>
                  <h3>{selectedDelivery.guideNumber}</h3>
                  <p>{selectedDelivery.destination}</p>
                  <div className="pill-row">
                    <span className={statusClass(selectedDelivery.status)}>{statusLabels[selectedDelivery.status]}</span>
                    <span className={syncClass(selectedDelivery.syncStatus)}>{syncLabels[selectedDelivery.syncStatus]}</span>
                  </div>
                </article>
              </section>
            ) : null}

            {activeMobileTab === 'register' ? (
              <section className="phone-screen">
                <article className="phone-card">
                  <span className="eyebrow">RF-04 / RF-05 / RF-07 / RF-16 / RF-17</span>
                  <h3>Registro operativo</h3>
                  <div className="action-grid">
                    {(Object.keys(actionLabels) as MobileAction[]).map((action) => {
                      const restricted =
                        (currentUser.role === 'agent' && !['agentPickup', 'finalDelivery'].includes(action)) ||
                        (currentUser.role === 'driver' && ['agentPickup', 'finalDelivery'].includes(action))
                      return (
                        <button
                          key={action}
                          type="button"
                          className={selectedAction === action ? 'action-pill active' : 'action-pill'}
                          disabled={restricted}
                          onClick={() => setSelectedAction(action)}
                        >
                          {actionLabels[action]}
                        </button>
                      )
                    })}
                  </div>

                  <form className="mobile-form" onSubmit={handleMobileSubmit}>
                    <label>
                      N.° de guía
                      <input
                        value={mobileForm.guideNumber}
                        onChange={(event) =>
                          setMobileForm((current) => ({ ...current, guideNumber: event.target.value }))
                        }
                        placeholder="GR-984540"
                      />
                    </label>
                    <label>
                      Cliente
                      <input
                        value={mobileForm.clientName}
                        onChange={(event) =>
                          setMobileForm((current) => ({ ...current, clientName: event.target.value }))
                        }
                        placeholder="Clínica / Hospital"
                      />
                    </label>
                    <label>
                      Destino
                      <input
                        value={mobileForm.destination}
                        onChange={(event) =>
                          setMobileForm((current) => ({ ...current, destination: event.target.value }))
                        }
                        placeholder="Dirección completa"
                      />
                    </label>
                    <div className="two-columns">
                      <label>
                        Kilómetros
                        <input
                          type="number"
                          min="0"
                          value={mobileForm.kilometers}
                          onChange={(event) =>
                            setMobileForm((current) => ({ ...current, kilometers: event.target.value }))
                          }
                        />
                      </label>
                      <label>
                        Motivo
                        <input
                          value={mobileForm.motive}
                          onChange={(event) =>
                            setMobileForm((current) => ({ ...current, motive: event.target.value }))
                          }
                          placeholder="Solo para incidencias"
                        />
                      </label>
                    </div>
                    <div className="two-columns">
                      <label>
                        Agencia
                        <input
                          value={mobileForm.agencyName}
                          onChange={(event) =>
                            setMobileForm((current) => ({ ...current, agencyName: event.target.value }))
                          }
                          placeholder="Solo despacho provincia"
                        />
                      </label>
                      <label>
                        Tracking / clave
                        <input
                          value={mobileForm.trackingCode}
                          onChange={(event) =>
                            setMobileForm((current) => ({ ...current, trackingCode: event.target.value }))
                          }
                          placeholder="AQP-TRK-4471"
                        />
                      </label>
                    </div>
                    <label>
                      Observaciones
                      <textarea
                        rows={3}
                        value={mobileForm.observations}
                        onChange={(event) =>
                          setMobileForm((current) => ({ ...current, observations: event.target.value }))
                        }
                        placeholder="Notas de ruta, recepción o incidencia"
                      />
                    </label>

                    <div className="stack mini-gap">
                      <span className="field-label">Evidencias fotográficas</span>
                      <div className="evidence-picker">
                        {(Object.keys(evidenceLabels) as EvidenceType[]).map((type) => (
                          <button
                            key={type}
                            type="button"
                            className={mobileForm.evidenceTypes.includes(type) ? 'evidence-pill active' : 'evidence-pill'}
                            onClick={() => handleEvidenceToggle(type)}
                          >
                            {evidenceLabels[type]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mobile-submit">
                      <div className="gps-preview">
                        <span className="eyebrow">GPS automático</span>
                        <p>Se captura timestamp, latitud, longitud y validación de radio en segundo plano.</p>
                      </div>
                      <button type="submit" className="primary-button">
                        Guardar {actionLabels[selectedAction]}
                      </button>
                    </div>
                  </form>
                </article>
              </section>
            ) : null}

            {activeMobileTab === 'pending' ? (
              <section className="phone-screen">
                <article className="phone-card">
                  <span className="eyebrow">RF-18 / RF-19 / RF-20</span>
                  <h3>Cola de sincronización</h3>
                  <div className="queue-list">
                    {pendingSyncDeliveries.length === 0 && syncErrors.length === 0 ? (
                      <p className="muted">No hay pendientes. Todo lo registrado ya está visible en el panel web.</p>
                    ) : null}

                    {[...pendingSyncDeliveries, ...syncErrors].map((delivery) => (
                      <article key={delivery.id} className="queue-card">
                        <div>
                          <strong>{delivery.guideNumber}</strong>
                          <p>{delivery.destination}</p>
                        </div>
                        <div className="queue-actions">
                          <span className={syncClass(delivery.syncStatus)}>{syncLabels[delivery.syncStatus]}</span>
                          {delivery.syncStatus === 'error' ? (
                            <button type="button" className="ghost-button" onClick={() => retrySync(delivery.id)}>
                              Reintentar
                            </button>
                          ) : null}
                        </div>
                      </article>
                    ))}
                  </div>
                </article>
              </section>
            ) : null}

            {activeMobileTab === 'province' ? (
              <section className="phone-screen">
                <article className="phone-card">
                  <span className="eyebrow">RF-16 / RF-17</span>
                  <h3>Flujo tercerizado a provincias</h3>
                  <div className="queue-list">
                    {appState.deliveries
                      .filter((delivery) => delivery.channel === 'province')
                      .map((delivery) => (
                        <article key={delivery.id} className="province-card">
                          <div>
                            <strong>{delivery.guideNumber}</strong>
                            <p>{delivery.clientName}</p>
                            <p>{delivery.agencyName ?? 'Sin agencia'} · {delivery.trackingCode ?? 'Sin tracking'}</p>
                          </div>
                          <div className="pill-row">
                            <span className={statusClass(delivery.status)}>{statusLabels[delivery.status]}</span>
                            <button
                              type="button"
                              className="ghost-button"
                              onClick={() =>
                                handleActionPreset(
                                  delivery.status === 'inTransit' ? 'agentPickup' : 'finalDelivery',
                                  delivery.guideNumber,
                                )
                              }
                            >
                              {delivery.status === 'inTransit' ? 'Registrar recojo' : 'Cerrar entrega'}
                            </button>
                          </div>
                        </article>
                      ))}
                  </div>
                </article>
              </section>
            ) : null}
          </div>
        </article>
      </section>
    </main>
  )
}

export default App
