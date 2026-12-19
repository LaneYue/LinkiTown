import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {mountSelfServe} from './self-serve.js'

function station(){
  const root=new T.Group(),targets=new Map(),messages=[]
  // Exercise local pose calculations with a host-transformed lot.
  root.position.set(16,.159,16);root.rotation.y=Math.PI
  const sts=mountSelfServe({root,
    interact(m,callback){
      assert(m.isMesh&&!targets.has(m.name))
      for(let n=m;n;n=n.parent)assert(n.visible)
      targets.set(m.name,callback)
    },say:text=>messages.push(text)})
  const player=new T.Vector3()
  const go=(x,y,z)=>player.set(x,y,z)
  const find=name=>root.getObjectByName('sonder-'+name)
  const use=name=>targets.get('sonder-'+name)()
  const step=(n=1,inside=true)=>{
    for(let i=0;i<n;i++)sts.update({dt:.05,player:inside?player:null,inside})
  }
  return {go,find,use,step,messages,sts}
}

test('the two taps separate a paper cup, fill it under the spout and stow it after a drink',()=>{
  const {go,find,use,step,messages,sts}=station()
  for(const [id,pos] of [['',[3.47,.012,-4.2]],['-2',[-4.16,3.06,-2.04]]]){
    go(...pos);step()
    const cup=find('cup'+id).parent,first=cup.position.clone()
    const stream=find('stream'+id),fill=find('fill'+id)
    use('water'+id);step(6)
    assert(cup.position.y>first.y+.1&&!stream.visible)
    step(17)
    assert(Math.abs(cup.position.x-stream.position.x)<.001&&Math.abs(cup.position.z-stream.position.z)<.001)
    const firstVolume=fill.scale.y
    assert(stream.visible&&fill.visible)
    step(12)
    assert(fill.scale.y>firstVolume&&stream.visible)
    step(12)
    assert(!stream.visible&&fill.scale.y>.08)
    use('cup'+id);step(13)
    assert.equal(cup.parent,sts.heldItem.model)
    go(5,0,4);step(20,false)
    assert.equal(cup.parent,sts.heldItem.model)
    const full=fill.scale.y
    for(let i=1;i<=3;i++){
      sts.heldItem.use();sts.heldItem.use();step(21,false)
      if(i<3)assert.ok(Math.abs(fill.scale.y-full*(3-i)/3)<.001)
    }
    assert.equal(sts.heldItem,null)
    assert(!fill.visible&&cup.position.distanceTo(first)<.0001)
    assert.match(messages.at(-1),/喝完/)
  }
})

test('one nozzle at a time: the spiral grows, can be eaten and resets on leaving',()=>{
  const {go,find,use,step,messages,sts}=station()
  go(1.32,.012,-4.98);step()
  for(const id of ['original','strawberry']){
    const own=find('cone-'+id).parent,other=find('cone-'+(id==='original'?'strawberry':'original')).parent
    const strand=find('swirl-'+id).geometry
    assert(!own.visible&&!other.visible)
    use('soft-'+id);step(19)
    const early=strand.drawRange.count
    assert(early>0&&own.visible&&!other.visible)
    use('soft-'+id);step(12)
    assert(strand.drawRange.count>early)
    step(28)
    assert.equal(strand.drawRange.count,strand.index.count)
    use((id==='original'?'cone-':'swirl-')+id);step(14)
    assert.equal(own.parent,sts.heldItem.model)
    go(-5,3.06,-1.86);step(22)
    go(0,0,6);step(40,false)
    assert.match(sts.heldItem.label,/3\/3/)
    for(let i=1;i<=3;i++){
      sts.heldItem.use();step(21,false)
      assert.equal(strand.drawRange.count,strand.index.count*(3-i)/3)
    }
    assert.equal(sts.heldItem,null)
    go(1.32,.012,-4.98);step()
    assert(!own.visible&&!other.visible)
    assert.match(messages.at(-1),/蛋筒/)
  }
  use('soft-original');step(20);step(1,false)
  assert(!find('cone-original').parent.visible)
  go(3.47,.012,-4.2);step();use('stack');step(26)
  assert(find('stream').visible)
  step(1,false)
  assert(!find('stream').visible&&!find('fill').visible)
})
