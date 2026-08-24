import { useSyncExternalStore } from 'react';

let bandiSurfaceReady = false;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

function emit() {
  listeners.forEach((listener) => {
    listener();
  });
}

export function setAiditWebBandiSurfaceReady(
  value: boolean,
) {
  if (bandiSurfaceReady === value) {
    return;
  }

  bandiSurfaceReady = value;
  emit();
}

export function useAiditWebBandiSurfaceReady() {
  return useSyncExternalStore(
    subscribe,
    () => bandiSurfaceReady,
    () => false,
  );
}