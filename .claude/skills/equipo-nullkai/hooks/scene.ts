// La oficina pixel-art del equipo: una función pura que recibe el estado y
// devuelve el SVG animado (CSS) que dibuja el panel.

export type Member = 'cerebro' | 'lector' | 'coder' | 'terminal' | 'web'

export type Phase = 'idle' | 'thinking' | 'working'

export type SceneHelper = { busy: boolean; label: string }

export type SceneInput = {
  phase: Phase
  /** Texto del globo de cada miembro que trabaja ahora. */
  active: Partial<Record<Member, string>>
  counts: Record<Member, number>
  helpers: readonly SceneHelper[]
  /** Lo que la pizarra muestra mientras el cerebro piensa o planifica. */
  board: string
}

export const W = 240
export const H = 200

const C = {
  wall: '#131316',
  wallLine: '#18181c',
  base: '#26262b',
  floor: '#1b1b1f',
  floorLine: '#222227',
  frame: '#2a2a2f',
  screen: '#0a0a0b',
  screenOn: '#140c0e',
  deskTop: '#5a5a61',
  deskEdge: '#6e6e76',
  deskFront: '#38383e',
  deskDark: '#2b2b30',
  chair: '#7a121b',
  chairHi: '#9a1f2a',
  metal: '#1f1f22',
  red: '#e0242f',
  deepRed: '#8b0f1a',
  white: '#ece8e1',
  ash: '#8a8a90',
  ink: '#141416',
}

type Look = {
  hair: string
  skin: string
  shirt: string
  style: 'long' | 'phones' | 'hood' | 'cap' | 'bun'
}

const LOOKS: Record<Member, Look> = {
  lector: { hair: '#c9a26b', skin: '#f1c7a3', shirt: C.white, style: 'long' },
  coder: { hair: '#1a1a1a', skin: '#8d5a3b', shirt: '#2f2f36', style: 'phones' },
  terminal: { hair: '#3a2a20', skin: '#e0b48f', shirt: '#55555d', style: 'hood' },
  web: { hair: '#6b3f22', skin: '#c68b62', shirt: C.ash, style: 'cap' },
  cerebro: { hair: '#2a1712', skin: '#f0c29e', shirt: C.deepRed, style: 'bun' },
}

export const NAMES: Record<Member, string> = {
  cerebro: 'CEREBRO',
  lector: 'LECTOR',
  coder: 'CÓDIGO',
  terminal: 'TERMINAL',
  web: 'EXPLORADOR',
}

const STYLE = `
.n{animation:neon 5s infinite}
@keyframes neon{0%,18%,22%,60%,100%{opacity:1}20%{opacity:.35}61%{opacity:.6}62%{opacity:1}}
.bl{animation:bl 1s steps(2,jump-none) infinite}
@keyframes bl{50%{opacity:0}}
.led{animation:bl .7s steps(2,jump-none) infinite}
.led2{animation:bl 1.3s steps(2,jump-none) infinite .4s}
.win{animation:bl 3.2s steps(2,jump-none) infinite}
.win2{animation:bl 4.7s steps(2,jump-none) infinite 1.1s}
.hl{animation:tap .26s steps(2,jump-none) infinite}
.hr{animation:tap .26s steps(2,jump-none) infinite .13s}
@keyframes tap{50%{transform:translateY(-1px)}}
.br{animation:br 2.8s steps(2,jump-none) infinite}
@keyframes br{50%{transform:translateY(1px)}}
.slp{transform:translateY(1px)}
.zz{animation:zz 2.6s linear infinite;opacity:0}
.zz2{animation-delay:1.3s}
@keyframes zz{0%{opacity:0;transform:translate(0,0)}25%{opacity:1}100%{opacity:0;transform:translate(5px,-9px)}}
.scr{animation:scr 1.6s linear infinite}
@keyframes scr{to{transform:translateY(-6px)}}
.ty{transform-box:fill-box;transform-origin:left center;animation:ty 2.4s steps(8,end) infinite}
@keyframes ty{0%{transform:scaleX(0)}60%,100%{transform:scaleX(1)}}
.gl{transform-box:fill-box;transform-origin:center;animation:gl 2s linear infinite}
@keyframes gl{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.1)}}
.st{animation:st 2.2s ease-in-out infinite;opacity:0}
.st2{animation-delay:1.1s}
@keyframes st{0%{opacity:0;transform:translateY(0)}30%{opacity:.7}100%{opacity:0;transform:translateY(-7px)}}
.wr{animation:wr .9s steps(3,jump-none) infinite alternate}
@keyframes wr{to{transform:translate(4px,2px)}}
.dr{stroke-dasharray:70;stroke-dashoffset:70;animation:dr 2.6s linear infinite}
@keyframes dr{60%,100%{stroke-dashoffset:0}}
.pop{transform-box:fill-box;transform-origin:center bottom;animation:pop .3s ease-out}
@keyframes pop{from{transform:scale(.4);opacity:0}}
.hm{transform-box:view-box;transform-origin:196px 14px;animation:rot 60s linear infinite}
.hh{transform-box:view-box;transform-origin:196px 14px;animation:rot 8s linear infinite}
@keyframes rot{to{transform:rotate(360deg)}}
.dot{animation:bl 1.2s steps(2,jump-none) infinite}
.d2{animation-delay:.4s}.d3{animation-delay:.8s}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
`

