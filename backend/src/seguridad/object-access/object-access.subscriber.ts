import { Injectable, Logger } from '@nestjs/common';
import { Observable, Subject, Subscriber as RxSubscriber } from 'rxjs';
import Redis from 'ioredis';
import { MessageEvent } from '@nestjs/common';

const KEEPALIVE_INTERVAL_MS = 30_000;

@Injectable()
export class ObjectAccessSubscriber {
  private readonly logger = new Logger(ObjectAccessSubscriber.name);
  private connections = new Map<string, Redis>();
  private refCounts = new Map<string, number>();
  private keepaliveTimers = new Map<string, ReturnType<typeof setInterval>>();

  // Canal local (sin Redis): permite notificar cambios dentro del mismo
  // proceso cuando REDIS_URL no está configurado.
  private readonly localSubjects = new Map<string, Subject<MessageEvent>>();

  constructor(private readonly redisFactory: () => Redis | null) {}

  getObservable(username: string): Observable<MessageEvent> {
    return new Observable<MessageEvent>((observer) => {
      const existing = this.connections.get(username);

      if (!existing) {
        const created = this.redisFactory();

        // No Redis available (REDIS_URL not set) — use an in-process subject
        // so access changes can still be pushed to open SSE connections.
        if (!created) {
          return this.subscribeLocal(username, observer);
        }

        this.connections.set(username, created);

        const channel = `access:changed:${username}`;
        void created.subscribe(channel);
      }

      const redis = this.connections.get(username);
      if (!redis) {
        return () => undefined;
      }

      // Increment ref count
      this.refCounts.set(username, (this.refCounts.get(username) ?? 0) + 1);

      // Listen for messages
      const messageHandler = (channel: string, message: string) => {
        if (channel !== `access:changed:${username}`) return;
        try {
          const data = JSON.parse(message) as Record<string, unknown>;
          observer.next({
            type: 'access:invalidated',
            data,
          });
        } catch {
          this.logger.warn(
            `Malformed message on channel ${channel}: ${message}`,
          );
        }
      };

      redis.on('message', messageHandler);

      // Start heartbeat
      const timer = setInterval(() => {
        observer.next({ type: '', data: '' });
      }, KEEPALIVE_INTERVAL_MS);
      this.keepaliveTimers.set(username, timer);

      // Teardown on unsubscribe
      return () => {
        clearInterval(timer);
        this.keepaliveTimers.delete(username);

        const count = (this.refCounts.get(username) ?? 1) - 1;
        this.refCounts.set(username, count);

        if (count <= 0) {
          redis.removeListener('message', messageHandler);
          void redis.unsubscribe(`access:changed:${username}`);
          void redis.quit();
          this.connections.delete(username);
          this.refCounts.delete(username);
        } else {
          redis.removeListener('message', messageHandler);
        }
      };
    });
  }

  /**
   * Emite una invalidación a los suscriptores locales del usuario.
   * Se usa como fallback cuando no hay Redis (una sola instancia).
   */
  notifyLocal(username: string, id_acceso: string | number): void {
    this.localSubjects.get(username)?.next({
      type: 'access:invalidated',
      data: { id_acceso },
    });
  }

  destroyAll(): void {
    for (const [username, redis] of this.connections) {
      const timer = this.keepaliveTimers.get(username);
      if (timer) clearInterval(timer);
      void redis.quit();
    }
    this.connections.clear();
    this.refCounts.clear();
    this.keepaliveTimers.clear();

    for (const subject of this.localSubjects.values()) {
      subject.complete();
    }
    this.localSubjects.clear();
  }

  private subscribeLocal(
    username: string,
    observer: RxSubscriber<MessageEvent>,
  ): () => void {
    let subject = this.localSubjects.get(username);
    if (!subject) {
      subject = new Subject<MessageEvent>();
      this.localSubjects.set(username, subject);
    }

    const subscription = subject.subscribe(observer);
    const timer = setInterval(() => {
      observer.next({ type: '', data: '' });
    }, KEEPALIVE_INTERVAL_MS);

    return () => {
      clearInterval(timer);
      subscription.unsubscribe();
      if (!subject?.observed) {
        this.localSubjects.delete(username);
      }
    };
  }
}
