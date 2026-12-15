import test from 'node:test'
import assert from 'node:assert/strict'
import {createRuntime} from '../src/core/runtime.js'
import {createStorage, createMemoryBackend} from '../src/runtime/storage/index.js'
import {tradingModule} from '../src/modules/trading.js'

test('昵称与属性按档案保存，扩展只能登记自己的属性，卸载后失效', async t => {
  const backend = createMemoryBackend()
  function open(profile) {
    const result = {}
    const runtime = createRuntime([
      tradingModule({shops: [], storage: createStorage({profile, backend})}),
      {id: 'town:phone', requires: ['economy'], setup(ctx) {
        result.edit = data => ctx.commands.execute('economy:editProfile', data)
      }},
      {id: 'garden', requires: ['economy'], setup(ctx) {
        result.player = ctx.services.get('economy:player', 1)
        result.skill = result.player.registerAttribute('skill', {label: '园艺', max: 5})
        result.commands = ctx.commands
      }}
    ])
    t.after(runtime.dispose)
    return {...result, close: runtime.dispose}
  }
  const a = open('a')
  assert.equal(a.skill.id, 'garden:skill')
  assert.equal(await a.skill.adjust(12), 5)
  await a.edit({nickname: '星野', badge: 'leaf'})
  await assert.rejects(a.edit({nickname: '  '}), /昵称/)
  await assert.rejects(a.commands.execute('economy:editProfile', {nickname: 'x'}), /角色面板/)
  a.close()
  await assert.rejects(a.skill.adjust(-1), /卸载/)
  const restored = open('a')
  const player = await restored.player.getProfile()
  assert.equal(player.nickname, '星野')
  assert.equal(player.badge, 'leaf')
  assert.equal(await restored.player.getAttribute('garden:skill'), 5)
  assert.equal(await restored.skill.adjust(-10), 0)
  assert.equal((await open('b').player.getProfile()).nickname, 'b')
})
