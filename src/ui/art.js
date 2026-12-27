// These paths are bundled artwork. Extension-provided names remain plain text.
function drawing(viewBox, paths) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', viewBox)
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = paths
  return svg
}

const cloud = 'M6 15a4 4 0 1 1 .6-8 6 6 0 0 1 11.5 1.3A3.4 3.4 0 1 1 18 15Z'
const weatherPaths = {
  classic: cloud + ' M7 18l-2 4m7-4-2 4m7-4-2 4',
  day: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19',
  night: 'M20.8 14.3A9 9 0 0 1 9.7 3.2 9 9 0 1 0 20.8 14.3Z M17 3v5m-2.5-2.5h5',
  after: cloud + ' M4 19h8m3 0h5M9 22h7',
  rain: cloud + ' M8 18v1m4 1v2m4-4v1'
}

export function weatherIcon(id) {
  return drawing('0 0 24 24', `<path d="${weatherPaths[id]}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`)
}

export function weatherSkyline() {
  const sky = drawing('0 0 184 94', `
    <circle cx="90" cy="34" r="21" fill="#fff2bc" opacity=".14"/>
    <circle cx="90" cy="34" r="13" fill="#fff1bb"/>
    <path d="M22 30h52m-29 4h35m13 6h51m-32 3h54" stroke="#fff" opacity=".4" stroke-width="2"/>
    <path fill="#fff" d="M33 14h2v2h-2zM59 22h1v1h-1zM103 9h1v1h-1zM116 21h2v2h-2zM68 9h2v2h-2z"/>
    <path d="M0 54L29 42 56 57 74 52 92 60 137 39 184 52V94H0Z" fill="#303970" opacity=".45"/>
    <path d="M0 66L40 56 69 65 112 53 140 62 184 48V94H0Z" fill="#242e5d" opacity=".7"/>
    <path d="M0 71H22V55H41V73H52V65H59V60H81V78H94V68H108V74L134 59 159 71V52H184V94H0Z" fill="#18294c"/>
    <path d="M63 66h6m3 0h5m-14 6h5m32 2h5m15 3h7m3 0h7m3 0h7m19-16h8m-8 7h5" stroke="#ffd28c" stroke-width="4"/>
    <path d="M0 90H184M0 85H184M17 85v5m24-5v5m24-5v5m24-5v5m24-5v5m24-5v5m24-5v5" stroke="#101e37" stroke-width="2"/>
    <g fill="none" stroke="#152441">
      <path d="M131 16v65m-10-58h20m-19 5h16" stroke-width="2.5"/>
      <path d="M4 7Q65 50 131 23L184 2M0 9Q64 58 131 28L184 9M131 27q26 20 53 13"/>
    </g>
    <path class="showers" d="M25 17l-4 10m36-17-4 10m31 0-3 8m39 1-5 11m27-32-3 8m28 21-4 10M40 39l-4 10m33-5-3 8m37 4-3 8m48-10-3 8m-87 4-3 8m39 3-3 8m78-11-4 10" stroke="#daeaff" stroke-width="1.2"/>
  `)
  sky.setAttribute('preserveAspectRatio', 'xMaxYMax meet')
  return sky
}

export function indicators() {
  return drawing('0 0 65 14', `
    <g fill="currentColor">
      <rect x="0" y="8" width="3" height="5" rx="1"/><rect x="4.5" y="6" width="3" height="7" rx="1"/>
      <rect x="9" y="3" width="3" height="10" rx="1"/><rect x="13.5" y="1" width="3" height="12" rx="1"/>
      <path d="M21 4 Q29 -3 37 4 L35.3 6 Q29 .6 22.7 6 Z M24 7 Q29 2.5 34 7 L32.2 9 Q29 6.2 25.8 9 Z M27 10 Q29 8 31 10 L29 13 Z"/>
      <rect x="41" y="1.6" width="21" height="11" rx="3" fill="none" stroke="currentColor" opacity=".65"/>
      <rect x="42.5" y="3" width="18" height="8" rx="1.8"/><path d="M63 5 Q66 7 63 9Z" opacity=".65"/>
    </g>`)
}

