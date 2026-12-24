import { computed, inject } from '@angular/core';
import {
  identityOptions,
  magicLinkMutation,
  selectIdentity,
  selectMagicLinkUrl,
  unwrapOrThrow,
} from '@remoteoss/remote-flows-core';
import { REMOTE_CLIENT } from '../provide-remote-flows';
import { injectRemoteQueries } from '../remote-query';
import type {
  IdentityFacade,
  MagicLinkFacade,
  MagicLinkOptions,
} from './types';

/** The entities behind the current token. A client credentials token has no `user`. */
export function injectIdentity(): IdentityFacade {
  const client = inject(REMOTE_CLIENT);
  const { query: remoteQuery } = injectRemoteQueries();
  const query = remoteQuery(() => {
    const options = identityOptions(client);
    return {
      ...options,
      queryFn: () => unwrapOrThrow(options.queryFn()),
      select: selectIdentity,
    };
  });
  return {
    data: computed(() => query.data()),
    error: computed(() => query.error()),
    isPending: computed(() => query.isPending()),
    isFetching: computed(() => query.isFetching()),
    isSuccess: computed(() => query.isSuccess()),
    refresh: async () => {
      await query.refetch({ throwOnError: true });
    },
  };
}

/** Creates a one-time login URL that lands on `path` in the Remote dashboard. */
export function injectMagicLink(): MagicLinkFacade {
  const client = inject(REMOTE_CLIENT);
  const options = magicLinkMutation(client);
  const { mutation: remoteMutation } = injectRemoteQueries();
  const mutation = remoteMutation(() => ({
    mutationFn: async (params: MagicLinkOptions) => {
      const response = await unwrapOrThrow(options.mutationFn(params));
      const url = selectMagicLinkUrl(response);
      if (!url) {
        throw new Error(
          `Magic link request failed (${response.response?.status ?? 'no response'})`,
        );
      }
      return url;
    },
  }));
  return {
    url: computed(() => mutation.data()),
    error: computed(() => mutation.error()),
    isPending: computed(() => mutation.isPending()),
    isSuccess: computed(() => mutation.isSuccess()),
    generate: (params) => mutation.mutateAsync(params),
    reset: () => mutation.reset(),
  };
}
