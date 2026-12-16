import test from 'node:test'
import assert from 'node:assert/strict'
import {readMenu} from '../src/city/dining.js'
import {groupTabletItems} from '../src/city/dining-tablet.js'

test('平板同组名的热菜和饮品分别展示，保留自取和可点单饮品',()=>{
  const base={group:'本店推荐',priceJPY:650,image:'data:image/png;base64,YWJj'}
  const menu=readMenu({layout:'tablet',onConfirm:()=>true,items:[
    {...base,id:'soda',label:'汽水'},
    {...base,id:'noodles',label:'辣椒炒肉拌面',variant:'拌面'},
    {...base,id:'shochu',label:'日式烧酒',orderable:true},
    {...base,id:'rice',label:'辣椒炒肉饭',variant:'饭'}
  ]})
  const tabs=groupTabletItems(menu.items)
  const dishes=tabs['热菜'].get(base.group),drinks=tabs['饮品'].get(base.group)
  assert.deepEqual(dishes.map(m=>m.id),['noodles','rice'])
  assert.deepEqual(drinks.map(m=>[m.id,m.orderable]),[['soda',false],['shochu',true]])
})
