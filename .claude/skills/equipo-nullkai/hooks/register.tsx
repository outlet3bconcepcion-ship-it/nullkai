import { atom, read, update } from 'claude-code'
import type { EngineInterface, RenderElement, Register, ResolveInput } from 'claude-code'

import type { Entry, Helper, Member, Office } from '../types'
import { NAMES, clip, scene } from './scene'

const PANE = 'equipo'
const TITLE = 'Equipo en vivo'
const LOG_MAX = 40
const HELPERS_MAX = 6

/** La oficina 3D NULLKAI: se ofrece en cada chat nuevo para verificar el proyecto. */
const OFICINA = 'https://claude.ai/artifact/DfwQtxL58tAzDaJLNUXBYT'

const EMPTY: Office = {
  phase: 'idle',
  board: '¡Equipo listo! Escríbeme',
  turn: 0,
  total: 0,
  counts: { cerebro: 0, lector: 0, coder: 0, terminal: 0, web: 0 },
  log: [],
  helpers: [],
}

// Cambia la etiqueta si cambian los campos de Office: descarta lo que guardó
// una versión anterior, que sobrevive a una recarga.
const office = atom({ plugin: 'equipo-nullkai', key: 'office' } as const, EMPTY, {
  shape: 'office-1',
})

const latest = atom({ plugin: 'equipo-nullkai', key: 'latest' } as const, '', {
  shape: 'latest-1',
})

// Por sesión: cada chat nuevo empieza con la franja del enlace visible.
const linkHidden = atom({ plugin: 'equipo-nullkai', key: 'linkHidden' } as const, false)

// ------------------------------------------------------------ qué hace cada uno

type What = { member: Member; label: string; detail: string }

