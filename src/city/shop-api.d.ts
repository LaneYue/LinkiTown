import type { ColorRepresentation, Group, Mesh, Object3D, Vector3 } from 'three'
import type { PurchaseReceipt } from '../sdk/module-api'

/** 以米为单位。Y 向上，正 Z 面向街道。 */
export interface ShopMeta {
  readonly apiVersion: 1
  readonly id: string
  readonly lot: number
  /** 世界网格坐标。向东 +X，向南 +Z。省略时为 (lot, 0)。 */
  readonly position?: Readonly<{x: number, z: number}>
  readonly facing?: 'north' | 'east' | 'south' | 'west'
  /** 具名城镇蓝图槽位 ID（如 hill-n2、main-n3、river-0），自动解析坐标、朝向、高程与限高。 */
  readonly slot?: string
  /** 铺位跨度，默认 [1, 1]；[2, 1] 沿店铺本地 +X 合并右侧相邻同层同向槽位，可用宽 X ∈ [-6, 22]。 */
  readonly span?: readonly [1 | 2, 1]
  /** 门前湿润人行道与路面的漫射溢色（CSS 十六进制色值，如 #ffb566）。 */
  readonly ambientGlow?: string
  /** 城镇蓝图分配的分区建筑限高（米）。 */
  readonly maxHeight?: number
  readonly name: string
  readonly author: string
  readonly indoor: readonly [minX: number, minZ: number, maxX: number, maxZ: number]
}

/** 仅在玩家点击平板结账的回调内同步提交一次，不能保存此函数。 */
export type MenuCharge = (lines:readonly {sku:string,quantity:number,quotedPrice:number}[])=>Promise<PurchaseReceipt>

export interface ShopMenu {
  title?:string
  note?:string
  layout?:'tablet'
  /** 可选柜台自取模式，使用传入的分组，不假定有主食、餐桌或冷柜。 */
  service?:'pickup'
  /** 自取平板在玩家确认支付前再次校验选择，钱包由城镇管理。 */
  complimentary?:string
  canOrder?(cart:{id:string,quantity:number}[],takeaway:boolean,extra?:boolean):boolean|Promise<boolean>
  /** 可拆卸的屏幕组件，只接受被点击屏幕网格的直接父组（不含底座或店铺根节点）。 */
  tabletDisplay?:Group
  seat?:number
  /** 餐桌总席数。大于 1 的平板按份数点单，capacity() 表示当前空余餐位。 */
  maxPlaces?:number
  /** 打开时本桌账单金额；只在平板布局中启用手机钱包。 */
  billJPY?:number
  /** 钱包付款必填。本店每张账单唯一，换座、重开、清账失败后重试均保持不变。 */
  billId?:string
  bill?():{
    /** 当前待付账单号，付款时必须与打开时的 billId 一致。 */
    billId?:string
    total:number
    canPay:boolean
    lines:readonly {label:string,quantity:number,total:number}[]
  }
  items:readonly {
    id:string
    group:string
    label:string
    detail?:string
    variant?:'拌面'|'饭'
    /** 柜台模式下同一槽位只能选择一种；省略时按商品 id 区分。 */
    pickupSlot?:string
    sku?:string
    /** 饮品为 true 时可下单送桌，其他饮品从冷柜自取。 */
    orderable?:boolean
    image:string
    priceJPY:number
  }[]
  capacity?():number
  /** 与菜位独立的可用饮品位。 */
  drinkCapacity?():number
  /** 自取堂食以 receipt.requestId 去重，确认交付后返回成功。失败时可用同一张收据重试。 */
  onConfirm(cart:{id:string,quantity:number}[],receipt?:PurchaseReceipt,takeaway?:boolean,extra?:boolean):boolean|void|Promise<boolean|void>
  /** 旧菜单继续使用无参虚拟结账；平板在成功扣款后才清空桌面。 */
  onPay?(charge?:MenuCharge):boolean|Promise<Pick<PurchaseReceipt,'total'|'balance'>>
}

export interface ShopContext {
  readonly meta: ShopMeta
  readonly root: Group
  /** 实验渲染提供的实时只读值，均为 0–1。与交易时钟独立，旧主机可缺省。 */
  readonly weather?: Readonly<{daylight:number, rain:number, wetness:number}>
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
  priceTag?(offer:{id:string,name:string,price:number},x:number,y:number,z:number,w:number,h:number,
       options?:{bg?:string,fg?:string,yaw?:number}): Mesh
  block(x:number,z:number,w:number,d:number): void
  /** 静态长方体，位置是本地中心点。默认遮挡视线。 */
  cuboid?(x:number,y:number,z:number,w:number,h:number,d:number,options?:{blocksSight?:boolean}):void
  /** 仅同步交互时可用。再次调用或移动时恢复站位，返回是否正在休息。 */
  rest?(eye:[number,number,number],lookAt:[number,number,number]):boolean
  /** 实时状态，可在交互前区分起身和坐卧请求被拒绝。 */
  readonly resting?:boolean
  interact(mesh:Mesh,callback:()=>void,range?:number): void
  /** 绑定本店 offers.json 中的一项。独立预览可只提供 interact。 */
  sell?(mesh:Mesh,sku:string,onPurchase:(receipt:PurchaseReceipt)=>void,range?:number): void
  /** 在 interact 的同步回调中打开街区菜单。图片限内嵌 WebP、JPEG 或 PNG。 */
  openMenu?(config:ShopMenu):boolean
  /** 店铺从自有存档恢复已落盘的堂食单后，核销同单号的街区待出餐凭单。 */
  confirmPickup?(requestId:string):Promise<boolean>
  /** 建店时注册室内门。传 true 关门，玩家与门重叠时拒绝关门并返回 false。 */
  gate?(x:number,z:number,w:number,d:number):(closed:boolean)=>boolean
  say(text:string): void
}

export interface ShopHooks {
  /** 暂时淡出街区总线，保留用户全局静音设置。 */
  readonly quiet?:boolean
  /** 当前铺位室内有效，0 为原声，1 完全隔绝街道雨声。 */
  readonly rainIsolation?:number
  /** 显示在第一人称视野里的物品，离开本铺位后仍可使用。多店时后拿的优先，放下后恢复上一件。 */
  readonly heldItem?:{model:Group,label:string,use():void}|null
  /** player 为角色脚底的铺位局部坐标，inside 按其 XZ 判定。坐卧只改变视角。 */
  update?(frame: {time:number,dt:number,muted?:boolean,player:Vector3|null,inside:boolean,resting?:boolean,
    view?:{eye:Readonly<Vector3>,direction:Readonly<Vector3>}|null}): void
  dispose?(): void
}

export type ShopFactory = (ctx:ShopContext)=> ShopHooks | void
