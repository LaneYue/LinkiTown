import type { BufferGeometry, ColorRepresentation, Group, InstancedMesh, IUniform, Material, Mesh, MeshBasicMaterial, Object3D, ShaderMaterial, Side, Texture, Vector3 } from 'three'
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

/** 公共建筑材质表面类型：八大标准材质类 + 通用涂装（paint）及常用别名。 */
export type ShopMaterialSurface =
  | 'stone' | 'wood' | 'lacquer' | 'metal' | 'glass' | 'fabric' | 'foliage' | 'emissive' | 'paint'
  | 'step' | 'concrete' | 'timber' | 'oak' | 'glaze' | 'ceramic' | 'iron' | 'steel' | 'brass' | 'chrome'
  | 'pane' | 'cloth' | 'canvas' | 'leaf' | 'flower' | 'plant' | 'bulb' | 'strip' | 'sign' | 'lightbox' | 'plaster'

/** 按材料可选启用的柔边 NPR 高光分段参数（P3-1）。 */
export interface ShopNprSpecularOptions {
  enabled?: boolean
  /** 分段主阈值（0–1），默认随材质预设。 */
  threshold?: number
  /** 分段柔边宽度（0.02–0.4），实际宽度自动叠加屏幕导数防闪烁。 */
  softness?: number
}

/** 公共建筑材质预设元数据（只读）。 */
export interface ShopMaterialPreset {
  readonly label: string
  readonly finishId: number
  readonly roughness: number
  readonly metalness: number
  readonly emissiveIntensity: number
  readonly opacity: number
  readonly transparent: boolean
  readonly depthWrite: boolean
  readonly wetResponse: number
  readonly translucency: number
  readonly grain: number
  readonly nprSpecular: boolean
  readonly nprThreshold: number
  readonly nprSoftness: number
  readonly castShadow: boolean
  readonly receiveShadow: boolean
}

/** 公共建筑受光材质参数（用于 `ctx.material()` 或 `ctx.box()` 受光模式）。 */
export interface ShopMaterialOptions {
  /** 材质表面预设，默认 `'paint'`。 */
  surface?: ShopMaterialSurface
  /** 固有色（Three.js 按 sRGB 解析至线性工作空间）。 */
  color?: ColorRepresentation
  /** 可选固有色贴图；默认按 `colorSpace` 配置颜色空间。 */
  map?: Texture | null
  /** 贴图颜色空间：`'srgb'`（默认，常规颜色/发光贴图）或 `'linear'`（线性数据贴图）。 */
  colorSpace?: 'srgb' | 'linear'
  /** 粗糙度覆盖值（0–1）。 */
  roughness?: number
  /** 金属度覆盖值（0–1）。 */
  metalness?: number
  /** 自发光颜色；`surface: 'emissive'` 时默认继承 `color`。 */
  emissive?: ColorRepresentation
  /** 自发光强度（非负数）。 */
  emissiveIntensity?: number
  /** 可选自发光贴图。 */
  emissiveMap?: Texture | null
  opacity?: number
  transparent?: boolean
  alphaTest?: number
  depthWrite?: boolean
  side?: Side
  doubleSided?: boolean
  /** 是否乘入几何体顶点固有色（默认 `false`，不叠加旧版预着色）。 */
  vertexColors?: boolean
  /** 潮湿表面粗糙度响应系数（0–1）。 */
  wetResponse?: number
  /** 植被/织物透光背光系数（0–1）。 */
  translucency?: number
  /** 程序化微纹理开关（传 `false` 或 `0` 关闭）。 */
  grain?: number | false
  /** 柔边 NPR 高光分段开关或参数（按材料独立控制）。 */
  nprSpecular?: boolean | ShopNprSpecularOptions
  /** 是否参与静态主光投影（透明、玻璃、发光面及动态物件默认 `false`）。 */
  castShadow?: boolean
  /** 是否接收静态主光阴影（玻璃与发光面默认 `false`）。 */
  receiveShadow?: boolean
  /** 标记为动态可移动物件（门扇、旋转件等），排除在静态阴影缓存之外。 */
  dynamic?: boolean
  fog?: boolean
  clipping?: boolean
}

export interface ShopBoxOptions extends ShopMaterialOptions {
  solid?: boolean
  outline?: boolean
  yaw?: number
  /** 显式启用公共受光材质（去除旧版 6 面顶点明暗预着色）。未传且无材质字段时完全保留旧版默认行为。 */
  lit?: boolean
  /** 直接传入通过 `ctx.material()` 或 `ctx.lighting.createShaderMaterial()` 创建的材质。 */
  material?: Material
}

export interface ShopSignOptions {
  bg?: string
  fg?: string
  yaw?: number
  /** 启用公共材质路径（默认按 `emissive` 保持灯箱文字清晰可读，也可改为 `paint` 等受光表面）。 */
  lit?: boolean
  surface?: ShopMaterialSurface
  emissiveIntensity?: number
  roughness?: number
  metalness?: number
  castShadow?: boolean
  receiveShadow?: boolean
  side?: Side
}

export interface ShopBatchBuilder {
  add(geometry: BufferGeometry): (
    x: number, y: number, z: number,
    w: number, h: number, d: number,
    rgb: ColorRepresentation,
    rx?: number, ry?: number, rz?: number,
    surface?: ShopMaterialSurface | number
  ) => void
  finish(): InstancedMesh[]
}

