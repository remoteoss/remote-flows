import { computed, signal } from '@angular/core';

export function createAsyncCommand(isCurrentSession: () => boolean) {
  const active = signal<symbol | null>(null);

  return {
    isPending: computed(() => isCurrentSession() && active() !== null),
    start() {
      const token = Symbol();
      active.set(token);

      return {
        isActive: () => isCurrentSession() && active() === token,
        finish() {
          if (active() === token) {
            active.set(null);
          }
        },
      };
    },
  };
}
