import { expect, mock, test } from 'claude-code/testing'

const PANE = {
  plugin: 'equipo-nullkai',
  component: 'Pane',
  requestId: 'equipo',
  props: {
    title: 'Equipo en vivo',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

const SURFACES = ['terminal', 'desktop', 'vscode', 'mobile'] as const

test('cada herramienta enciende a su miembro y queda en el registro', async ($, on) => {
  const clock = mock.clock(on, { now: 1_000 })
  on('command.register', () => ({ value: { command: 'equipo' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  // La lectura tarda 250 ms; el resto vuelve al momento.
  on('tool.call', async (_, e) => {
    if (e.tool === 'Read') await clock.sleep(250)

    return { result: {} }
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.turn.start({ text: 'Diseña el equipo animado', turnId: 't1' })

  // Mientras la lectura corre, el lector trabaja y su globo lo dice.
  const reading = $.tool.call({ tool: 'Read', file_path: '/home/user/nullkai/README.md' })
  await clock.settle()
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /LECTOR/ }))?.text).toContain('README.md')
    if (surface !== 'terminal') {
      const art = await ui.find({ type: 'Svg' })
      expect(art?.props.source).toContain('Leyendo README.md')
      expect(art?.props.source).toContain('Diseña el equipo')
    }
    await ui.unmount()
  }
  await clock.advance(250)
  await reading

  await $.tool.call({ tool: 'Bash', command: 'git status', description: 'Estado del repo' })
  await $.turn.complete({ answer: 'ok', durationMs: 10, isAborted: false, turnId: 't1', reason: 'answer' })

  const ui = await $.ui.mount({ ...PANE, surface: 'mobile' })
  expect((await ui.find({ type: 'Text', text: /#2 TERMINAL/ }))?.text).toContain('$ git status')
  expect((await ui.find({ type: 'Text', text: /#1 LECTOR/ }))?.text).toContain('250 ms')
  expect((await ui.find({ type: 'Text', text: /EN ESPERA/ }))).toBeDefined()
  expect((await ui.find({ type: 'Svg' }))?.props.source).toContain('LECTOR · 1')
  await ui.unmount()
})

test('un subagente se sienta en la mesa de ayudantes', async ($, on) => {
  mock.clock(on)
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {} }))

  await $.turn.start({ text: 'Busca referencias', turnId: 'a1', agentId: 'agent-1' })
  await $.tool.call({ tool: 'Read', file_path: '/home/user/nullkai/pixel-office.md', agentId: 'agent-1' })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Svg' }))?.props.source).toContain('AYUDANTES · 1/1')
  expect((await ui.find({ type: 'Text', text: /AYUDANTE 1/ }))?.text).toContain('pixel-office.md')
  await ui.unmount()
})

test('un valor guardado por otra versión se descarta', async ($, on) => {
  on('state.get', () => ({ value: { value: { phase: 'raro' }, version: 1 } }))

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Todavía no hay actividad/ }))).toBeDefined()
  await ui.unmount()
})

test('la última acción lleva la tarjeta del equipo dentro del chat', async ($, on) => {
  mock.clock(on)
  const ids: string[] = []
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('tool.call', (_, e) => {
    ids.push(e.tool_use_id)

    return { result: {} }
  })

  await $.turn.start({ text: 'Para ver el equipo', turnId: 't1' })
  await $.tool.call({ tool: 'Read', file_path: '/home/user/nullkai/README.md' })
  await $.tool.call({ tool: 'Bash', command: 'git status' })

  const row = (id: string, surface: 'desktop' | 'mobile' | 'terminal') =>
    $.ui.mount({
      plugin: 'equipo-nullkai',
      component: 'ToolUse',
      requestId: id,
      surface,
      props: {
        tool_use_id: id,
        tool: 'Bash',
        input: { command: 'git status' },
        isRunning: false,
        isErrored: false,
        isInterrupted: false,
      },
    })

  for (const surface of ['desktop', 'mobile'] as const) {
    const last = await row(ids[1]!, surface)
    expect((await last.find({ type: 'Svg' }))?.props.source).toContain('Para ver el equipo')
    await last.unmount()

    const older = await row(ids[0]!, surface)
    expect(await older.find({ type: 'Svg' })).toBeUndefined()
    await older.unmount()
  }

  const plain = await row(ids[1]!, 'terminal')
  expect(await plain.find({ type: 'Svg' })).toBeUndefined()
  await plain.unmount()
})

test('cada chat nuevo muestra encima del texto el enlace a la oficina 3D', async ($, on) => {
  const band = (surface: (typeof SURFACES)[number], hasSurvey = false) =>
    $.ui.mount({
      plugin: 'equipo-nullkai',
      component: 'AbovePrompt',
      surface,
      props: {
        hasSurvey,
        isCollapsed: false,
        isWorking: false,
        maxRows: 4,
        bodyColumns: 60,
        scroll: { offset: 0, bodyRows: 4 },
        view: {},
      },
    })

  for (const surface of SURFACES) {
    const ui = await band(surface)
    const link = await ui.find({ type: 'Link' })
    expect(link?.props.href).toBe('https://claude.ai/artifact/DfwQtxL58tAzDaJLNUXBYT')
    expect(link?.props.label).toContain('verificar el proyecto')
    await ui.unmount()
  }

  // Una encuesta tiene la franja: el enlace cede.
  const survey = await band('mobile', true)
  expect(await survey.find({ type: 'Link' })).toBeUndefined()
  await survey.unmount()

  // «Ocultar» la quita por el resto de este chat.
  const ui = await band('mobile')
  await ui.press({ key: 'hide' })
  expect(await ui.find({ type: 'Link' })).toBeUndefined()
  await ui.unmount()
})

test('el panel y /equipo también dan el enlace', async ($, on) => {
  on('ui.open', () => ({ value: { isPlaced: false, reason: 'sin paneles' } }))
  on('session.surfaces', () => ({ value: ['mobile'] }))

  const ui = await $.ui.mount({ ...PANE, surface: 'mobile' })
  expect((await ui.find({ type: 'Link' }))?.props.href).toBe('https://claude.ai/artifact/DfwQtxL58tAzDaJLNUXBYT')
  await ui.unmount()

  const reply = await $.command.run({
    command: 'equipo',
    args: '',
    origin: { kind: 'bridge' },
    presentation: { isFullscreen: false, columns: 60 },
  })
  expect(reply.text).toContain('https://claude.ai/artifact/DfwQtxL58tAzDaJLNUXBYT')
})
