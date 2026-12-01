import {
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
  type HubConnection,
} from '@microsoft/signalr'
import { useAuthStore } from '@/features/auth/store'

/**
 * Jedna SignalR konekcija za celu aplikaciju (/hubs/appointments, kroz Vite proxy).
 * Real-time je dodatak: ako konekcija ne uspe, aplikacija radi i dalje (podaci se
 * osvežavaju pri fokusu prozora i posle svake akcije).
 */

let connection: HubConnection | null = null
let starting: Promise<void> | null = null

/** Datumi koje pratimo → broj komponenti koje ih prate. */
const watchedDays = new Map<string, number>()

function getConnection(): HubConnection {
  if (connection) return connection

  const created = new HubConnectionBuilder()
    .withUrl('/hubs/appointments', {
      // Gosti se povezuju bez tokena; frizer i admin sa tokenom dobijaju i obaveštenja.
      accessTokenFactory: () => useAuthStore.getState().accessToken ?? '',
    })
    .withAutomaticReconnect()
    .configureLogging(LogLevel.Error)
    .build()

  // Posle ponovnog povezivanja server više ne zna koje dane pratimo.
  created.onreconnected(() => {
    for (const date of watchedDays.keys()) void created.invoke('JoinDay', date).catch(() => {})
  })

  connection = created
  return created
}

function ensureStarted(): Promise<void> {
  const hub = getConnection()
  if (hub.state === HubConnectionState.Connected) return Promise.resolve()

  starting ??= (async () => {
    try {
      if (hub.state === HubConnectionState.Disconnected) await hub.start()
      for (const date of watchedDays.keys()) await hub.invoke('JoinDay', date)
    } catch {
      // server nije dostupan — nastavljamo bez real-time osvežavanja
    } finally {
      starting = null
    }
  })()
  return starting
}

/** Sluša događaj sa servera. Vraća funkciju za odjavu. */
export function onHubEvent<T>(event: string, handler: (payload: T) => void): () => void {
  const hub = getConnection()
  hub.on(event, handler)
  void ensureStarted()
  return () => hub.off(event, handler)
}

/** Prati promene slotova za lokalni datum salona. Vraća funkciju za odjavu. */
export function watchDay(date: string): () => void {
  const hub = getConnection()
  const count = watchedDays.get(date) ?? 0
  watchedDays.set(date, count + 1)

  if (count === 0) {
    if (hub.state === HubConnectionState.Connected) void hub.invoke('JoinDay', date).catch(() => {})
    else void ensureStarted()
  }

  return () => {
    const left = (watchedDays.get(date) ?? 1) - 1
    if (left > 0) {
      watchedDays.set(date, left)
      return
    }
    watchedDays.delete(date)
    if (hub.state === HubConnectionState.Connected)
      void hub.invoke('LeaveDay', date).catch(() => {})
  }
}

/** Posle prijave/odjave: nova konekcija sa novim tokenom, da server ponovo odredi grupe po ulozi. */
export async function reconnectHub(): Promise<void> {
  if (!connection) return
  try {
    await starting
    await connection.stop()
  } catch {
    // ignorišemo — odmah pokušavamo ponovo
  }
  await ensureStarted()
}
