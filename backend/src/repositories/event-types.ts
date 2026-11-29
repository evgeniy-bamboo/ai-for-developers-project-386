import type { EventType, EventTypeData } from "../domain/event-types.ts";

export interface EventTypeRepository {
  /** In any order; the use cases sort. */
  list(): Promise<EventType[]>;
  get(id: string): Promise<EventType | undefined>;
  /** Makes the id. */
  create(data: EventTypeData): Promise<EventType>;
  /** `false` if no Event type has this id. */
  update(eventType: EventType): Promise<boolean>;
  /** `false` if no Event type has this id. */
  delete(id: string): Promise<boolean>;
}

/** Keeps Event types in memory: they are lost on restart. */
export function makeEventTypeRepository(): EventTypeRepository {
  const byId = new Map<string, EventType>();

  return {
    async list() {
      return [...byId.values()].map((eventType) => ({ ...eventType }));
    },
    async get(id) {
      const eventType = byId.get(id);
      return eventType && { ...eventType };
    },
    async create(data) {
      const eventType = { ...data, id: crypto.randomUUID() };
      byId.set(eventType.id, eventType);
      return { ...eventType };
    },
    async update(eventType) {
      if (!byId.has(eventType.id)) return false;
      byId.set(eventType.id, { ...eventType });
      return true;
    },
    async delete(id) {
      return byId.delete(id);
    },
  };
}
