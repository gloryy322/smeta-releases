export function validateBlockOrder<T extends string>(raw: unknown, defaults: readonly T[]): T[]
export function loadStoredBlockOrder<T extends string>(storageKey: string, defaults: readonly T[]): T[]
export function saveStoredBlockOrder<T extends string>(storageKey: string, order: readonly T[]): void
