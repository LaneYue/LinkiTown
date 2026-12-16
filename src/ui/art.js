// These paths are bundled artwork. Extension-provided names remain plain text.
function drawing(viewBox, paths) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', viewBox)
  svg.setAttribute('aria-hidden', 'true')
  svg.innerHTML = paths
  return svg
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