const esc = (s: string): string =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const r = (x: number, y: number, w: number, h: number, fill: string, cls = ''): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${cls ? ` class="${cls}"` : ''}/>`

const g = (body: string, attrs = ''): string => `<g${attrs ? ` ${attrs}` : ''}>${body}</g>`

const at = (x: number, y: number, body: string, cls = ''): string =>
  g(body, `transform="translate(${x} ${y})"${cls ? ` class="${cls}"` : ''}`)

const text = (
  x: number,
  y: number,
  s: string,
  size: number,
  fill: string,
  extra = '',
): string =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-family="ui-monospace,Menlo,Consolas,monospace" ${extra}>${esc(s)}</text>`

/** Corta el texto para que quepa (con «…»). */
export const clip = (s: string, max: number): string => {
  const one = s.replace(/\s+/g, ' ').trim()
  const chars = Array.from(one)

  return chars.length <= max ? one : `${chars.slice(0, max - 1).join('')}…`
}

// ---------------------------------------------------------------- personajes

/** Personaje sentado, de espaldas (mira su pantalla). Coordenadas locales. */
const seated = (look: Look, mode: 'work' | 'idle' | 'sleep'): string => {
  const { hair, skin, shirt, style } = look
  const parts: string[] = []

  // Brazos y manos sobre el teclado (por detrás de la cabeza no se ven).
  const hands =
    r(26, 30, 3, 9, shirt) +
    r(43, 30, 3, 9, shirt) +
    g(r(27, 28, 3, 2, skin), mode === 'work' ? 'class="hl"' : '') +
    g(r(42, 28, 3, 2, skin), mode === 'work' ? 'class="hr"' : '')
  parts.push(hands)

  // Torso y cuello.
  parts.push(r(28, 30, 16, 12, shirt))
  parts.push(r(33, 28, 6, 2, skin))

  // Cabeza (de espaldas: casi todo pelo).
  if (style === 'hood') {
    parts.push(r(29, 17, 14, 13, shirt))
    parts.push(r(30, 18, 12, 11, '#4a4a52'))
    parts.push(r(34, 29, 4, 4, '#4a4a52'))
  } else {
    parts.push(r(29, 21, 1, 4, skin))
    parts.push(r(42, 21, 1, 4, skin))
    parts.push(r(30, 17, 12, 11, hair))
    parts.push(r(31, 16, 10, 1, hair))
  }
  if (style === 'long') {
    parts.push(r(29, 24, 14, 9, hair))
    parts.push(r(31, 33, 10, 2, hair))
  }
  if (style === 'phones') {
    parts.push(r(30, 15, 12, 1, C.red))
    parts.push(r(29, 16, 1, 2, C.red))
    parts.push(r(42, 16, 1, 2, C.red))
    parts.push(r(27, 19, 3, 5, C.red))
    parts.push(r(42, 19, 3, 5, C.red))
  }
  if (style === 'cap') {
    parts.push(r(30, 15, 12, 5, C.deepRed))
    parts.push(r(33, 20, 6, 2, C.deepRed))
    parts.push(r(34, 14, 4, 1, C.red))
  }

  const body = parts.join('')
  const cls = mode === 'work' ? '' : mode === 'sleep' ? 'slp' : 'br'

  // Respaldo de la silla, delante del personaje.
  const chair =
    r(28, 38, 16, 12, C.chair) +
    r(29, 39, 14, 1, C.chairHi) +
    r(35, 50, 2, 4, C.metal) +
    r(29, 54, 14, 1, C.metal) +
    r(28, 55, 2, 1, '#000') +
    r(35, 55, 2, 1, '#000') +
    r(42, 55, 2, 1, '#000')

  const zz =
    mode === 'sleep'
      ? text(44, 16, 'z', 6, C.ash, 'class="zz" font-weight="bold"') +
        text(46, 14, 'z', 5, C.ash, 'class="zz zz2" font-weight="bold"')
      : ''

  return g(body, cls ? `class="${cls}"` : '') + chair + zz
}