const short = (path: string): string =>
  path.replace(/^\/home\/user\//, '').replace(/^\/root\//, '~/')

const base = (path: string): string => path.split('/').filter(Boolean).pop() ?? path

const firstLine = (s: string): string => s.split('\n')[0] ?? s

const host = (url: string): string => {
  const m = /^[a-z]+:\/\/([^/?#]+)/i.exec(url)

  return m?.[1] ?? url
}

/** Traduce una llamada a herramienta en «quién» y «qué hace». */
export const describe = (tool: string, args: Readonly<Record<string, unknown>>): What => {
  const s = (key: string): string => {
    const v = args[key]

    return typeof v === 'string' ? v : ''
  }
  const file = s('file_path') || s('notebook_path') || s('path')

  switch (tool) {
    case 'Read':
      return { member: 'lector', label: `Leyendo ${base(file)}`, detail: `Lee ${short(file)}` }
    case 'Grep':
      return {
        member: 'lector',
        label: `Busca «${s('pattern')}»`,
        detail: `Busca «${s('pattern')}»${s('path') ? ` en ${short(s('path'))}` : ''}`,
      }
    case 'Glob':
      return { member: 'lector', label: `Archivos ${s('pattern')}`, detail: `Lista archivos ${s('pattern')}` }
    case 'LS':
    case 'NotebookRead':
      return { member: 'lector', label: `Mirando ${base(file)}`, detail: `Revisa ${short(file)}` }
    case 'Edit':
    case 'MultiEdit':
      return { member: 'coder', label: `Editando ${base(file)}`, detail: `Edita ${short(file)}` }
    case 'Write':
      return { member: 'coder', label: `Escribiendo ${base(file)}`, detail: `Escribe ${short(file)}` }
    case 'NotebookEdit':
      return { member: 'coder', label: `Editando ${base(file)}`, detail: `Edita el cuaderno ${short(file)}` }
    case 'Bash':
    case 'PowerShell': {
      const command = firstLine(s('command').trim())
      const why = s('description')

      return {
        member: 'terminal',
        label: `$ ${command}`,
        detail: why ? `${why} — $ ${command}` : `$ ${command}`,
      }
    }
    case 'BashOutput':
    case 'Monitor':
      return { member: 'terminal', label: 'Mirando la salida', detail: 'Revisa la salida de un proceso' }
    case 'KillShell':
    case 'TaskStop':
      return { member: 'terminal', label: 'Parando un proceso', detail: 'Detiene un proceso' }
    case 'WebSearch':
      return { member: 'web', label: `Buscando «${s('query')}»`, detail: `Busca en la web «${s('query')}»` }
    case 'WebFetch':
      return { member: 'web', label: `Abriendo ${host(s('url'))}`, detail: `Lee ${s('url')}` }
    case 'Agent':
    case 'Task':
      return {
        member: 'cerebro',
        label: `Delegando: ${s('description') || 'tarea'}`,
        detail: `Envía un ayudante: ${s('description') || s('prompt')}`,
      }
    case 'Skill':
      return { member: 'cerebro', label: `Habilidad ${s('skill')}`, detail: `Usa la habilidad ${s('skill')}` }
    case 'TodoWrite':
    case 'TaskCreate':
    case 'TaskUpdate':
    case 'TaskList':
    case 'TaskGet':
      return { member: 'cerebro', label: 'Organizando tareas', detail: 'Ordena la lista de tareas' }
    case 'AskUserQuestion':
      return { member: 'cerebro', label: 'Te hago una pregunta', detail: 'Espera tu respuesta' }
    case 'ToolSearch':
      return { member: 'cerebro', label: 'Buscando herramientas', detail: `Busca herramientas: ${s('query')}` }
    case 'EnterPlanMode':
    case 'ExitPlanMode':
      return { member: 'cerebro', label: 'Planificando', detail: 'Prepara el plan' }
    case 'MarkChapter':
      return { member: 'cerebro', label: `Capítulo: ${s('title')}`, detail: `Nuevo capítulo: ${s('title')}` }
    case 'SendUserFile':
      return { member: 'cerebro', label: 'Te envío un archivo', detail: 'Te envía un archivo' }
    default:
      break
  }

  if (tool.startsWith('mcp__')) {
    const [, server = '', ...rest] = tool.split('__')
    const action = rest.join(' ').replace(/_/g, ' ')
    const member: Member = server === 'memory' ? 'lector' : 'web'

    return { member, label: `${server}: ${action}`, detail: `Usa ${server} → ${action}` }
  }

  return { member: 'cerebro', label: `Usando ${tool}`, detail: `Usa la herramienta ${tool}` }
}

// ------------------------------------------------------------ estado

const upsertHelper = (helpers: readonly Helper[], id: string, text: string): Helper[] => {
  const label = clip(firstLine(text.trim()), 60) || 'Ayudante'
  const known = helpers.find(h => h.id === id)
  const rest = helpers.filter(h => h.id !== id)
  const helper: Helper = { id, label: known && !text.trim() ? known.label : label, busy: true }

  return [...rest, helper].slice(-HELPERS_MAX)
}

const finishHelper = (helpers: readonly Helper[], id: string): Helper[] =>
  helpers.map(h => (h.id === id ? { ...h, busy: false } : h))

const duration = (ms: number): string => {
  if (ms < 1000) return `${Math.max(0, Math.round(ms))} ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`
  const s = Math.round(ms / 1000)

  return `${Math.floor(s / 60)} min ${s % 60} s`
}

const helperName = (o: Office, id: string): string => {
  const i = o.helpers.findIndex(h => h.id === id)

  return i < 0 ? 'AYUDANTE' : `AYUDANTE ${i + 1}`
}

const ICON: Record<Entry['status'], string> = {
  running: '▶',
  ok: '✓',
  error: '✗',
  denied: '⛔',
}

/** Lo que dibujan el panel y la tarjeta a partir del estado. */
const view = (o: Office) => {
  const running = o.log.filter(x => x.status === 'running')
  const mine = running.filter(x => x.agent === undefined)
  const active: Partial<Record<Member, string>> = {}
  for (const x of mine) active[x.member] = x.label

  const helpers = [...o.helpers]
    .sort((a, b) => Number(b.busy) - Number(a.busy))
    .slice(0, 3)
    .map(h => ({ busy: h.busy, label: h.label }))

  const svg = scene({ phase: o.phase, active, counts: o.counts, helpers, board: o.board })

  const head =
    o.phase === 'working'
      ? { mark: '● EN VIVO', say: 'trabajando', color: '#e0242f' }
      : o.phase === 'thinking'
        ? { mark: '● EN VIVO', say: 'pensando…', color: '#e0242f' }
        : { mark: '○ EN ESPERA', say: 'el equipo descansa', color: '#8a8a90' }

  const alt =
    mine.length > 0
      ? `Oficina NULLKAI: ${mine.map(x => `${NAMES[x.member]} — ${x.label}`).join('; ')}`
      : o.phase === 'thinking'
        ? 'Oficina NULLKAI: el cerebro piensa en la pizarra'
        : 'Oficina NULLKAI: el equipo descansa'

  const now =
    mine.length > 0
      ? mine.map(x => `${NAMES[x.member]}: ${x.label}`).join(' · ')
      : head.say

  return { svg, alt, head, active, running, now }
}

// Tarjeta del equipo dentro del chat, bajo la última acción: se ve en
// cualquier app, también donde no hay paneles laterales.
const card = async (
  $: EngineInterface,
  e: ResolveInput<'ToolUse' | 'ToolGroup'>,
  row: RenderElement,
): Promise<RenderElement> => {
  const ui = $.ui.resolve(e)
  if (!('Svg' in ui)) return row
  const { Box, Text } = ui
  const v = view(await read($, office))

  return (
    <Box flexDirection="column" gap={1} borderStyle="round" borderColor="#8b0f1a" padding={1}>
      {row}
      <ui.Svg source={v.svg} alt={v.alt} width={420} isInteractive />
      <Text color={v.head.color} weight="bold">
        {v.head.mark} <Text dimColor>· {v.now}</Text>
      </Text>
    </Box>
  )
}

// ------------------------------------------------------------ el mod

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'equipo',
      description: 'Abre el panel del equipo animado que trabaja en vivo',
    })
    void $.ui.open({ id: PANE, title: TITLE })

    return next(e)
  })

  on('command.run', { command: 'equipo' }, async $ => {
    const opened = await $.ui.open({ id: PANE, title: TITLE })
    const surfaces = await $.session.surfaces()
    const where = surfaces.length ? ` (vista: ${surfaces.join(', ')})` : ''

    return {
      text: `${
        opened.isPlaced
          ? `Panel «Equipo en vivo» abierto al lado del chat${where}.`
          : `Esta pantalla no muestra paneles laterales${where}. Verás al equipo dentro del chat, en una tarjeta debajo de mi última acción.`
      }\nOficina 3D NULLKAI para verificar el proyecto: ${OFICINA}`,
    }
  })

  // Encima del cuadro de texto, en cada chat nuevo: el enlace a la oficina 3D.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, linkHidden))) return next(e)
    const { Box, Text, Link, Button } = $.ui.resolve(e)

    return (
      <Box flexDirection="row" alignItems="center" gap={1}>
        <Box flexDirection="row" gap={1} flexGrow={1}>
          <Text color="#e0242f" weight="bold">
            ◆ Oficina 3D NULLKAI
          </Text>
          <Link href={OFICINA} label="Abrir y verificar el proyecto" />
        </Box>
        <Button key="hide" label="Ocultar" onPress={() => update($, linkHidden, () => true)} />
      </Box>
    )
  })

  // Cada turno: el cerebro anota en la pizarra lo que le pediste.
  on('turn.start', async ($, e, next) => {
    const agent = e.agentId
    const text = e.text
    if (agent !== undefined) {
      await update($, office, (o): Office => ({ ...o, helpers: upsertHelper(o.helpers, agent, text) }))
    } else {
      await update($, office, (o): Office => ({
        ...o,
        phase: 'thinking',
        turn: o.turn + 1,
        board: text.trim() ? clip(firstLine(text.trim()), 60) : o.board,
      }))
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const agent = e.agentId
    if (agent !== undefined) {
      await update($, office, (o): Office => ({ ...o, helpers: finishHelper(o.helpers, agent) }))
    } else {
      const aborted = e.isAborted
      await update($, office, (o): Office => ({
        ...o,
        phase: 'idle',
        board: aborted ? 'En pausa. ¿Seguimos?' : 'Listo ✓ ¿Qué sigue?',
        log: o.log.map((x): Entry => (x.status === 'running' && x.agent === undefined ? { ...x, status: 'ok' } : x)),
      }))
    }

    return next(e)
  })

  // Cada herramienta: el miembro del equipo que corresponde se pone a trabajar.
  on('tool.call', async ($, e, next) => {
    const what = describe(String(e.tool), e as unknown as Readonly<Record<string, unknown>>)
    const agent = e.agentId
    const id = e.tool_use_id
    const startedAt = await $.clock.now()

    await update($, office, (o): Office => {
      const entry: Entry = {
        id,
        n: o.total + 1,
        ...what,
        ...(agent !== undefined ? { agent } : {}),
        startedAt,
        status: 'running',
      }

      return {
        ...o,
        phase: agent !== undefined ? o.phase : 'working',
        board: agent === undefined && what.member === 'cerebro' ? what.label : o.board,
        total: o.total + 1,
        counts: agent !== undefined ? o.counts : { ...o.counts, [what.member]: o.counts[what.member] + 1 },
        log: [...o.log, entry].slice(-LOG_MAX),
        helpers: agent !== undefined && !o.helpers.some(h => h.id === agent)
          ? upsertHelper(o.helpers, agent, '')
          : o.helpers,
      }
    })

    if (agent === undefined) await update($, latest, () => id)

    let status: Entry['status'] = 'error'
    try {
      const ran = await next(e)
      status = ran.deny !== undefined ? 'denied' : ran.isError === true ? 'error' : 'ok'

      return ran
    } finally {
      const ms = (await $.clock.now()) - startedAt
      await update($, office, (o): Office => {
        const log = o.log.map((x): Entry => (x.id === id ? { ...x, status, ms } : x))
        const busy = log.some(x => x.status === 'running' && x.agent === undefined)
        const phase: Office['phase'] =
          agent !== undefined || o.phase === 'idle' ? o.phase : busy ? 'working' : 'thinking'

        return { ...o, log, phase }
      })
    }
  }).catch(($, e, next) => next(e))

  // ------------------------------------------------------------ el panel

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const id = await read($, latest)
    const row = await next(e)

    return id !== '' && e.props.tool_use_id === id ? card($, e, row) : row
  })

  on('ui.render', { component: 'ToolGroup' }, async ($, e, next) => {
    const id = await read($, latest)
    const row = await next(e)

    return id !== '' && e.props.calls.some(c => c.tool_use_id === id) ? card($, e, row) : row
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Text } = ui
    const o = await read($, office)
    const { svg, alt, head, active, running } = view(o)

    const art =
      'Svg' in ui ? (
        <ui.Svg source={svg} alt={alt} isInteractive />
      ) : (
        <Box mono flexDirection="column">
          {(['cerebro', 'lector', 'coder', 'terminal', 'web'] as const).map(m => (
            <Text color={active[m] !== undefined ? '#e0242f' : undefined} dimColor={active[m] === undefined} wrap="truncate-end">
              {`${active[m] !== undefined ? '▶' : o.phase === 'idle' ? 'z' : '·'} ${NAMES[m].padEnd(10)} ${
                active[m] ?? (m === 'cerebro' ? o.board : `${o.counts[m]} acciones`)
              }`}
            </Text>
          ))}
        </Box>
      )

    const status = (
      <Box flexDirection="row" justifyContent="space-between" gap={1}>
        <Text color={head.color} weight="bold">
          {head.mark} <Text dimColor>· {head.say}</Text>
        </Text>
        <Text dimColor tabular>
          {`turno ${o.turn} · ${o.total} acciones`}
        </Text>
      </Box>
    )

    if (e.props.placement === 'widget') {
      return (
        <Box flexDirection="column" gap={1}>
          {art}
          {status}
        </Box>
      )
    }

    const now =
      running.length > 0 ? (
        running.map(x => (
          <Text wrap="truncate-end">
            <Text color="#e0242f" weight="bold">
              {`▶ ${x.agent !== undefined ? helperName(o, x.agent) : NAMES[x.member]}`}
            </Text>
            {`  ${x.detail}`}
          </Text>
        ))
      ) : (
        <Text dimColor>
          {o.phase === 'thinking'
            ? 'El cerebro está pensando el siguiente paso…'
            : 'Nadie trabaja ahora: escríbeme y el equipo se pone en marcha.'}
        </Text>
      )

    const done = o.log.filter(x => x.status !== 'running').slice(-10).reverse()
    const history =
      done.length > 0 ? (
        done.map(x => (
          <Text wrap="truncate-end" dimColor={x.status === 'ok'} color={x.status === 'ok' ? undefined : '#e0242f'}>
            {`${ICON[x.status]} #${x.n} ${x.agent !== undefined ? helperName(o, x.agent) : NAMES[x.member]} · ${x.detail}${
              x.ms !== undefined ? ` · ${duration(x.ms)}` : ''
            }`}
          </Text>
        ))
      ) : (
        <Text dimColor>Todavía no hay actividad.</Text>
      )

    return (
      <Box flexDirection="column" gap={1}>
        {status}
        {art}
        <Box flexDirection="row" gap={1}>
          <Text weight="semibold">Oficina 3D</Text>
          <ui.Link href={OFICINA} label="Abrir y verificar el proyecto" />
        </Box>
        <Box flexDirection="column">
          <Text weight="semibold">Ahora</Text>
          {now}
        </Box>
        <Box flexDirection="column">
          <Text weight="semibold">Actividad reciente</Text>
          {history}
        </Box>
      </Box>
    )
  })
}
