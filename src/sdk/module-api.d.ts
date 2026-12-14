export type Component = Record<string, unknown>
export type EntitySnapshot = {id: string, components: Record<string, Component>}
export type Frame = {time: number, dt: number}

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
    on<T>(key: string, listener: (data: T) => void): () => void
    emit(name: string, data?: unknown): void
  }
  services: {
    provide(name: string, version: number, api: object): string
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
