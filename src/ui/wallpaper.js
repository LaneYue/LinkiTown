// One still illustration for the phone. Draw at double size for high-density screens.
export function wallpaper() {
  const canvas = document.createElement('canvas')
  canvas.width = 720
  canvas.height = 1440
  canvas.className = 'wallpaper'
  canvas.setAttribute('aria-hidden', 'true')
  const g = canvas.getContext('2d')
  g.scale(2, 2)
  let seed = 19
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  function rect(x, y, w, h, color) {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  function disc(x, y, r, color) {
    g.fillStyle = color
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  function glow(x, y, r, color) {
    const light = g.createRadialGradient(x, y, 0, x, y, r)
    light.addColorStop(0, color)
    light.addColorStop(1, color.slice(0, 7) + '00')
    disc(x, y, r, light)
  }
  function sky(y, h, colors) {
    const gradient = g.createLinearGradient(0, y, 0, y + h)
    for (const [stop, color] of colors) gradient.addColorStop(stop, color)
    rect(0, y, 360, h, gradient)
  }
  sky(0, 580, [[0, '#101e49'], [.45, '#374695'], [.69, '#887acb'], [.87, '#ffafa0'], [1, '#fcd09a']])
  for (let i = 0; i < 220; i++) disc(random() * 360, random() * 435, random() * .8, '#fffaff99')
  glow(254, 409, 106, '#ffb695bb')
  glow(254, 409, 52, '#ffeeae77')
  disc(254, 409, 30, '#fff4cd')
  for (let i = 0; i < 46; i++) {
    const x = random() * 420 - 60, y = 390 + random() * 101
    g.fillStyle = '#ffe1ca36'
    g.beginPath()
    g.ellipse(x, y, random() * 72, random() * 2.4, -.045, 0, Math.PI * 2)
    g.fill()
  }
  for (let i = 0; i < 3; i++) {
    g.fillStyle = ['#987ab4', '#665f9f', '#4d518d'][i]
    g.beginPath()
    g.moveTo(0, 580)
    for (let x = 0; x <= 360; x += 3) {
      const y = 478 + 18 * i + 22 * Math.sin(x / 61 + 4 * i) + 8 * Math.cos(x / 23 + i)
      g.lineTo(x, y + random() * 4)
    }
    g.lineTo(360, 580)
    g.fill()
  }
  for (let x = 0; x < 360; x += 13) {
    const y = 500 + Math.floor(random() * 38)
    rect(x, y, 14, 580 - y, '#343b77')
    rect(x + 4, y - 5, 6, 5, '#343b77')
    for (let j = 0; j < 18; j++) {
      if (random() < .35) rect(x + 1 + j % 3 * 4, y + 4 + Math.floor(j / 3) * 6, 2, 3, '#ffcb97')
    }
  }
  sky(580, 140, [[0, '#454479'], [.4, '#253165'], [1, '#101936']])
  const ink = '#172044'
  for (const [x, y, w, color] of [[-3,511,96,'#259e9f'],[95,527,83,'#c45058'],[182,537,67,'#e08b58'],[252,518,115,'#7063bb']]) {
    rect(x, y, w, 580 - y, ink)
    rect(x, y + 3, w, 9, color)
    rect(x - 2, y + 12, w + 4, 3, '#ffd698')
    rect(x - 2, y + 15, w + 4, 4, '#283054')
    for (let j = x + 5; j < x + w - 10; j += 12) {
      const light = random() > .5 ? '#ffcb7c' : '#ff975b'
      rect(j, y + 20, 10, 554 - y, light)
      rect(j, y + 28, 10, 2, ink)
      glow(j + 5, y + 28, 23, '#ff924a81')
      for (let k = 0; k < 26; k++) {
        rect(j - 6 + random() * 14, 581 + 108 * random() ** 2, 3 + random() * 14, 1, light + '45')
      }
    }
  }
  for (const [x, y] of [[35, 398], [316, 449]]) {
    rect(x, y, 5, 586 - y, ink)
    rect(x - 12, y + 12, 29, 3, ink)
    rect(x - 4, y + 30, 12, 16, ink)
    for (const offset of [-9, 2, 13]) {
      rect(x + offset, y + 8, 3, 6, ink)
      g.strokeStyle = ink
      g.lineWidth = .85
      g.beginPath()
      g.moveTo(x + offset, y + 10)
      const side = x < 180 ? -1 : 1
      g.quadraticCurveTo(x + side * 69, y + 31, x + side * 135, y - 58)
      g.stroke()
    }
    rect(x, 483, 23, 3, ink)
    rect(x + 13, 486, 10, 3, '#fff4bc')
    glow(x + 18, 489, 32, '#ffbd6799')
  }
  for (const height of [409, 417, 426]) {
    g.beginPath()
    g.moveTo(37, height)
    g.quadraticCurveTo(185, height + 88, 318, height + 50)
    g.stroke()
  }
  return canvas
}
