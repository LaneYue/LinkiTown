// One real second per game minute. A suspended session catches up at most one game day.
const dayLength = 1440
export const initialMinute = 21 * 60
const two = number => String(number).padStart(2, '0')

function start(wall) {
  const today = new Date(wall)
  const epoch = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())
  return {wall, epoch, minute: initialMinute}
}

function at(epoch, minute) {
  const days = Math.floor(minute / dayLength)
  const hour = Math.floor(minute / 60) % 24
  const date = new Date(epoch + days * 86400000).toISOString().slice(0, 10)
  return Object.freeze({
    day: days + 1, date, hour, minute: minute % 60,
    text: two(hour) + ':' + two(minute % 60)
  })
}

function elapsed(clock, wall) {
  return Math.max(0, Math.floor((wall - clock.wall) / 1000))
}

export function createTownTime({now, emit, onHour}) {
  let saved, displayed = start(now()), current = at(displayed.epoch, displayed.minute)
  const schedules = new Set()

  // Clock and business state move in the same storage transaction. Only the
  // committed copy may advance the display or notify an extension.
  function prepare(data) {
    const wall = now()
    const clock = data.clock ??= start(wall)
    const changed = new Set()
    function advance(minutes) {
      const previous = clock.minute
      clock.minute += minutes
      for (let hour = Math.floor(previous / 60) + 1; hour * 60 <= clock.minute; hour++) {
        onHour(data, at(clock.epoch, hour * 60), changed)
      }
      return at(clock.epoch, clock.minute)
    }
    const passed = elapsed(clock, wall)
    clock.wall += passed * 1000
    advance(Math.min(passed, dayLength))
    return {
      advance,
      commit() {
        observe(clock)
        for (const shopId of changed) emit('businessChanged', {shopId, action: 'hour'})
      }
    }
  }

  function show(clock) {
    const previous = displayed.minute
    if (previous === clock.minute && clock.epoch === displayed.epoch) return
    displayed = {...clock}
    current = at(clock.epoch, clock.minute)
    for (let minute = previous + 1; minute <= clock.minute; minute++) {
      if (minute % dayLength === 0) emit('newDay', at(clock.epoch, minute))
      for (const event of [...schedules]) {
        if (event.minute !== minute % dayLength || !schedules.has(event)) continue
        const report = error => console.error('定时回调失败', event.owner, error)
        try { Promise.resolve(event.run(at(clock.epoch, minute))).catch(report) }
        catch (error) { report(error) }
      }
    }
    emit('minute', current)
  }

  function observe(clock) {
    if (!clock || (saved && clock.minute < saved.minute)) return
    // On restart, historic hours have already settled. Don't replay notifications.
    if (!saved) {
      current = at(clock.epoch, clock.minute)
      displayed = {...clock}
      emit('minute', current)
    } else if (clock.minute >= displayed.minute) show(clock)
    saved = {...clock}
  }
  function tick(sync) {
    if (!saved) return sync()
    const minute = saved.minute + Math.min(elapsed(saved, now()), dayLength)
    if (Math.floor(minute / 60) > Math.floor(saved.minute / 60)) return sync()
    if (minute > displayed.minute) show({...saved, minute})
  }
  function bind(owner) {
    return {
      now: () => current,
      seconds() {
        if (!saved) return displayed.minute * 60
        const sinceSave = Math.max(0, (now() - saved.wall) / 1000)
        return ((saved.minute + Math.min(sinceSave, dayLength)) % dayLength) * 60
      },
      schedule(text, run) {
        owner.checkLive()
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(text) || typeof run !== 'function') {
          throw Error('请使用 24 小时制 HH:MM 和回调函数')
        }
        const [hour, minute] = text.split(':').map(Number)
        const event = {minute: hour * 60 + minute, run, owner: owner.id}
        const cancel = () => schedules.delete(event)
        schedules.add(event)
        owner.onDispose(cancel)
        return cancel
      }
    }
  }
  return {prepare, observe, tick, bind}
}
