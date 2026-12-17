export type Component = Record<string, unknown>
export type EntitySnapshot = {id: string, components: Record<string, Component>}
export type Frame = Readonly<{time: number, dt: number, rain: number}>
export interface PlayerProfile {
  id: string
  profile: string
  nickname: string
  badge: 'moon' | 'star' | 'leaf' | 'rain'
  attributes: {id: string, label: string, min: number, max: number, value: number}[]
}
export interface PlayerService {
  getProfile(): Promise<PlayerProfile>
  getAttribute(key: string): Promise<number | undefined>
  registerAttribute(name: string, spec: {label: string, min?: number, max?: number, initial?: number}):
    {id: string, adjust(delta: number): Promise<number>}
}
export interface ItemSlot {
  id: string
  itemId: string
  quantity: number
  properties?: Record<string, unknown>
}
export interface ItemDefinition {
  name: string
  category?: string
  stackSize?: number
  properties?: Record<string, unknown>
  effects?: Record<string, number>
  onUse?(item: ItemSlot, player: PlayerProfile): {
    effects?: Record<string, number>, consume?: boolean, properties?: Record<string, unknown>
  } | null
}
export interface InventoryService {
  list(): Promise<Array<{
    id: string, name: string, ownerId: string, capacity: number, accepts: string[]
    slots: Array<ItemSlot & {name: string, category: string, limit: number, usable: boolean, effects: Record<string, number>}>
  }>>
  registerContainer(name: string, options: {name: string, capacity?: number, accepts?: string[]}): string
}
export interface AssetService {
  list(): Promise<{
    home: {id: string, name: string, ownerId: string, capacity: number, furniture: ItemSlot[]}
    businesses: Array<{id: string, name: string, price: number, resale: number, ownerBps: number,
      ownerId: string | null, owned: boolean, delegated: boolean}>
    furniture: Array<{id: string, name: string, price: number}>
    balance: number
  }>
}
export interface BusinessReport {
  name: string
  open: boolean
  delegated: boolean
  sales: number
  turnover: number
  grossProfit: number
  cost: number
  purchases: number
  pending: number
  collected: number
  reserve: number
  products: Array<{sku: string, name: string, price: number, maxPrice: number, cost: number, stock: number}>
  lastDay?: {day: number, turnover: number, cost: number, share: number}
}
export interface WorldTime {
  day: number
  date: string
  hour: number
  minute: number
  text: string
}
export interface TimeService {
  now(): Readonly<WorldTime>
  seconds(): number
  schedule(time: string, run: (time: Readonly<WorldTime>) => void): () => void
}
export interface Errand {
  id: string
  title: string
  request: string
  thanks?: string
  shopId: string
  itemId: string
  reward: number
  affinity: number
}
export interface ResidentDefinition {
  name: string
  role: string
  coat?: string
  offset?: number
  schedule: Array<{hour: number, shopId: string}>
  dialogue: {hello: string, friend?: string, gift?: string, meet?: string}
  favorites?: string[]
  meetingPlaces?: string[]
  quests?: Errand[]
}
export interface MeetingPlace {id: string, name: string}
export interface ResidentSnapshot {
  id: string
  name: string
  role: string
  coat: string
  offset: number
  place: MeetingPlace
  nearby: boolean
  affinity: number
  friendAt: number
  greeting: string
  greeted: boolean
  gifted: boolean
  met: boolean
  schedule: Array<{hour: number, place: MeetingPlace}>
  gifts: Array<{id: string, itemId: string, name: string, quantity: number, favorite: boolean}>
  meetingPlaces: MeetingPlace[]
  appointment: null | {
    id: string, shopId: string, place: MeetingPlace, start: number, end: number,
    status: 'waiting' | 'here' | 'met', met: boolean
  }
  quests: Array<Errand & {
    source: MeetingPlace, itemName: string, count: number, status: 'available' | 'active' | 'done'
  }>
}
export interface ResidentService {
  register(name: string, definition: ResidentDefinition): string
  list(): Promise<ResidentSnapshot[]>
}
export type ResidentReceipt = {requestId: string, actor: string, id: string, day: number} & (
  | {action: 'accept', questId: string}
  | {action: 'deliver', questId: string, itemId: string, gain: number, message: string,
      title: string, delta: number, balance: number}
  | {action: 'greet', gain: number, message: string}
  | {action: 'meet', inviteId: string, gain: number, message: string}
  | {action: 'gift', itemId: string, gain: number, message: string}
  | {action: 'invite', shopId: string, inviteId: string}
  | {action: 'cancel', inviteId: string}
)
export interface PurchaseReceipt {
  requestId: string
  actor: string
  shopId: string
  items: {itemId: string, name: string, price: number, quantity: number}[]
  total: number
  balance: number
  ownerId: string | null
  share: number
}

/** 注册传短名，引用传完整的「模块 ID:短名」。 */
export interface ModuleContext {
  readonly id: string
  onDispose(cleanup: () => void): void
  components: {
    define(name: string, defaults: Component): string
  }
  entities: {
    create(name: string, components: Record<string, Component>): string
    query(...keys: string[]): EntitySnapshot[]
    patch(id: string, key: string, changes: Component): void
    destroy(id: string): void
  }
  commands: {
    handle<T, R>(name: string, handler: (payload: T, caller: {source: string}) => R | Promise<R>): string
    execute<R = unknown>(key: string, payload?: unknown): Promise<R>
  }
  events: {
    on(key: 'economy:purchased', listener: (receipt: PurchaseReceipt) => void): () => void
    on(key: 'economy:residentsChanged', listener: (change: {id: string}) => void): () => void
    on(key: 'economy:residentChanged', listener: (receipt: ResidentReceipt) => void): () => void
    on(key: 'economy:minute' | 'economy:newDay', listener: (time: WorldTime) => void): () => void
    on<T>(key: string, listener: (data: T) => void): () => void
    emit(name: string, data?: unknown): void
  }
  services: {
    provide(name: string, version: number, api: object): string
    provideScoped(name: string, version: number, bind: (owner: Pick<ModuleContext, 'id' | 'onDispose'> & {checkLive(): void}) => object): string
    get(key: 'economy:player', version: 1): PlayerService
    get(key: 'economy:items', version: 1): {define(name: string, definition: ItemDefinition): string}
    get(key: 'economy:inventory', version: 1): InventoryService
    get(key: 'economy:assets', version: 1): AssetService
    get(key: 'economy:business', version: 1): {
      report(shopId: string): Promise<BusinessReport>
      quote(shopId: string, sku: string): Promise<{name: string, price: number, stock: number | null, open: boolean}>
    }
    get(key: 'town:ui:apps', version: 1): AppService
    get(key: 'economy:time', version: 1): TimeService
    get(key: 'economy:residents', version: 1): ResidentService
    get(key: 'economy:account', version: 1): {
      read(): Promise<{balance: number, items: Record<string, number>}>
      statement(): Promise<{balance: number, transactions: Array<{title: string, delta: number, balance: number}>}>
    }
    get<T = unknown>(key: string, version: number): T
  }
}

export interface TownModule {
  id: string
  requires?: string[]
  setup(ctx: ModuleContext): void | {
    update?(frame: Frame): void
    dispose?(): void
  }
}

export interface AppService {
  registerApp(app: {
    id: string
    name: string
    open(): AppPage | Promise<AppPage>
  }): string
}
export interface AppPage {
  text?: string
  rows?: {label: string, value: string | number}[]
  actions?: {label: string, run(): void | Promise<void>}[]
}
