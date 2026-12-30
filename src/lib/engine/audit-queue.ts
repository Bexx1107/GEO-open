/**
 * Concurrency Limiter & Queue for GEO Audits.
 *
 * Ensures the VPS CPU and memory stay low and prevents hitting external AI provider
 * rate limits (OpenAI, Perplexity, Gemini, Firecrawl).
 */

interface QueueItem {
  id: string;
  clientId: string;
  role?: string;
  enqueuedAt: number;
  resolve: (release: () => void) => void;
  reject: (err: Error) => void;
  onStatusUpdate?: (position: number, totalQueued: number) => void;
}

export class AuditQueueManager {
  private activeCount = 0;
  private queue: QueueItem[] = [];
  private activeByClient = new Map<string, number>();

  get maxConcurrent(): number {
    const val = parseInt(process.env.MAX_CONCURRENT_AUDITS || '5', 10);
    return isNaN(val) || val < 1 ? 5 : val;
  }

  getMaxPerClient(role?: string): number {
    if (role === 'admin') {
      const adminVal = parseInt(process.env.MAX_ADMIN_AUDITS || '3', 10);
      return isNaN(adminVal) || adminVal < 1 ? 3 : adminVal;
    }
    const val = parseInt(process.env.MAX_PER_CLIENT_AUDITS || '1', 10);
    return isNaN(val) || val < 1 ? 1 : val;
  }

  get stats() {
    return {
      active: this.activeCount,
      queued: this.queue.length,
      maxConcurrent: this.maxConcurrent,
      maxPerClient: 1,
    };
  }

  /**
   * Acquire an execution slot.
   * If all concurrent slots are busy, waits in line and calls onStatusUpdate whenever position changes.
   */
  async acquire(
    clientId: string,
    opts: {
      role?: string;
      onStatusUpdate?: (position: number, totalQueued: number) => void;
      timeoutMs?: number;
      signal?: AbortSignal;
    } = {}
  ): Promise<() => void> {
    const timeoutMs = opts.timeoutMs ?? 300_000; // 5 minutes max queue wait
    const maxClientSlots = this.getMaxPerClient(opts.role);
    const clientActive = this.activeByClient.get(clientId) || 0;

    // 1. Can run immediately if client has an open slot, total server capacity isn't exceeded, and no one is waiting ahead
    if (clientActive < maxClientSlots && this.activeCount < this.maxConcurrent && this.queue.length === 0) {
      this.activeCount++;
      this.activeByClient.set(clientId, clientActive + 1);
      return () => this.releaseSlot(clientId, opts.role);
    }

    // 2. Prevent a single client from queueing more than 3 pending scans
    const clientQueuedCount = this.queue.filter((q) => q.clientId === clientId).length;
    if (clientQueuedCount >= 3) {
      throw new Error('V čakalni vrsti že imate 3 analize. Počakajte, da se zaključijo, preden dodate novo.');
    }

    // 3. Prevent global queue overflow
    if (this.queue.length >= 30) {
      throw new Error('Strežnik je trenutno polno zaseden z analizami drugih uporabnikov. Poskusite znova čez 1 minuto.');
    }

    // 4. Enqueue and wait
    return new Promise<() => void>((resolve, reject) => {
      const id = `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      let timer: NodeJS.Timeout | null = null;

      const item: QueueItem = {
        id,
        clientId,
        role: opts.role,
        enqueuedAt: Date.now(),
        resolve: (releaseFn) => {
          if (timer) clearTimeout(timer);
          resolve(releaseFn);
        },
        reject: (err) => {
          if (timer) clearTimeout(timer);
          reject(err);
        },
        onStatusUpdate: opts.onStatusUpdate,
      };

      if (opts.signal) {
        opts.signal.addEventListener('abort', () => {
          this.removeFromQueue(id);
          item.reject(new Error('Analiza prekinjena s strani uporabnika'));
        });
      }

      timer = setTimeout(() => {
        this.removeFromQueue(id);
        item.reject(new Error('Čas čakanja v čakalni vrsti je potekel. Poskusite znova.'));
      }, timeoutMs);

      this.queue.push(item);
      this.notifyQueue();
    });
  }

  private releaseSlot(clientId: string, role?: string) {
    this.activeCount = Math.max(0, this.activeCount - 1);
    const clientActive = this.activeByClient.get(clientId) || 0;
    if (clientActive <= 1) {
      this.activeByClient.delete(clientId);
    } else {
      this.activeByClient.set(clientId, clientActive - 1);
    }

    this.processNext();
  }

  private removeFromQueue(id: string) {
    const idx = this.queue.findIndex((item) => item.id === id);
    if (idx !== -1) {
      this.queue.splice(idx, 1);
      this.notifyQueue();
    }
  }

  private processNext() {
    if (this.activeCount >= this.maxConcurrent || this.queue.length === 0) {
      return;
    }

    for (let i = 0; i < this.queue.length; i++) {
      const item = this.queue[i];
      const clientActive = this.activeByClient.get(item.clientId) || 0;
      const maxSlots = this.getMaxPerClient(item.role);
      if (clientActive < maxSlots) {
        this.queue.splice(i, 1);
        this.activeCount++;
        this.activeByClient.set(item.clientId, clientActive + 1);
        this.notifyQueue();
        item.resolve(() => this.releaseSlot(item.clientId, item.role));
        return;
      }
    }
  }

  private notifyQueue() {
    const total = this.queue.length;
    this.queue.forEach((item, index) => {
      try {
        item.onStatusUpdate?.(index + 1, total);
      } catch {
        // ignore callback error
      }
    });
  }
}

// Global singleton across Next.js dev reloads
const globalForAuditQueue = globalThis as unknown as { __auditQueue?: AuditQueueManager };
export const auditQueue = globalForAuditQueue.__auditQueue || new AuditQueueManager();
if (process.env.NODE_ENV !== 'production') globalForAuditQueue.__auditQueue = auditQueue;
