export type Clock = () => Temporal.Instant;

export const systemClock: Clock = () => Temporal.Now.instant();