// ---------------------------------------------------------------- pantallas

const screenContent = (member: Member, mode: 'work' | 'idle' | 'sleep'): string => {
  // Pantalla: x 20..52, y 2..21 (32 × 19).
  if (mode === 'sleep') {
    return r(50, 19, 1, 1, C.deepRed, 'led2')
  }
  if (mode === 'idle') {
    // Escritorio en reposo: iconos, barra y una «N» tenue en la esquina.
    const dim = '#2a2a31'
    const mark = '#4a1018'

    return (
      r(22, 4, 3, 3, dim) +
      r(22, 9, 3, 3, dim) +
      r(22, 14, 3, 3, dim) +
      r(20, 19, 32, 2, '#16161a') +
      r(45, 4, 1, 5, mark) +
      r(49, 4, 1, 5, mark) +
      r(46, 5, 1, 1, mark) +
      r(47, 6, 1, 1, mark) +
      r(48, 7, 1, 1, mark)
    )
  }
  switch (member) {
    case 'lector': {
      const lines: string[] = []
      for (let i = 0; i < 9; i++) {
        const w = [20, 16, 22, 12, 19, 21, 14, 18, 22][i]!
        lines.push(r(25, 5 + i * 3, w, 1, i % 4 === 0 ? C.red : C.ash))
      }

      return r(23, 3, 26, 30, '#1e1e22') + g(lines.join(''), 'class="scr"')
    }
    case 'coder': {
      const rows = [
        [22, 4, 6, C.red],
        [24, 7, 14, C.white],
        [24, 10, 9, C.ash],
        [26, 13, 16, C.white],
        [24, 16, 11, C.red],
      ] as const
      const lines = rows
        .map(([x, y, w, c], i) =>
          g(r(x, y, w, 1, c), `class="ty" style="animation-delay:${(i * 0.45).toFixed(2)}s"`),
        )
        .join('')

      return lines + r(46, 16, 2, 2, C.white, 'bl')
    }
    case 'terminal': {
      const lines: string[] = []
      for (let i = 0; i < 8; i++) {
        lines.push(r(22, 4 + i * 3, 2, 1, C.red))
        lines.push(r(25, 4 + i * 3, [12, 20, 8, 17, 23, 10, 15, 19][i]!, 1, '#b9b6b0'))
      }

      return g(lines.join(''), 'class="scr"') + r(25, 18, 2, 2, C.red, 'bl')
    }
    case 'web':
      return (
        `<circle cx="26" cy="9" r="4.5" fill="none" stroke="${C.red}" stroke-width=".9"/>` +
        `<ellipse class="gl" cx="26" cy="9" rx="2.2" ry="4.5" fill="none" stroke="${C.white}" stroke-width=".7"/>` +
        r(21.5, 8.5, 9, 1, C.ash) +
        r(33, 4, 17, 3, '#26262c') +
        r(34, 5, 9, 1, C.white, 'ty') +
        r(48, 5, 1, 1, C.red) +
        r(44, 9, 7, 1, C.ash) +
        r(44, 12, 6, 1, '#55555d') +
        r(44, 15, 7, 1, C.ash) +
        r(44, 18, 5, 1, '#55555d')
      )
    default:
      return ''
  }
}

// ---------------------------------------------------------------- puestos