const icons = {
  bag: `<path d="M25 17V12Q25 8 29 8H35Q39 8 39 12V17" fill="none" stroke="white" stroke-width="3.5"/>
    <rect x="14" y="14" width="36" height="40" rx="11" fill="white"/>
    <path d="M18 35H46V44Q46 50 40 50H24Q18 50 18 44Z" fill="#10bba1"/>
    <path d="M23 35V40M28 24H36" stroke="#0e8d82" stroke-width="3" stroke-linecap="round"/> `,
  wallet: `<rect x="8" y="12" width="48" height="42" rx="8" fill="#0c0e12"/>
    <rect x="11" y="16" width="42" height="28" rx="4" fill="#ffab40"/>
    <rect x="11" y="22" width="42" height="26" rx="4" fill="#fa5872"/>
    <rect x="11" y="28" width="42" height="22" rx="4" fill="#53d7b4"/>
    <rect x="11" y="34" width="42" height="17" rx="4" fill="#51afff"/>
    <path d="M8 39H24 Q32 49 40 39H56V47Q56 55 48 55H16Q8 55 8 47Z" fill="#24242b"/>`,
  profile: `<circle cx="32" cy="22" r="11"/><path d="M11 50C11 31 53 31 53 50Q32 62 11 50Z"/>`,
  assets: `<path d="M6 31L29 10Q32 7 35 10L58 31Q60 34 56 34H51V51Q51 55 47 55H17Q13 55 13 51V34H8Q4 34 6 31Z"/>
    <path fill="#ff8a10" d="M21 48V32L32 22L43 32V48H36V38H28V48Z"/>`,
  neighbors: `<path d="M52 29C61 34 60 47 53 50L55 56L46 53C38 55 30 53 27 48C40 48 51 40 52 29Z" opacity=".85"/>
    <path d="M6 27a21 17 0 1 1 42 0C48 38 36 46 22 43L11 48L14 40Q6 35 6 27Z"/>
    <g fill="#19bc58"><circle cx="18" cy="27" r="2.4"/><circle cx="27" cy="27" r="2.4"/><circle cx="36" cy="27" r="2.4"/></g>`,
  quests: `<path d="M26 16H53M26 32H53M26 48H53" fill="none" stroke="#bdc3cb" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="15" cy="16" r="6" fill="#3688fe"/><circle cx="15" cy="32" r="6" fill="#ff9026"/><circle cx="15" cy="48" r="6" fill="#fa4974"/>
    <path d="M12 16L14 18L18 14M12 32L14 34L18 30" fill="none" stroke="white" stroke-width="1.8"/>`,
  places: `<path d="M0 0H30L16 34L0 38Z" fill="#79d679"/><path d="M64 19L39 28L50 64H64Z" fill="#66c6ff"/>
    <path d="M1 37L64 17M22 0L41 64" stroke="white" stroke-width="9"/>
    <path d="M22 0L41 64" stroke="#ffbf3c" stroke-width="5"/>
    <circle cx="32" cy="34" r="19" fill="#187bfa" stroke="white" stroke-width="2.5"/>
    <path d="M32 20L42 46L32 40L22 46Z"/>`,
  extra: '<path d="M32 7Q36 28 57 32Q36 36 32 57Q28 36 7 32Q28 28 32 7Z"/>',
  portrait: `<circle cx="32" cy="32" r="32" fill="currentColor"/><path d="M10 51V33C10 3 54 3 54 33V51Z" fill="#59333e"/>
    <ellipse cx="32" cy="38" rx="18" ry="17" fill="#ffdbba"/><path d="M12 35Q28 31 32 23Q39 31 52 33L46 17H20Z" fill="#59333e"/>
    <path d="M8 23Q32 -3 56 23Q32 20 8 23Z" fill="#d84738"/><path d="M28 14H36V19H28Z"/>
    <g fill="#452d38"><ellipse cx="25" cy="37" rx="2" ry="2.7"/><ellipse cx="39" cy="37" rx="2" ry="2.7"/></g>
    <path d="M28 44Q32 48 36 44" fill="none" stroke="#aa5a44" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M14 54Q32 49 50 54Q32 73 14 54Z" fill="#218787"/>`
}

export function symbol(key, tint) {
  const id = Object.hasOwn(icons, key) ? key : 'extra'
  const svg = drawing('0 0 64 64', icons[id])
  svg.classList.add('symbol', id)
  if (tint) svg.style.color = tint
  return svg
}

export function rings(stats) {
  const svg = drawing('0 0 100 100', '')
  stats.forEach(({value, max}, i) => {
    const track = document.createElementNS(svg.namespaceURI, 'circle')
    for (const [key, val] of Object.entries({cx: 50, cy: 50, r: 43 - i * 13, pathLength: 100})) {
      track.setAttribute(key, val)
    }
    track.style.stroke = 'var(--ring' + i + ')'
    const fill = track.cloneNode()
    track.setAttribute('opacity', '.22')
    fill.setAttribute('stroke-dasharray', 100 * value / max + ' 100')
    svg.append(track, fill)
  })
  return svg
}
