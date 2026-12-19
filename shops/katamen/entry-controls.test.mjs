import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {structure} from './structure.js'

test('the same floor UV field and elevation continue through both door lines',()=>{
  const root=new T.Group();
  structure({root,cuboid(){}});
  root.updateMatrixWorld(true);
  const floor=root.getObjectByName('Sound-lock and polished floor')
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,2);
  let base;
  for(const [x,z] of [[.31,-1.23],[.31,.69],[.31,.89],[.31,1.37],[.31,2.10],[.31,2.205],[-2.71,1.37],[2.89,2.19]]){
    ray.ray.origin.set(x,1,z)
    const [hit]=ray.intersectObject(floor,false)
    assert.ok(hit,'continuous floor beneath '+[x,z])
    assert.ok(Math.abs(hit.point.y-.009)<1e-7);
    const offset=hit.uv.clone().sub(new T.Vector2(x*4.7/7.198,-z*5.49/7.988));
    if(!base)base=offset;
    assert.ok(offset.distanceTo(base)<1e-6,'plain linear shared UV through both thresholds')
  }
});

test('both thresholds use independent automatic sensing without any interactable plate',()=>{
  const root=new T.Group(), interactions=[];
  const tick=structure({root,cuboid(){},interact(...args){interactions.push(args)}});
  const names=[];
  root.traverse(object=>names.push(object.name));
  assert.equal(names.some(name=>/^katamen-door-.*switch/.test(name)),false);
  assert.deepEqual(interactions,[]);
  const advance=(seconds,x,z,fps=120)=>{
    for(let f=0;f<Math.round(seconds*fps);f++){
      tick({dt:1/fps,player:x===null?null:{x,z}});
    }
    return tick.opening();
  };
  for(const fps of [15,30,60,144]){
    assert.deepEqual(advance(1.25,0,3.45,fps),{outer:0,inner:0});
    assert.deepEqual(advance(.32,0,2.55,fps),{outer:1,inner:0});
    assert.deepEqual(advance(.32,0,1.49,fps),{outer:1,inner:1});
    assert.deepEqual(advance(1.25,0,.11,fps),{outer:0,inner:1});
    assert.deepEqual(advance(.25,2.4,1.49,fps),{outer:0,inner:1},'hold before closing');
    assert.deepEqual(advance(1.1,2.4,1.49,fps),{outer:0,inner:0});
    const f=advance(.125,0,.60,fps).inner;
    assert.ok(f>0 && f<1);
    const right=root.getObjectByName('Inner acoustic door / right slider');
    const left=root.getObjectByName('Inner acoustic door / left slider');
    assert.ok(Math.abs(right.position.x-(.4935+1.012*f))<1e-10);
    assert.ok(Math.abs(left.position.x+right.position.x)<1e-10);
    assert.deepEqual(advance(3,0,.79,fps),{outer:0,inner:1},'threshold stays open while occupied');
  }
});
