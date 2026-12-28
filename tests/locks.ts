type Action = () => Promise<unknown>;
type Options = { signal?: AbortSignal; steal?: boolean };
type Waiting = { action: Action; resolve: (value: unknown) => void; reject: (error: unknown) => void };

/** The part of the Web Locks API that Min uses, which jsdom does not have. Locks with different names are independent. */
export function createLocks() {
  const holders = new Map<string, Waiting>();
  const queues = new Map<string, Waiting[]>();

  function grant(name: string, next: Waiting | undefined) {
    if (!next) return void holders.delete(name);
    holders.set(name, next);
    const release = () => {
      // A holder whose lock was stolen has nothing to pass on.
      if (holders.get(name) === next) grant(name, queues.get(name)?.shift());
    };
    void Promise.resolve().then(next.action).then(next.resolve, next.reject).finally(release);
  }

  return {
    request(name: string, ...rest: [Action] | [Options, Action]) {
      const [options, action] = rest.length === 1 ? [{} as Options, rest[0]] : rest;
      return new Promise((resolve, reject) => {
        const request = { action, resolve, reject };
        const holder = holders.get(name);
        if (options.steal) {
          holder?.reject(new DOMException("The lock was stolen", "AbortError"));
          return grant(name, request);
        }
        if (!holder) return grant(name, request);
        const queue = queues.get(name) ?? [];
        queues.set(name, [...queue, request]);
        options.signal?.addEventListener("abort", () => {
          const waiting = queues.get(name) ?? [];
          if (!waiting.includes(request)) return;
          queues.set(
            name,
            waiting.filter((other) => other !== request),
          );
          reject(options.signal?.reason);
        });
      });
    },
  };
}