const deskProps = (member: Member, lit: boolean): string => {
  switch (member) {
    case 'lector':
      return r(5, 21, 3, 7, C.red) + r(8, 22, 3, 6, C.ash) + r(11, 20, 3, 8, C.white) + r(4, 18, 11, 2, '#6b3f22')
    case 'coder':
      return (
        r(58, 23, 5, 5, C.white) +
        r(63, 24, 1, 2, C.white) +
        (lit ? text(58, 21, '~', 5, C.ash, 'class="st"') + text(60, 20, '~', 5, C.ash, 'class="st st2"') : '')
      )
    case 'terminal':
      return (
        r(56, 8, 12, 20, '#1c1c20') +
        r(57, 10, 10, 1, '#2c2c31') +
        r(57, 14, 10, 1, '#2c2c31') +
        r(57, 18, 10, 1, '#2c2c31') +
        r(58, 12, 1, 1, C.red, lit ? 'led' : '') +
        r(60, 12, 1, 1, C.white, lit ? 'led2' : '') +
        r(58, 16, 1, 1, C.red, lit ? 'led2' : '') +
        r(60, 20, 1, 1, C.red, lit ? 'led' : '')
      )
    case 'web':
      return (
        `<circle cx="9" cy="22" r="4" fill="#2b5d8a"/>` +
        r(6, 21, 3, 2, '#3f7a3a') +
        r(10, 19, 2, 2, '#3f7a3a') +
        r(8, 26, 2, 2, C.metal) +
        r(6, 27, 6, 1, C.metal)
      )
    default:
      return ''
  }
}

type Station = { x: number; y: number }

const STATIONS: Record<Exclude<Member, 'cerebro'>, Station> = {
  lector: { x: 6, y: 44 },
  coder: { x: 84, y: 44 },
  terminal: { x: 162, y: 44 },
  web: { x: 84, y: 128 },
}

const nameplate = (x: number, y: number, member: Member, count: number, lit: boolean): string => {
  const label = `${NAMES[member]} · ${count}`

  return text(x, y, label, 5, lit ? C.red : C.ash, 'text-anchor="middle" letter-spacing=".4" font-weight="bold"')
}

const station = (member: Exclude<Member, 'cerebro'>, mode: 'work' | 'idle' | 'sleep', count: number): string => {
  const { x, y } = STATIONS[member]
  const lit = mode === 'work'
  const look = LOOKS[member]
  const clipId = `s-${member}`

  const monitor =
    r(18, 0, 36, 24, lit ? '#3a1015' : C.frame) +
    r(20, 2, 32, 19, lit ? C.screenOn : C.screen) +
    `<clipPath id="${clipId}"><rect x="20" y="2" width="32" height="19"/></clipPath>` +
    g(screenContent(member, mode), `clip-path="url(#${clipId})"`) +
    (lit ? r(20, 2, 32, 1, '#ffffff10') : '') +
    r(34, 24, 4, 4, C.frame) +
    r(30, 27, 12, 1, C.frame)

  const desk =
    r(2, 28, 68, 3, C.deskTop) +
    r(2, 28, 68, 1, C.deskEdge) +
    r(4, 31, 64, 12, C.deskFront) +
    r(6, 34, 18, 1, C.deskDark) +
    r(48, 34, 18, 1, C.deskDark) +
    r(6, 43, 3, 10, C.deskDark) +
    r(63, 43, 3, 10, C.deskDark) +
    r(26, 27, 20, 1, '#1c1c1f')

  const glow = lit
    ? `<ellipse cx="36" cy="14" rx="30" ry="18" fill="${C.red}" opacity=".07"/>`
    : ''

  const body =
    glow +
    monitor +
    desk +
    deskProps(member, lit) +
    seated(look, mode) +
    nameplate(36, 64, member, count, lit) +
    `<title>${esc(NAMES[member])}: ${count} acciones</title>`

  return at(x, y, body)
}

// ---------------------------------------------------------------- pizarra

