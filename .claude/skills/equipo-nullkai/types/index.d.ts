export type Member = 'cerebro' | 'lector' | 'coder' | 'terminal' | 'web'

/** Una acción del equipo: una llamada a herramienta. */
export type Entry = {
  id: string
  /** Número de la acción en la sesión, desde 1. */
  n: number
  member: Member
  /** Texto corto del globo. */
  label: string
  /** Texto largo del registro. */
  detail: string
  /** Id del ayudante (subagente) que la hizo; ausente en el hilo principal. */
  agent?: string
  startedAt: number
  ms?: number
  status: 'running' | 'ok' | 'error' | 'denied'
}

/** Un ayudante: un subagente lanzado durante la sesión. */
export type Helper = { id: string; label: string; busy: boolean }

export type Office = {
  phase: 'idle' | 'thinking' | 'working'
  /** Lo que muestra la pizarra: la tarea en curso. */
  board: string
  turn: number
  total: number
  counts: Record<Member, number>
  log: Entry[]
  helpers: Helper[]
}

declare module 'claude-code' {
  interface PluginState {
    'equipo-nullkai': {
      office: Shaped<Office>
      /** Id de la última llamada del hilo principal: su fila lleva la tarjeta del equipo. */
      latest: Shaped<string>
      /** La franja con el enlace a la oficina 3D se ocultó en este chat. */
      linkHidden: boolean
    }
  }
}
