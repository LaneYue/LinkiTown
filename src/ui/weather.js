import {gamePresets} from '../render/environment.js'
import {weatherIcon, weatherSkyline} from './art.js'
import {button, el} from './panels.js'

export function setupWeather(environment, pause, select) {
  const menu = el('dialog', 'weather-menu')
  menu.setAttribute('aria-label', '切换天气')
  let resume
  const trigger = button('', event => {
    // Pointer users need Space for flying. Keep focus for keyboard activation.
    if (event.detail) trigger.blur()
    resume = pause()
    menu.showModal()
    trigger.setAttribute('aria-expanded', 'true')
    menu.querySelector('[aria-pressed="true"]').focus()
  }, 'weather-toggle')
  trigger.setAttribute('aria-haspopup', 'dialog')
  trigger.setAttribute('aria-expanded', 'false')
  menu.addEventListener('close', () => {
    trigger.setAttribute('aria-expanded', 'false')
    resume()
  })
  menu.addEventListener('click', event => {
    if (event.target === menu) menu.close()
  })
  // The phone already owns input while open. Its picker stays inside that dialog.
  const clock = el('time', '')
  const name = el('strong', '')
  const icon = el('span', 'weather-symbol')
  const summary = el('summary', '', weatherSkyline(), icon,
    el('span', 'weather-copy', name, el('small', '', '游戏时间 ', clock)))
  const choices = el('div', 'weather-options')
  const widget = el('details', 'weather-widget', summary, choices)
  function collapse() {
    widget.open = false
    summary.focus()
  }
  widget.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !widget.open) return
    event.preventDefault()
    event.stopPropagation()
    collapse()
  })

  function sync() {
    const {id, profile} = environment
    trigger.replaceChildren(weatherIcon(id), '天气', el('span', '', profile.label), '▾')
    widget.dataset.sky = id
    name.textContent = profile.label
    icon.replaceChildren(weatherIcon(id))
    summary.setAttribute('aria-label', '切换天气，当前' + profile.label)
    for (const list of [menu, choices]) {
      for (const option of list.children) option.setAttribute('aria-pressed', String(option.dataset.weather === id))
    }
  }
  function populate(list, close) {
    for (const [id, {label}] of Object.entries(gamePresets)) {
      const option = button(label, () => {
        if (id !== environment.id) {
          select(id)
          sync()
        }
        close()
      })
      option.dataset.weather = id
      option.prepend(weatherIcon(id))
      list.append(option)
    }
  }
  populate(menu, () => menu.close())
  populate(choices, collapse)
  sync()
  return {trigger, menu, widget, clock}
}
