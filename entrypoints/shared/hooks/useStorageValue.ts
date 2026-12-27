import { isEqual } from "es-toolkit";
import { useState, useSyncExternalStore } from "react";
import { notifyError } from "~shared/lib/notify-error";

type StorageValue<T> = {
  getValue: () => Promise<T>;
  watch: (callback: (value: T) => void) => () => void;
};
type SharedValue<T> = {
  subscribe: (listener: () => void) => () => void;
  /** The latest saved value, or `initialValue` until one has arrived. */
  get: (initialValue: T) => T;
};

const sharedValues = new WeakMap<object, SharedValue<unknown>>();

/** The saved value, kept current. It is read and watched once per page, however many components use it. */
export function useStorageValue<T>(storageValue: StorageValue<T>, getInitialValue: () => T): T {
  const [initialValue] = useState(getInitialValue);
  const shared = getSharedValue(storageValue, initialValue);
  return useSyncExternalStore(shared.subscribe, () => shared.get(initialValue));
}

function getSharedValue<T>(storageValue: StorageValue<T>, initialValue: T): SharedValue<T> {
  const existing = sharedValues.get(storageValue) as SharedValue<T> | undefined;
  if (existing) return existing;
  const created = createSharedValue(storageValue, initialValue);
  sharedValues.set(storageValue, created as SharedValue<unknown>);
  return created;
}

function createSharedValue<T>(storageValue: StorageValue<T>, initialValue: T): SharedValue<T> {
  const listeners = new Set<() => void>();
  let value = initialValue;
  let hasArrived = false;
  let isCurrent = false;
  let pendingRead: Promise<T> | undefined;
  let unwatch: (() => void) | undefined;

  function receive(nextValue: T) {
    pendingRead = undefined;
    isCurrent = true;
    hasArrived = true;
    value = nextValue;
    for (const listener of listeners) listener();
  }

  function read() {
    const request = storageValue.getValue();
    pendingRead = request;
    // A newer value, or the last component leaving, clears `pendingRead` and makes this answer outdated.
    request.then(
      (nextValue) => {
        if (pendingRead !== request) return;
        // Keep the same object for an equal value, so components that already show it do not render again.
        // Change events skip this comparison: WXT sends them only for real changes, and a feed cache is large.
        receive(isEqual(value, nextValue) ? value : nextValue);
      },
      (error: unknown) => {
        if (pendingRead !== request) return;
        pendingRead = undefined;
        void notifyError(error);
      },
    );
  }

  return {
    get: (ownInitialValue) => (hasArrived ? value : ownInitialValue),
    subscribe(listener) {
      listeners.add(listener);
      unwatch ??= storageValue.watch(receive);
      // Also reads again when an earlier read failed.
      if (!isCurrent && !pendingRead) read();
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        unwatch?.();
        unwatch = undefined;
        // Changes are missed from here on, so the next component reads again.
        isCurrent = false;
        pendingRead = undefined;
      };
    },
  };
}
