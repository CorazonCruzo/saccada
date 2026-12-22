// Colour of the side light and of the fine threads. The middle stays dark
// and quiet so that the glints never compete with the moving target.
const tints: Record<string, [string, string]> = {
  trataka: ['#ad4c39', '#ffbd70'],
  sama: ['#963d74', '#f3af90'],
  nimilita: ['#4f419c', '#ada6f6'],
  alokita: ['#176874', '#7cd7cb'],
  pralokita: ['#216372', '#75e3cf'],
  sachi: ['#833f75', '#f59dc8'],
  ullokita: ['#234685', '#8dc9ff'],
  avalokita: ['#873663', '#f2a2ca'],
  anuvritta: ['#914837', '#ffb084'],
  emdr_classic: ['#5f3ca0', '#c1a8ff'],
  emdr_diagonal: ['#524296', '#d3b0ff'],
  sleep_rem: ['#293d84', '#93bef9'],
}

const tau = Math.PI * 2

/** Local coordinates run along the quiet edges of the gaze path. */
function edge(id: string, x: number, strand: number, far: boolean) {
  const f = strand - .5
  const a = x * tau
  const rise = Math.sin(x * Math.PI)
  switch (id) {
    case 'trataka':
      return .04 + .16 * rise + .065 * Math.cos(a * 1.35 + f * 3) - .18 * f * Math.cos(a + .8)
    case 'sama': return .13 + .085 * Math.sin(a + f * 3) + f * .25 + .05 * Math.cos(2 * a)
    case 'nimilita': return .03 + .15 * rise + f * (.04 + .19 * rise)
    case 'alokita': return .18 - .145 * rise + .095 * Math.sin(a * 1.5 + f) + f * .19
    case 'sachi': return .28 - .17 * rise + .08 * Math.cos(2 * a + f) + f * .12
    case 'pralokita': return .17 + .082 * Math.sin(a * 1.5 + f * 3.8) + .13 * f
    case 'emdr_diagonal': return .5 - x * .72 + .085 * Math.cos(a * 1.6 - f * 1.6) + f * .27
    case 'anuvritta': return .125 + .065 * Math.sin(2 * a + f * 4) - f * .13
    case 'ullokita': return .035 + .12 * rise + f * .19 + .085 * Math.cos(a * 1.2 - f)
    case 'avalokita': return .09 + .11 * rise + .08 * Math.cos(1.5 * a + f * 3.5) + f * .21
    case 'sleep_rem': return (far ? .165 : .085) + .067 * Math.sin(a + f) + .045 * Math.sin(2 * a - f) + f * .14
    default: return .165 + .086 * Math.sin(a * 1.3 + f * 3) + f * .145 * Math.sin(a + 2)
  }
}

export function paintSilk(ctx: CanvasRenderingContext2D, w: number, h: number, id: string, dark: boolean) {
  const [wash, accent] = tints[id] ?? tints.emdr_classic
  const line = dark ? accent : '#73508b'
  const gold = dark ? '#ffce8d' : '#915621'
  const size = Math.min(w, h)
  const px = Math.min(1.3, Math.max(.65, size / 800))
  const night = id === 'sleep_rem'
  const flame = id === 'trataka'
  const vertical = id === 'anuvritta' || id === 'avalokita' || id === 'ullokita'
  const turn = vertical || ((flame || id === 'sama') && w > h)
  const length = turn ? h : w
  const breadth = turn ? w : h
  let seed = 1253 + id.length
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647

  function light(x: number, y: number, radius: number, color: string, opacity: number) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, color)
    gradient.addColorStop(1, color + '00')
    ctx.globalAlpha = opacity
    ctx.fillStyle = gradient
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  function mote(x: number, y: number, r: number, alpha: number, color: string) {
    ctx.fillStyle = color
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fill()
  }

  ctx.fillStyle = dark ? night ? '#0a0a1e' : '#100c21' : '#fbf7f0'
  ctx.fillRect(0, 0, w, h)
  light(w / 2, h / 2, Math.hypot(w, h) * .52, '#583886', dark ? night ? .15 : .31 : .055)
  if (flame) light(w / 2, h / 2, size * .44, '#cc6436', dark ? .22 : .14)
  if (turn) ctx.transform(0, 1, 1, 0, 0, 0)
  const density = Math.min(1, w * h / 800_000)
  for (let i = 0; i < 1800 * density; i++) {
    const x = random(), y = random()
    const edgeDistance = id === 'emdr_diagonal' ? Math.abs(x + y - 1) : Math.abs(y - .5)
    if (edgeDistance < .13) continue
    mote(length * x, breadth * y, px * (.24 + random() ** 4 * .98), random() * Math.min(.4, edgeDistance), line)
  }

  for (const far of [false, true]) {
    ctx.save()
    if (far) {
      ctx.translate(length, breadth)
      ctx.rotate(Math.PI)
    }
    const level = night ? .48 : flame && !turn && !far ? .43 : 1
    light(length * .33, breadth * .1, size * .57, wash, (dark ? .28 : .1) * level)
    light(length * .66, breadth * .05, size * .4, '#64369a', (dark ? .21 : .06) * level)

    const count = size < 260 ? 23 : 58
    for (let i = 0; i < count; i++) {
      const f = i / (count - 1)
      const gilded = i === Math.round(count * .36) || i === Math.round(count * .77)
      ctx.beginPath()
      for (let j = 0; j <= 160; j++) {
        const x = j / 160
        ctx.lineTo(x * length, breadth * edge(id, x, f, far))
      }
      ctx.strokeStyle = gilded ? gold : line
      ctx.globalAlpha = (gilded ? .28 : .04 + .049 * Math.sin(6 * f) ** 2) * level
      ctx.lineWidth = px * (gilded ? .98 : .7)
      ctx.stroke()
    }
    // Fine flecks gather in a few folds. There is no animation on this layer.
    for (let i = 0; i < 2700 * density + 70; i++) {
      const u = random()
      const f = random() > .68 ? .77 : .36
      const x = length * u
      const y = breadth * edge(id, u, f, far) + (random() - .5) * size * (.012 + .23 * random() ** 3)
      const r = px * (.25 + random() ** 6 * 1.15)
      mote(x, y, r, (.12 + random() * .43) * level, random() > .6 ? line : gold)
    }
    ctx.restore()
  }
}
