import {
  computed,
  DestroyRef,
  effect,
  inject,
  InjectionToken,
  Injector,
  type Provider,
  runInInjectionContext,
  type Signal,
  signal,
} from '@angular/core';
import * as angularQuery from '@tanstack/angular-query-experimental';
import {
  type CreateMutationOptions,
  type CreateQueryOptions,
  type DefaultError,
  injectMutation,
  injectQuery,
  QueryClient,
  type QueryKey,
  type QueryKeyWithDataTag,
  queryOptions,
} from '@tanstack/angular-query-experimental';

export const { provideIsRestoring } = angularQuery as {
  QueryClient: typeof QueryClient;
  provideIsRestoring?: (isRestoring: Signal<boolean>) => Provider;
};

export const REMOTE_QUERY = new InjectionToken<{
  client: QueryClient;
  prefix: QueryKey;
}>('REMOTE_QUERY');

export function settleQueryKey<Key>(
  requestedKey: Signal<Key | null>,
  isWaiting?: Signal<boolean>,
): Signal<boolean> {
  const settledKey = signal<Key | null>(null);
  effect(() => {
    const key = requestedKey();
    settledKey.set(key !== null && !isWaiting?.() ? key : null);
  });

  return computed(() => {
    const key = requestedKey();
    return key !== null && settledKey() === key && !isWaiting?.();
  });
}

export function injectRemoteQueries() {
  const { client: queryClient, prefix } = inject(REMOTE_QUERY);
  const injector = Injector.create({
    parent: inject(Injector),
    providers: [
      { provide: QueryClient, useValue: queryClient },
      ...(prefix.length === 0 && typeof provideIsRestoring === 'function'
        ? [provideIsRestoring(signal(false))]
        : []),
    ],
  });
  inject(DestroyRef).onDestroy(() => injector.destroy());

  function queryKey(key: QueryKey): QueryKey {
    return prefix.length ? [...prefix, ...key] : key;
  }

  function scopedOptions<
    TQueryFnData,
    TError = DefaultError,
    TData = TQueryFnData,
  >(
    options: CreateQueryOptions<TQueryFnData, TError, TData>,
  ): CreateQueryOptions<TQueryFnData, TError, TData> &
    QueryKeyWithDataTag<QueryKey, TQueryFnData, TError> {
    const scoped = queryOptions<TQueryFnData, TError>({
      queryKey: queryKey(options.queryKey),
      queryFn: options.queryFn,
    });
    return {
      refetchOnWindowFocus: false,
      ...options,
      queryKey: scoped.queryKey,
    };
  }

  return {
    queryClient,
    queryKey,
    scopedOptions,
    query<TQueryFnData, TError = DefaultError, TData = TQueryFnData>(
      options: () => CreateQueryOptions<TQueryFnData, TError, TData>,
    ) {
      return runInInjectionContext(injector, () =>
        injectQuery(() => scopedOptions(options())),
      );
    },
    mutation<
      TData,
      TError = DefaultError,
      TVariables = void,
      TOnMutateResult = unknown,
    >(
      options: () => CreateMutationOptions<
        TData,
        TError,
        TVariables,
        TOnMutateResult
      >,
    ) {
      return runInInjectionContext(injector, () => injectMutation(options));
    },
  };
}