const whiteboard = (mode: 'work' | 'think' | 'idle' | 'sleep', board: string, count: number): string => {
  const x = 4
  const y = 118
  const look = LOOKS.cerebro
  const lit = mode === 'work' || mode === 'think'

  const lines = wrap(board, 19, 2)
  const words = lines
    .map((line, i) => text(42, 9.5 + i * 7, line, 5.5, C.ink, 'text-anchor="middle" font-weight="bold"'))
    .join('')

  const doodles =
    `<rect x="14" y="27" width="10" height="5" fill="none" stroke="${C.deepRed}" stroke-width=".8"/>` +
    `<rect x="58" y="27" width="10" height="5" fill="none" stroke="${C.deepRed}" stroke-width=".8"/>` +
    (lit
      ? `<path class="dr" d="M24 29.5 H36 L40 26 L44 33 L48 29.5 H58" fill="none" stroke="${C.red}" stroke-width=".9"/>`
      : `<path d="M24 29.5 H58" fill="none" stroke="${C.ash}" stroke-width=".8" stroke-dasharray="2 2"/>`) +
    r(69, 17, 4, 4, '#e8c547') +
    r(69, 17, 4, 1, '#d4b23a')

  const boardArt =
    r(8, 0, 68, 38, C.ash) +
    r(9, 1, 66, 35, C.white) +
    words +
    doodles +
    r(8, 38, 68, 2, '#6e6e76') +
    r(20, 37, 4, 1, C.red) +
    r(26, 37, 4, 1, '#2b5d8a') +
    r(12, 40, 2, 30, '#55555d') +
    r(70, 40, 2, 30, '#55555d') +
    r(9, 70, 8, 1, '#55555d') +
    r(67, 70, 8, 1, '#55555d')

  // Cerebro, de pie y de espaldas frente a la pizarra.
  const { hair, skin, shirt } = look
  const arm =
    mode === 'work' || mode === 'think'
      ? g(r(49, 33, 3, 10, shirt) + r(49, 31, 3, 2, skin) + r(50, 29, 1, 2, C.red), 'class="wr"')
      : r(48, 44, 3, 12, shirt) + r(48, 56, 3, 2, skin)
  const person =
    r(36, 58, 5, 12, '#1a1a1d') +
    r(43, 58, 5, 12, '#1a1a1d') +
    r(35, 70, 6, 2, '#000') +
    r(43, 70, 6, 2, '#000') +
    r(34, 43, 16, 16, shirt) +
    r(41, 43, 2, 16, '#6e0c15') +
    r(31, 44, 3, 12, shirt) +
    r(31, 56, 3, 2, skin) +
    arm +
    r(39, 41, 6, 2, skin) +
    r(36, 30, 12, 11, hair) +
    r(35, 34, 1, 3, skin) +
    r(48, 34, 1, 3, skin) +
    r(39, 26, 6, 4, hair) +
    r(40, 25, 4, 1, hair)

  const personCls = mode === 'sleep' ? 'slp' : mode === 'idle' ? 'br' : ''
  const zz =
    mode === 'sleep'
      ? text(50, 30, 'z', 6, C.ash, 'class="zz" font-weight="bold"') +
        text(52, 28, 'z', 5, C.ash, 'class="zz zz2" font-weight="bold"')
      : ''

  const body =
    boardArt +
    g(person, personCls ? `class="${personCls}"` : '') +
    zz +
    nameplate(42, 79, 'cerebro', count, lit) +
    `<title>CEREBRO: ${count} acciones</title>`

  return at(x, y, body)
}

/** Parte el texto en líneas de hasta `width` caracteres. */
export const wrap = (s: string, width: number, max: number): string[] => {
  const words = s.replace(/\s+/g, ' ').trim().split(' ')
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (Array.from(next).length <= width) {
      line = next
      continue
    }
    if (line) lines.push(line)
    line = Array.from(word).length > width ? clip(word, width) : word
  }
  if (line) lines.push(line)
  if (lines.length > max) {
    const kept = lines.slice(0, max)
    kept[max - 1] = clip(`${kept[max - 1]} …`, width)

    return kept
  }

  return lines
}

// ---------------------------------------------------------------- ayudantes

