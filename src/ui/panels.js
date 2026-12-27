import {indicators} from './art.js'
import {wallpaper} from './wallpaper.js'

export const yen = value => '¥' + value.toLocaleString('en-US')

export function el(tag, className, ...children) {
  const node = document.createElement(tag)
  node.className = className
  node.append(...children)
  return node
}

export function button(label, action, style = '') {
  const node = el('button', style, label)
  node.type = 'button'
  node.addEventListener('click', action)
  return node
}

export function line(label, value) {
  return el('div', 'line', el('span', '', label), el('strong', '', String(value)))
}

// Extensions describe text and actions. Only the host mounts DOM and owns focus.
function externalRenderer(app) {
  return async view => {
    const page = await app.open()
    const body = el('div', 'sheet')
    if (page.text) body.append(el('p', '', String(page.text)))
    for (const row of page.rows ?? []) body.append(line(String(row.label), row.value))
    for (const action of page.actions ?? []) {
      body.append(button(String(action.label), () => view.run(action.run), 'primary'))
    }
    return body
  }
}

export function createPanels(ctx, input, weather) {
  const apps = new Map()
  let current, paramsShown, resume, generation = 0, busy = false
  const trigger = button('手机', () => open(), 'phone-launch')
  trigger.hidden = true
  trigger.title = '打开手机 (P)'
  trigger.append(el('kbd', '', 'P'))
  const clock = el('time', '')
  const date = el('span', 'today')
  const statusBar = el('div', 'status-bar', clock, el('span', 'island'), indicators())
  const back = button('主屏', () => open(), 'nav-icon back')
  back.setAttribute('aria-label', '回到手机主页')
  const close = button('×', dismiss, 'nav-icon close')
  close.setAttribute('aria-label', '关闭手机')
  const title = el('h2', '')
  title.id = 'phone-title'
  const header = el('header', '', back, title, date, close)
  // Refresh the account and apps without detaching the focused weather picker.
  const page = el('div', 'phone-page')
  const screen = el('section', 'screen', page)
  if (weather) screen.prepend(weather.widget)
  const status = el('p', 'notice')
  status.setAttribute('role', 'status')
  const goHome = () => current ? open() : dismiss()
  const homeBar = button('', event => {
    if (!event.detail) goHome()
  }, 'home-bar')
  homeBar.title = '轻点或上滑'
  const dialog = el('dialog', 'handset', wallpaper(), statusBar, header, screen, status, homeBar)
  dialog.setAttribute('aria-labelledby', title.id)
  document.body.append(dialog)

  let swipeStart
  homeBar.addEventListener('pointerdown', event => {
    swipeStart = event.clientY
    homeBar.setPointerCapture(event.pointerId)
  })
  homeBar.addEventListener('pointerup', event => {
    if (event.button === 0 && event.clientY - swipeStart < 12) goHome()
    swipeStart = undefined
  })

  function dismiss() {
    generation++
    if (weather) weather.widget.open = false
    dialog.close()
    resume?.()
    resume = undefined
    current = undefined
  }
  function escape() {
    if (weather?.widget.open) weather.collapse()
    else dismiss()
  }
  dialog.addEventListener('cancel', event => {
    event.preventDefault()
    escape()
  })
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape' || (event.code === 'KeyP' && !event.repeat &&
        !event.ctrlKey && !event.metaKey && !event.target.matches('input, textarea, select'))) {
      event.preventDefault()
      event.stopPropagation()
      if (event.key === 'Escape') escape()
      else dismiss()
    }
  })
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dismiss()
  })
  ctx.onDispose(() => {
    dismiss()
    dialog.remove()
    trigger.remove()
  })

  function launcher(view) {
    const grid = el('div', 'apps')
    for (const [id, app] of apps) {
      if (id) grid.append(button(app.name, () => view.open(id)))
    }
    return grid
  }
  async function open(id = '', params = {}, message = '', keepScroll = false) {
    if (!apps.size || busy) return
    const app = apps.get(id) ?? {name: '月见坂', render: launcher}
    const version = ++generation
    current = id
    paramsShown = params
    const scroll = keepScroll ? screen.scrollTop : 0
    status.textContent = message
    title.textContent = app.name
    dialog.classList.toggle('launcher', !id)
    if (weather && id) weather.widget.open = false
    homeBar.setAttribute('aria-label', id ? '返回主屏' : '收起手机')
    if (!dialog.open) {
      resume = input.pauseForDialog()
      dialog.showModal()
      dialog.focus({preventScroll: true})
    }
    const active = () => dialog.open && generation === version
    async function run(task, success = '', next = params) {
      if (busy || !active()) return
      busy = true
      dialog.setAttribute('aria-busy', 'true')
      status.textContent = ''
      try {
        const result = await task()
        if (active()) {
          busy = false
          const text = typeof success === 'function' ? success(result) : success
          await open(id, next, text, true)
        }
      } catch (error) {
        if (active()) status.textContent = error.message
      } finally {
        busy = false
        dialog.removeAttribute('aria-busy')
      }
    }
    try {
      const body = await app.render({open, run, params, apps, active})
      if (!active()) return
      page.replaceChildren(body)
      screen.scrollTop = scroll
    } catch (error) {
      if (active()) page.replaceChildren(el('p', 'sheet', error.message))
    }
  }
  function register(owner, id, app) {
    if (apps.has(id)) throw Error('应用已注册 ' + id)
    apps.set(id, app)
    trigger.hidden = false
    owner.onDispose(() => {
      apps.delete(id)
      trigger.hidden = apps.size === 0
      if (current === id || !apps.size) dismiss()
      else if (current === '') open()
    })
  }
  function bind(owner) {
    return {registerApp(app) {
      owner.checkLive()
      if (!/^[a-z][a-z0-9-]*$/.test(app.id) || !app.name?.trim() || typeof app.open !== 'function') {
        throw Error('应用需要本地 ID、名称和打开函数')
      }
      const id = owner.id + ':' + app.id
      register(owner, id, {name: app.name, render: externalRenderer(app)})
      return id
    }}
  }
  async function refreshShop(shopId = paramsShown?.shopId) {
    if (current !== 'assets' || !shopId || paramsShown.shopId !== shopId || busy) return
    const params = paramsShown
    const fields = Array.from(screen.querySelectorAll('input'))
    const focused = document.activeElement
    await open(current, params, '', true)
    if (current !== 'assets' || paramsShown !== params) return
    // Preserve in-progress price and quantity edits across live report updates.
    for (const input of screen.querySelectorAll('input')) {
      const previous = fields.find(field => field.name === input.name)
      if (!previous) continue
      if (previous.value !== previous.defaultValue) input.value = previous.value
      if (previous === focused) input.focus({preventScroll: true})
    }
  }
  function refresh(...ids) {
    if (ids.includes(current)) return open(current, paramsShown, '', true)
  }
  return {trigger, clock, weatherClock: weather?.clock, date, open, dismiss, register, bind, refresh, refreshShop}
}
