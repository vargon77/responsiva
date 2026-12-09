export interface IdempotencyStore {
  tryAcquire(messageSid: string): Promise<boolean>;
}