const helpersCorner = (helpers: readonly SceneHelper[], sleeping: boolean): string => {
  const x = 162
  const y = 128
  const parts: string[] = []

  // Mesa larga.
  parts.push(r(2, 28, 70, 3, C.deskTop), r(2, 28, 70, 1, C.deskEdge), r(6, 31, 3, 22, C.deskDark), r(65, 31, 3, 22, C.deskDark))

  const shown = helpers.slice(0, 3)
  const skins = ['#e9bd96', '#7a4a2e', '#d39a72']
  const shirts = [C.red, C.white, '#55555d']
  const hairs = ['#111', '#b5651d', '#3b2a1f']
  for (let i = 0; i < 3; i++) {
    const hx = 6 + i * 22
    const helper = shown[i]
    if (!helper) {
      // Taburete vacío.
      parts.push(r(hx + 6, 38, 8, 2, '#3a3a40'), r(hx + 9, 40, 2, 12, C.metal))
      continue
    }
    const busy = helper.busy
    const laptop =
      r(hx + 4, 19, 12, 8, busy ? '#3a1015' : C.frame) +
      r(hx + 5, 20, 10, 6, busy ? C.screenOn : C.screen) +
      (busy ? r(hx + 6, 22, 6, 1, C.red, 'bl') : r(hx + 8, 22, 4, 1, '#3f7a3a')) +
      r(hx + 3, 27, 14, 1, C.frame)
    const kid =
      r(hx + 5, 30, 10, 9, shirts[i]!) +
      r(hx + 3, 29, 2, 5, shirts[i]!) +
      r(hx + 15, 29, 2, 5, shirts[i]!) +
      g(r(hx + 4, 27, 2, 2, skins[i]!), busy ? 'class="hl"' : '') +
      g(r(hx + 14, 27, 2, 2, skins[i]!), busy ? 'class="hr"' : '') +
      r(hx + 6, 21, 8, 8, hairs[i]!) +
      r(hx + 5, 24, 1, 2, skins[i]!) +
      r(hx + 14, 24, 1, 2, skins[i]!) +
      r(hx + 6, 38, 8, 2, '#3a3a40') +
      r(hx + 9, 40, 2, 12, C.metal)
    parts.push(laptop, g(kid, busy ? '' : sleeping ? 'class="slp"' : 'class="br"'))
    if (!busy) {
      parts.push(text(hx + 15, 20, '✓', 6, '#5fbf6a', 'font-weight="bold"'))
    }
  }

  // Cafetera en la pared.
  parts.push(
    r(50, -2, 18, 2, C.deskTop),
    r(52, 0, 12, 13, '#222226'),
    r(54, 2, 8, 4, '#0d0d0f'),
    r(55, 3, 2, 1, C.red, 'led'),
    r(56, 9, 4, 3, C.white),
    text(56, -4, '~', 5, C.ash, 'class="st"'),
    text(58, -6, '~', 5, C.ash, 'class="st st2"'),
  )
  // Planta.
  parts.push(
    r(4, 6, 8, 10, '#3a3a40'),
    r(3, 5, 10, 2, '#4a4a52'),
    r(5, -2, 2, 7, '#2f6b3a'),
    r(8, -5, 2, 10, '#3f7a3a'),
    r(11, -1, 2, 6, '#2f6b3a'),
    r(2, 1, 3, 2, '#3f7a3a'),
    r(12, 2, 3, 2, '#3f7a3a'),
  )

  const busyCount = helpers.filter(h => h.busy).length
  const label = helpers.length ? `AYUDANTES · ${busyCount}/${helpers.length}` : 'AYUDANTES'
  parts.push(text(37, 64, label, 5, busyCount ? C.red : C.ash, 'text-anchor="middle" letter-spacing=".4" font-weight="bold"'))
  parts.push(`<title>Ayudantes (subagentes): ${helpers.length}</title>`)

  return at(x, y, parts.join(''))
}

// ---------------------------------------------------------------- globos

/** Globo de diálogo dentro del ancho de su puesto (left … left + 74). */
const bubble = (left: number, top: number, label: string): string => {
  const s = clip(label, 20)
  const w = Math.min(74, Math.round(Array.from(s).length * 3.32 + 8))
  const x = Math.round(left + (74 - w) / 2)
  const tail = left + 35

  return g(
    `<rect x="${x}" y="${top}" width="${w}" height="11" rx="2" fill="${C.white}"/>` +
      `<rect x="${x}" y="${top + 10}" width="${w}" height="1" fill="#c9c4bb"/>` +
      `<path d="M${tail} ${top + 11} h5 l-3 3 z" fill="${C.white}"/>` +
      text(x + w / 2, top + 7.6, s, 5.5, C.ink, 'text-anchor="middle"'),
    'class="pop"',
  )
}

// ---------------------------------------------------------------- pared

