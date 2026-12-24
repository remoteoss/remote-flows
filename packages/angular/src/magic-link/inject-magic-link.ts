import { inject } from '@angular/core';
import {
  identityOptions,
  magicLinkMutation,
  selectIdentity,
  selectMagicLinkUrl,
  unwrapOrThrow,
} from '@remoteoss/remote-flows-core';
import { REMOTE_CLIENT } from '../provide-remote-flows';
import { injectRemoteQueries } from '../remote-query';

/** The entities behind the current token. A client credentials token has no `user`. */
export function injectIdentity() {
  const client = inject(REMOTE_CLIENT);
  const { query } = injectRemoteQueries();
  return query(() => {
    const options = identityOptions(client);
    return {
      ...options,
      queryFn: () => unwrapOrThrow(options.queryFn()),
      select: selectIdentity,
    };
  });
}

/** Creates a one-time login URL that lands on `path` in the Remote dashboard. */
export function injectMagicLink() {
  const client = inject(REMOTE_CLIENT);
  const options = magicLinkMutation(client);
  const { mutation } = injectRemoteQueries();
  return mutation(() => ({
    mutationFn: async (params: Parameters<typeof options.mutationFn>[0]) => {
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
}
