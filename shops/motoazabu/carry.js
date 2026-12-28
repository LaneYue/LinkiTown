// R5–R7 single ownership for residence props. No second hand controller,
// globals, cross-shop mutation or duplicated beverage records.
import * as T from 'three'

export function createHomeCarry(ctx){
  let current=null
  const spots=new Map(),placed=new Map()
  const status=item=>current===item?'held':placed.has(item)?'placed':'free'
  function take(item){
    if(!item||!item.model?.isObject3D||typeof item.use!=='function'||typeof item.label!=='string'||current||placed.has(item))return false
    current=item
    if(item.tableModel)item.tableModel.visible=false
    item.onTaken?.()
    return true
  }
  function release(item){
    if(current!==item)return false
    current=null;item.onReleased?.();return true
  }
  function createDrinkSpot({id,x,y,z,radius=.105,label='杯垫'}){
    if(typeof id!=='string'||spots.has(id)||![x,y,z,radius].every(Number.isFinite)||radius<=0)throw Error('invalid or duplicate residence drink spot')
    const root=ctx.root,material=ctx.material?.({surface:'wood',color:0x805c3e,roughness:.82})??new T.MeshBasicMaterial({color:0x805c3e})
    const disk=new T.Mesh(new T.CylinderGeometry(radius,radius*.98,.013,28),material)
    disk.name='drink-spot-'+id;disk.position.set(x,y+.008,z);root.add(disk)
    const rimMat=new T.MeshBasicMaterial({color:0xb18a63}),rim=new T.Mesh(new T.TorusGeometry(radius*.86,.0017,5,30),rimMat)
    rim.rotation.x=-Math.PI/2;rim.position.set(0,.007,0);disk.add(rim)
    const spot={id,x,y,z,label,mesh:disk,item:null}
    spots.set(id,spot)
    // Aim at the actual coaster OR the actual cup currently occupying it;
    // map the visible cup surfaces back to one target, as the Shop API
    // expects one Mesh. No invisible remote target or duplicate cup.
    const native=disk.raycast
    disk.raycast=function(ray,hits){
      native.call(this,ray,hits)
      const cup=spot.item?.tableModel
      if(!cup?.visible)return
      const start=hits.length
      cup.traverse(o=>{if(o.isMesh&&o.visible)o.raycast(ray,hits)})
      for(let i=start;i<hits.length;i++)hits[i].object=this
    }
    function place(){
      if(current){
        if(current.kind!=='drink'||!current.tableModel?.isObject3D){ctx.say('先放回手里的物品，再放杯子。');return false}
        if(spot.item){ctx.say('这里已经有一杯，请先端走。');return false}
        const item=current
        current=null;spot.item=item;placed.set(item,spot)
        if(item.tableModel.parent!==root)root.add(item.tableModel)
        item.tableModel.position.set(x,y+.017,z)
        item.tableModel.visible=true
        item.onPlaced?.(spot.id)
        ctx.say('把'+(item.title??item.label.replace(/^喝/,''))+'放在'+label+'。再点击可端起。')
        return true
      }
      if(!spot.item){ctx.say('空杯垫，可以从厨房或和室带来饮品。');return false}
      const item=spot.item
      spot.item=null;placed.delete(item)
      if(!take(item)){spot.item=item;placed.set(item,spot);return false}
      ctx.say('端起了'+(item.title??item.label.replace(/^喝/,''))+'。')
      return true
    }
    ctx.interact(disk,place,2.8)
    return spot
  }
  return {
    get current(){return current},
    get heldItem(){return current},
    take,release,status,
    isHeld:item=>current===item,
    contains:item=>status(item)!=='free',
    createDrinkSpot,
    getSpot:id=>spots.get(id)??null
  }
}
