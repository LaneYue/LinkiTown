import type { ColorRepresentation, Group, Mesh, Object3D, Vector3 } from 'three'
import type { PurchaseReceipt } from '../sdk/module-api'

/** 以米为单位。Y 向上，正 Z 面向街道。 */
export interface ShopMeta {
  readonly apiVersion: 1
  readonly id: string
  readonly lot: number
  readonly name: string
  readonly author: string
  readonly indoor: readonly [minX: number, minZ: number, maxX: number, maxZ: number]
}

export interface ShopMenu {
  title?:string
  note?:string
  items:readonly {
    id:string
    group:string
    label:string
    detail?:string
    image:string
    priceJPY:number
  }[]
  capacity?():number
  onConfirm(cart:{id:string,quantity:number}[]):boolean|void
  onPay?():boolean
}

export interface ShopContext {
  readonly meta: ShopMeta
  readonly root: Group
  /** 当前会话中只有本店使用。只存可序列化的数据。 */
  readonly state: Record<string, unknown>
  readonly storage: {
    readonly profile: string
    registerMigration<From,To>(key:string, from:number, migrate:(previous:From)=>To): void
    read<Data>(key:string, version:number): Promise<Data | undefined>
    transact<Data,Result>(key:string, version:number, change:(previous:Data|undefined)=>{data:Data,result:Result}): Promise<Result>
  }
  readonly signal: AbortSignal
  onDispose(cleanup:()=>void): void
  loadModel(key:string,loader:(signal:AbortSignal)=>Object3D|Promise<Object3D>,parent?:Object3D): Promise<Object3D|null>
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:ColorRepresentation,
      options?:{solid?:boolean,opacity?:number,outline?:boolean,yaw?:number}): Mesh
  sign(text:string,x:number,y:number,z:number,w:number,h:number,
       options?:{bg?:string,fg?:string,yaw?:number}): Mesh
  block(x:number,z:number,w:number,d:number): void
  interact(mesh:Mesh,callback:()=>void,range?:number): void
  /** 绑定本店 offers.json 中的一项。独立预览可只提供 interact。 */
  sell?(mesh:Mesh,sku:string,onPurchase:(receipt:PurchaseReceipt)=>void,range?:number): void
  /** 在 interact 的同步回调中打开街区菜单。图片限内嵌 WebP、JPEG 或 PNG。 */
  openMenu?(config:ShopMenu):boolean
  /** 建店时注册室内门，返回切换函数。true 表示关门。 */
  gate?(x:number,z:number,w:number,d:number):(closed:boolean)=>boolean
  say(text:string): void
}

export interface ShopHooks {
  update?(frame: {time:number,dt:number,player:Vector3|null,inside:boolean}): void
  dispose?(): void
}

export type ShopFactory = (ctx:ShopContext)=> ShopHooks | void
