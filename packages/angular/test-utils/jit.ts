import { Input } from '@angular/core';

// Mirrors the decorator metadata the AOT build emits for input() and input.required().
export function signalInputForJit(required: boolean) {
  return [
    { type: Input, args: [{ isSignal: true, required, transform: undefined }] },
  ];
}
