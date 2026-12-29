import { Signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl } from '@angular/forms';
import { map, merge, of, startWith, Subject, switchMap } from 'rxjs';

export const ENGINE_ERROR = 'engine';
export const SERVER_ERROR = 'server';

export type ControlState = { error: string | null; touched: boolean };

const idle: ControlState = { error: null, touched: false };
const snapshots = new WeakMap<AbstractControl, Subject<void>>();

function snapshotChanges(control: AbstractControl) {
  const root = control.root;
  let changes = snapshots.get(root);
  if (!changes) {
    changes = new Subject<void>();
    snapshots.set(root, changes);
  }
  return changes;
}

export function publishControlSnapshot(root: AbstractControl) {
  snapshots.get(root)?.next();
}

function snapshot(control: AbstractControl): ControlState {
  const error =
    control.errors?.[SERVER_ERROR] ?? control.errors?.[ENGINE_ERROR];
  return {
    error: control.enabled && typeof error === 'string' ? error : null,
    touched: control.touched,
  };
}

export function controlState(
  control: Signal<AbstractControl | null>,
): Signal<ControlState> {
  return toSignal(
    toObservable(control).pipe(
      switchMap((current) =>
        current
          ? merge(current.events, snapshotChanges(current)).pipe(
              startWith(null),
              map(() => snapshot(current)),
            )
          : of(idle),
      ),
    ),
    {
      initialValue: idle,
      equal: (left, right) =>
        left.error === right.error && left.touched === right.touched,
    },
  );
}