const room = (phase: Phase): string => {
  const parts: string[] = []
  parts.push(r(0, 0, W, 82, C.wall))
  for (let x = 12; x < W; x += 24) parts.push(r(x, 0, 1, 82, C.wallLine))
  parts.push(r(0, 82, W, 3, C.base), r(0, 85, W, H - 85, C.floor))
  for (let y = 95; y < H; y += 14) parts.push(r(0, y, W, 1, C.floorLine))
  for (let x = 0; x < W; x += 30) parts.push(r(x, 85, 1, H - 85, C.floorLine))

  // Ventana con la ciudad de noche.
  parts.push(r(6, 4, 46, 26, '#2a2a2f'), r(8, 6, 42, 22, '#0c1020'))
  const sky: [number, number, number][] = [
    [9, 16, 6], [16, 12, 7], [24, 18, 5], [30, 10, 6], [37, 15, 5], [43, 13, 6],
  ]
  for (const [bx, by, bw] of sky) parts.push(r(bx, by, bw, 28 - by, '#161a2b'))
  parts.push(
    r(18, 14, 1, 1, '#e8c547', 'win'), r(32, 13, 1, 1, '#e8c547', 'win2'), r(44, 16, 1, 1, '#e8c547', 'win'),
    r(11, 19, 1, 1, '#e8c547', 'win2'), r(39, 18, 1, 1, '#e8c547'), r(26, 21, 1, 1, '#e8c547', 'win'),
    r(13, 9, 1, 1, '#ffffff'), r(41, 8, 1, 1, '#ffffff'),
    r(28, 6, 1, 22, '#2a2a2f'), r(8, 16, 42, 1, '#2a2a2f'),
  )

  // Letrero de neón.
  parts.push(
    `<g class="n"><text x="120" y="18" font-size="13" text-anchor="middle" font-family="ui-monospace,Menlo,Consolas,monospace" font-weight="bold" letter-spacing="3" fill="none" stroke="${C.red}" stroke-width="2.4" opacity=".25">NULLKAI</text>` +
      `<text x="120" y="18" font-size="13" text-anchor="middle" font-family="ui-monospace,Menlo,Consolas,monospace" font-weight="bold" letter-spacing="3" fill="${C.red}">NULLKAI</text></g>`,
    text(120, 25.5, 'HQ · EQUIPO EN VIVO', 4.5, C.ash, 'text-anchor="middle" letter-spacing="1.2"'),
  )

  // Reloj.
  parts.push(
    `<circle cx="196" cy="14" r="9" fill="${C.white}" stroke="#2a2a2f" stroke-width="2"/>`,
    r(195.5, 6, 1, 1.5, C.ink), r(195.5, 20.5, 1, 1.5, C.ink), r(188, 13.5, 1.5, 1, C.ink), r(202.5, 13.5, 1.5, 1, C.ink),
    `<rect class="hm" x="195.6" y="8" width=".8" height="6.5" fill="${C.ink}"/>`,
    `<rect class="hh" x="195.6" y="9.5" width=".8" height="5" fill="${C.red}"/>`,
  )

  // Indicador EN VIVO / EN ESPERA.
  const live = phase !== 'idle'
  parts.push(
    `<circle cx="215" cy="12.2" r="2" fill="${live ? C.red : C.ash}"${live ? ' class="bl"' : ''}/>`,
    text(219, 14, live ? 'LIVE' : 'ZZZ', 5.5, live ? C.red : C.ash, 'font-weight="bold" letter-spacing=".5"'),
  )

  return parts.join('')
}

// ---------------------------------------------------------------- escena

export const scene = (input: SceneInput): string => {
  const { phase, active, counts, helpers, board } = input
  const sleeping = phase === 'idle'
  const modeOf = (m: Member): 'work' | 'idle' | 'sleep' =>
    active[m] !== undefined ? 'work' : sleeping ? 'sleep' : 'idle'

  const cerebroMode =
    active.cerebro !== undefined ? 'work' : phase === 'thinking' ? 'think' : sleeping ? 'sleep' : 'idle'

  const bubbles: string[] = []
  for (const m of ['lector', 'coder', 'terminal', 'web'] as const) {
    const label = active[m]
    if (label === undefined) continue
    const { x, y } = STATIONS[m]
    bubbles.push(bubble(x - 1, y - 16, label))
  }


  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 3}" height="${H * 3}" shape-rendering="crispEdges">` +
    `<style>${STYLE}</style>` +
    room(phase) +
    station('lector', modeOf('lector'), counts.lector) +
    station('coder', modeOf('coder'), counts.coder) +
    station('terminal', modeOf('terminal'), counts.terminal) +
    whiteboard(cerebroMode, board, counts.cerebro) +
    station('web', modeOf('web'), counts.web) +
    helpersCorner(helpers, sleeping) +
    bubbles.join('') +
    `</svg>`

  return svg
}
