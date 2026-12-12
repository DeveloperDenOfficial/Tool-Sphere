export abstract class QueueProvider {
  abstract enqueue(jobName: string, payload: Record<string, unknown>, singletonKey?: string): Promise<string | null>;
}
