import {SIGNPOST_HUBS} from '../city/signposts.js'
import {TIERS} from '../city/town-plan.js'

function formatElev(y) {
  return y > 0 ? '+' + y.toFixed(1) + 'm' : y.toFixed(1) + 'm'
}

export function createSignpostDialog(pauseInput, onTravel) {
  if (typeof document === 'undefined') {
    return {open: () => false, close: () => false, dispose() {}}
  }
  const css = document.createElement('style')
  css.textContent = `
    .town-signpost-dialog{box-sizing:border-box;margin:auto;padding:0;width:min(440px,94vw);max-width:94vw;border-radius:18px;border:1px solid #b6cbff45;background:#0b152df2;color:#e7efff;box-shadow:0 20px 64px #020714cc;font:14px/1.5 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;overflow:hidden}
    .town-signpost-dialog[open]{display:flex;flex-direction:column}
    .town-signpost-dialog::backdrop{background:#050b1ba6;backdrop-filter:blur(4px)}
    .town-signpost-dialog header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;background:#122244;border-bottom:1px solid #b6cbff24}
    .town-signpost-dialog h2{font-size:17px;font-weight:700;color:#ffe0a8;letter-spacing:.03em}
    .town-signpost-dialog .close{width:34px;height:34px;border:0;border-radius:9px;background:#ffffff14;color:#dce7ff;font-size:20px;line-height:1;cursor:pointer}
    .town-signpost-dialog .close:hover{background:#ffffff29}
    .town-signpost-dialog .body{display:grid;gap:10px;padding:15px 18px 18px}
    .town-signpost-dialog .here{margin:0 0 2px;font-size:13px;color:#a9bee6}
    .town-signpost-dialog .hub-card{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:13px;border:1px solid #9db7f028;background:#13213fd9;text-align:left}
    .town-signpost-dialog .hub-card.current{border-color:#ffd69855;background:#1b2b4ed9}
    .town-signpost-dialog .hub-info{display:grid;gap:3px;min-width:0}
    .town-signpost-dialog .hub-title{display:flex;align-items:center;gap:7px;font-weight:650;color:#f5f8ff;font-size:15px}
    .town-signpost-dialog .tier-pill{display:inline-block;padding:1px 7px;border-radius:6px;font:700 11px/18px Consolas,monospace;background:#243963;color:#9fd8ff}
    .town-signpost-dialog .hub-desc{font-size:12px;color:#9cb2db}
    .town-signpost-dialog .go-btn{flex-shrink:0;min-height:36px;padding:6px 13px;border:0;border-radius:9px;background:#ffe0a8;color:#1b2135;font:inherit;font-weight:700;font-size:13px;cursor:pointer}
    .town-signpost-dialog .go-btn:hover:not(:disabled){background:#ffebc4}
    .town-signpost-dialog .go-btn:disabled{background:#233356;color:#9bb0d6;cursor:default}
    .town-signpost-dialog button:focus-visible{outline:2px solid #ffe0a8;outline-offset:2px}
  `
  document.head.append(css)
  const dialog = document.createElement('dialog')
  dialog.className = 'town-signpost-dialog'
  dialog.setAttribute('aria-labelledby', 'town-signpost-title')
  document.body.append(dialog)

  let resume = null

  function close() {
    if (!dialog.open) return false
    dialog.close()
    dialog.replaceChildren()
    const release = resume
    resume = null
    release?.()
    return true
  }

  dialog.addEventListener('cancel', event => {
    event.preventDefault()
    close()
  })
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const r = dialog.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) {
      close()
    }
  })

  function el(tag, className, ...children) {
    const node = document.createElement(tag)
    if (className) node.className = className
    node.append(...children)
    return node
  }

  function open(currentHub) {
    if (dialog.open || !currentHub) return false
    const hereTier = TIERS[currentHub.tier] ?? TIERS.main
    const title = el('h2', '', '街区案内板 · 跨片区快传')
    title.id = 'town-signpost-title'
    const closeBtn = el('button', 'close', '×')
    closeBtn.type = 'button'
    closeBtn.setAttribute('aria-label', '关闭街区案内板')
    closeBtn.addEventListener('click', () => close())
    const header = el('header', '', title, closeBtn)

    const body = el('div', 'body',
      el('p', 'here', `当前位置：${currentHub.name}（${hereTier.code} · ${formatElev(currentHub.elevation)}）`)
    )

    for (const hub of SIGNPOST_HUBS) {
      const isCurrent = hub.id === currentHub.id
      const tier = TIERS[hub.tier] ?? TIERS.main
      const pill = el('span', 'tier-pill', `${tier.code} ${formatElev(hub.elevation)}`)
      const info = el('div', 'hub-info',
        el('div', 'hub-title', hub.name, pill),
        el('div', 'hub-desc', hub.desc)
      )
      const btn = el('button', 'go-btn', isCurrent ? '当前位置' : '前往快传')
      btn.type = 'button'
      btn.disabled = isCurrent
      if (!isCurrent) {
        btn.addEventListener('click', () => {
          close()
          onTravel?.(hub.id)
        })
      }
      body.append(el('div', isCurrent ? 'hub-card current' : 'hub-card', info, btn))
    }

    resume = pauseInput?.() ?? null
    try {
      dialog.append(header, body)
      dialog.showModal()
    } catch (error) {
      dialog.replaceChildren()
      resume?.()
      resume = null
      throw error
    }
    return true
  }

  function dispose() {
    close()
    dialog.remove()
    css.remove()
  }

  return {open, close, dispose}
}
