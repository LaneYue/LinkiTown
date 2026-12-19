import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {structure} from './structure.js';

test('record shop inner entrance has two moving leaves and no flanking walls or fixed panes', () => {
  const root=new T.Group(), blockers=[];
  const update=structure({root,cuboid(...args){blockers.push(args)}});
  const lanterns=[], leaves=[], meshes=[];
  root.traverse(item=>{
    if (item.name.startsWith('Inner acoustic door /')) leaves.push(item);
    if (item.name.startsWith('Outer rain door /')) lanterns.push(item);
    if (item.isMesh) meshes.push(item);
  });
  assert.equal(leaves.length,2);
  assert.equal(lanterns.length,2);
  assert.ok(!root.getObjectByName('Inner sound-lock fixed sidelights'));
  assert.ok(!root.getObjectByName('Inner sound-lock jambs, pockets and seals'));
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,1),0,.31);
  function scanSide(expected,columns){
    root.updateMatrixWorld(true);
    for(const x of columns)for(const y of [.18,.44,1,1.4,1.92,2.34]){
      ray.ray.origin.set(x,y,.58);
      const hit=ray.intersectObjects(meshes,false)[0];
      assert.equal(!!hit,expected,`x=${x}, y=${y}, hit=${hit?.object.name}`);
    }
  }
  const emptySides=[-1.89,-1.66,-1.40,-1.17,1.17,1.40,1.66,1.89];
  const center=[-.88,-.48,-.12,.12,.48,.88];
  scanSide(false,emptySides);
  scanSide(true,center);
  assert.ok(!blockers.some(([x,y,z,w,h,d])=>Math.abs(z-.79)<.04 && Math.abs(x)>1.10 && w>.35 && h>1));
  for(let i=0;i<25;i++)update({dt:.02,player:{x:0,z:1.36}});
  scanSide(false,center);
  assert.ok(leaves[0].position.x < -1.48 && leaves[1].position.x > 1.48);
  for(let i=0;i<75;i++)update({dt:.02,player:{x:0,z:-2.6}});
  scanSide(false,emptySides);
  scanSide(true,center);
});
