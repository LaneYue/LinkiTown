import {structure} from './structure.js'
import {doorRainIsolation} from './entrance-audio.js'
import {houseConsole} from './house-console.js'
import {island} from './island.js'
import {signalWall} from './signal-wall.js'
import {press} from './pressing.js'
import {tracks} from './record-music.js'
import {createTransport} from './transport.js'
import {createListeningSession} from './session.js'

export function createShop(ctx) {
  const say = text => ctx.say?.(text)
  const transport = createTransport(tracks, {say,press})
  ctx.onDispose?.(transport.dispose)
  const listening = createListeningSession(transport, tracks, say)
  const spots=[[-2.87,2.77,-2.33,1.59],[2.87,2.77,-2.33,1.59],[0,2.8,-2.16,-2.3],[0,2.72,-4.75,1.36]]
  const envelope = structure(ctx,spots)
  const furniture = island(ctx, listening,spots)
  ctx.lighting?.floorShadow?.(.013,[-3.58,-5.75,3.58,2.1])
  const master = houseConsole(ctx, transport, tracks)
  const archive = signalWall(ctx, listening, tracks)
  let isolation = 0
  let hasRoomAudio = false
  let idle = false
  if (ctx.state) ctx.state.playback = transport.state

  return {
    update(frame) {
      const {inside, player, muted} = frame
      const leaving = transport.state.inside && !inside
      const playback = transport.update(inside, muted)
      if (leaving) listening.reset()

      envelope(frame)
      const doors = envelope.opening()
      if (ctx.state) ctx.state.doorOpening = doors
      isolation = inside ? doorRainIsolation(player, doors) : 0
      // The optional view and weather hooks ship together. On v1 hosts use
      // the existing quiet bus only once both doors are fully shut.
      hasRoomAudio = 'view' in frame
      if (idle && !inside) return
      idle = !inside

      master(playback)
      const local = listening.snapshot()
      if (ctx.state) ctx.state.listening = local
      furniture({...frame, ...local, archivePickupPoint:archive.pickupPoint,
        track:playback.track, privatePlaying:playback.privatePlaying})
      archive({...frame, heldSource:local.heldSource, headphones:local.wallHeadphones,
        track:playback.track, playing:playback.playing, position:playback.position})
    },
    get quiet() {
      return transport.state.inside && (transport.state.headphones || (!hasRoomAudio && isolation === 1))
    },
    get rainIsolation() {return isolation},
    dispose:transport.dispose
  }
}