export interface ShopShadowOptions {
  cast?: boolean
  receive?: boolean
  /** 动态物件（门扇、移动部件）须传 `true`，避免固化在静态阴影图中。 */
  dynamic?: boolean
}

export interface ShopShaderMaterialOptions {
  uniforms?: Record<string, IUniform>
  defines?: Record<string, unknown>
  vertexShader: string
  fragmentShader: string
  /** 是否接收主光阴影（默认 `true`；低画质或无浮点支持时自动关闭且不绑定无效采样器）。 */
  receiveShadow?: boolean
  fog?: boolean
  clipping?: boolean
  transparent?: boolean
  depthWrite?: boolean
  depthTest?: boolean
  side?: Side
  forceSinglePass?: boolean
}

export type ShopFinish = 'stone' | 'step' | 'wood' | 'iron' | 'leaf' | 'flower' | 'bulb' | 'strip'
  | 'lacquer' | 'paint' | 'glass' | 'fabric' | 'bark'

/** 宿主向店铺暴露的只读共享光照与自定义 Shader 接入接口（P0-3）。 */
export interface ShopLighting {
  /** 是否接入共享光照。正式游戏的五种天气均启用，观察版的原版对照和旧宿主预览为 false。 */
  readonly active: boolean
  /** 当前渲染路径是否具备主光阴影深度图（低画质或缺少浮点扩展时为 `false`）。 */
  readonly shadows: boolean
  readonly preset: 'classic' | 'day' | 'night' | 'after' | 'rain'
  readonly daylight: number
  readonly rain: number
  readonly wetness: number
  readonly lamps: number
  readonly shadowEnabled: boolean
  readonly nprSpecular: boolean
  /** 世界空间主光单位方向 `[x, y, z]`（指向光源），只读快照。 */
  readonly sunDirection: readonly [number, number, number]
  /** 线性空间主光颜色 `[r, g, b]`，只读快照。 */
  readonly sunColor: readonly [number, number, number]
  /** 线性空间天空补光 `[r, g, b]`，只读快照。 */
  readonly skyLight: readonly [number, number, number]
  /** 线性空间地面反弹补光 `[r, g, b]`，只读快照。 */
  readonly groundBounce: readonly [number, number, number]
  /** 合批网格的 aFinish 编号。木纹换向时加 16。 */
  readonly finishes?: Readonly<Record<ShopFinish, number>>
  /** 首次绘制前为顶点着色材质添加表面细节。最多四盏铺位局部灯，强度正暖负冷。 */
  finish?<T extends MeshBasicMaterial>(material: T, kind: ShopFinish | 'mixed',
    lights?: readonly (readonly [x: number, y: number, z: number, power: number])[], crossGrain?: boolean): T
  /** 固定家具装配后，在指定楼层生成接触影。范围使用铺位局部米制坐标。 */
  floorShadow?(y: number, bounds: readonly [minX: number, minZ: number, maxX: number, maxZ: number]): Mesh
  /** 与公共材质一致的 GLSL 片段（坐标/法线变换、阴影采样、光照与线性输出）。 */
  readonly chunks: Readonly<{
    vertexPars: string
    vertexWorld: string
    vertexTail: string
    fragmentPars: string
    fragmentTail: string
  }>
  /** 创建接入共享只读光照与阴影的自定义 ShaderMaterial；宿主持有阴影资源，店铺仅只读消费。 */
  createShaderMaterial(options: ShopShaderMaterialOptions): ShaderMaterial
  /** 声明自定义网格或组的投射/接收与动态排除属性。 */
  markShadow<T extends Object3D>(object: T, options?: ShopShadowOptions): T
}

export interface ShopContext {
  readonly meta: ShopMeta
  readonly root: Group
  /** 实时只读天气，均为 0–1。与交易时钟独立，旧主机可缺省。 */
  readonly weather?: Readonly<{daylight:number, rain:number, wetness:number}>
  /** 只读共享光照参数与自定义 Shader 接入工具，旧主机可缺省。 */
  readonly lighting?: ShopLighting
  /** 八大公共建筑材质预设的只读默认参数表。 */
  readonly materials?: Readonly<Record<string, ShopMaterialPreset>>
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
  /** 创建公共 PBR/NPR 建筑受光材质供自建 Mesh 复用；兼容模式下自动回退为基础材质。 */
  material?(options?: ShopMaterialOptions): Material
  /** 创建公共多材质实例合批器，按几何合批并复用公共表面着色。 */
  batches?(options?: {parent?: Group, tags?: Map<ColorRepresentation, number>, casts?: boolean, receives?: boolean, transparent?: boolean, opacity?: number, side?: Side}): ShopBatchBuilder
  box(x:number,y:number,z:number,w:number,h:number,d:number,color:ColorRepresentation,
      options?:ShopBoxOptions): Mesh
  sign(text:string,x:number,y:number,z:number,w:number,h:number,
       options?:ShopSignOptions): Mesh
  priceTag?(offer:{id:string,name:string,price:number},x:number,y:number,z:number,w:number,h:number,
       options?:ShopSignOptions): Mesh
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
    /** 正式游戏按雨量累计的秒数。停雨时保持不变，观察版固定机位和旧宿主可缺省。 */
    rainTime?:number,
    view?:{eye:Readonly<Vector3>,direction:Readonly<Vector3>}|null}): void
  dispose?(): void
}

export type ShopFactory = (ctx:ShopContext)=> ShopHooks | void
