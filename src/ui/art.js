// The little shopfronts are drawn at half resolution, like a handheld display.
export function nightStreet() {
  const canvas = document.createElement('canvas')
  canvas.width = 180
  canvas.height = 94
  canvas.className = 'night-street'
  canvas.setAttribute('aria-hidden', 'true')
  const g = canvas.getContext('2d')
  function rect(x, y, w, h, color) {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  const sky = g.createLinearGradient(0, 0, 0, 94)
  sky.addColorStop(0, '#202f59')
  sky.addColorStop(.6, '#735c89')
  sky.addColorStop(1, '#203356')
  rect(0, 0, 180, 94, sky)
  for (let i = 1; i < 85; i++) rect((i * 71) % 180, i * i % 65, 1, 1, '#c8d9fc77')
  const glow = g.createRadialGradient(136, 22, 6, 136, 22, 31)
  glow.addColorStop(0, '#ffcf876b')
  glow.addColorStop(1, '#f6bea500')
  rect(100, 0, 80, 56, glow)
  for (let y = -10; y <= 10; y++) {
    const x = Math.round(Math.sqrt(108 - y * y))
    rect(136 - x, 22 + y, x * 2, 1, '#fff3bc')
  }
  for (let i = 0; i < 17; i++) {
    const x = i * 11, y = 24 + (i * 29) % 19
    rect(x, y, 10, 40, '#38456b')
    rect(x + 2, y - 3, 5, 3, '#38456b')
    for (let n = 0; n < 6; n++) {
      rect(x + 1 + n % 3 * 3, y + 2 + Math.floor(n / 3) * 4, 1, 2, n === i % 6 ? '#ffc587' : '#546491')
    }
  }
  rect(0, 69, 180, 25, '#25395b')
  for (const [x, y, width, color] of [[-2, 38, 64, '#57b5ac'], [67, 45, 55, '#e99572'], [128, 41, 54, '#7f98bd']]) {
    rect(x, y, width, 70 - y, '#101d39')
    rect(x + 2, y + 2, width - 4, 4, color)
    rect(x - 1, y + 7, width + 2, 2, '#ffd399')
    for (let j = 4; j < width - 7; j += 9) {
      const light = j % 2 ? '#ffcb89' : '#f9a269'
      rect(x + j, y + 11, 7, 54 - y, light)
      rect(x + j, y + 14, 7, 1, '#855961')
      rect(x + j + 2, 67, 4, 1, color)
      for (let n = 0; n < 5; n++) {
        rect(x + j + (n * j % 4), 73 + n * 4, 4 + n, 1, light + (n < 2 ? '80' : '39'))
      }
    }
  }
  for (const x of [14, 64, 125, 167]) {
    rect(x, 30, 2, 43, '#101932')
    rect(x - 1, 33, 7, 2, '#131c3a')
    rect(x + 3, 35, 4, 2, '#fff1b0')
    rect(x - 3, 69, 8, 4, '#0d1930')
  }
  for (let x = 0; x < 180; x++) {
    const offset = ((x - 14 + 50) % 50) - 25
    rect(x, 33 - Math.round(offset * offset / 110), 1, 1, '#1d2441')
    if (x % 28 < 14) rect(x, 82, 1, 1, '#8295b3')
  }
  return canvas
}

// Small, original two-tone symbols share the street's outline and window light.
const sprites = {
  bag: [
    '    ####    ', '   ##  ##   ', '  ##++++##  ', ' #++++++++# ',
    ' #+######+# ', ' #++*++*++# ', '##++++++++##', '#+########+#',
    '#+#**++**#+#', '#+#++**++#+#', ' #++++++++# ', '  ########  '
  ],
  wallet: [
    '       ##   ', '     ##*#   ', '   ##***#   ', ' ##*****### ',
    '#++++++++++#', '#+##########', '#+++++######', '#+++++#***+#',
    '#+++++#*#+*#', '#+++++######', '#++++++++++#', ' ########## '
  ],
  profile: [
    '  ##    ##  ', ' #++#  #++# ', ' #+*####*+# ', ' #++++++++# ',
    '#++++++++++#', '#++#++++#++#', '#++#++++#++#', '#++++**++++#',
    '#++**##**++#', ' #++****++# ', '  ##++++##  ', '    ####    '
  ],
  assets: [
    '     ##     ', '    #++# ## ', '   #++++### ', '  #++++++## ',
    ' #++++++*+# ', '#++++++***+#', '############', ' #**#++#**# ',
    ' #**#++#**# ', ' #++#+*#++# ', ' #++#++#++# ', ' ########## '
  ],
  extra: [
    '     ##     ', '    #++#    ', '    #++#    ', '   #++++#   ',
    ' ##++++++## ', '#++++**++++#', '#++++**++++#', ' ##++++++## ',
    '   #++++#   ', '    #++#    ', '    #++#    ', '     ##     '
  ]
}

export function symbol(key) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 12
  canvas.className = 'symbol'
  canvas.setAttribute('aria-hidden', 'true')
  const g = canvas.getContext('2d')
  const colors = {bag:'#82d6c2', wallet:'#ffbf70', profile:'#f39579', assets:'#a8baff'}
  const palette = {'#': '#0d1930', '*': '#fff2c1', '+': colors[key] ?? '#93cdee'}
  const rows = sprites[key] ?? sprites.extra
  rows.forEach((row, y) => [...row].forEach((cell, x) => {
    if (cell !== ' ') {
      g.fillStyle = palette[cell]
      g.fillRect(x, y, 1, 1)
    }
  }))
  return canvas
}
