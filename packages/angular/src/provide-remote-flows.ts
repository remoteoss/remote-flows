import {
  DestroyRef,
  type EnvironmentProviders,
  inject,
  InjectionToken,
  makeEnvironmentProviders,
} from '@angular/core';
import { QueryClient } from '@tanstack/angular-query-experimental';
import type { Client } from '@remoteoss/remote-flows-core/client/client';
import { createClient } from './create-client';
import { FIELD_COMPONENTS, FieldComponents } from './forms/field-contract';
import { REMOTE_QUERY } from './remote-query';

export const REMOTE_CLIENT = new InjectionToken<Client>('REMOTE_CLIENT');

export type RemoteFlowsEnvironment =
  | 'local'
  | 'partners'
  | 'production'
  | 'sandbox'
  | 'staging';

export interface RemoteFlowsConfig {
  fields: FieldComponents;
  proxy: { url: string; headers?: Record<string, string> };
  environment?: RemoteFlowsEnvironment;
  queryClient?: 'isolated' | 'host';
}

export function provideRemoteFlows(
  config: RemoteFlowsConfig,
): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: REMOTE_QUERY,
      useFactory: () => {
        if (config.queryClient === 'host') {
          return {
            client: inject(QueryClient),
            prefix: [
              '@remoteoss/remote-flows-angular',
              crypto.getRandomValues(new Uint32Array(4)).join('-'),
            ],
          };
        }

        const client = new QueryClient({
          defaultOptions: {
            queries: {
              refetchOnWindowFocus: false,
            },
          },
        });
        client.mount();
        inject(DestroyRef).onDestroy(() => {
          client.unmount();
          client.clear();
        });
        return { client, prefix: [] };
      },
    },
    {
      provide: REMOTE_CLIENT,
      useFactory: () =>
        createClient({
          proxy: config.proxy,
          environment: config.environment,
        }),
    },
    { provide: FIELD_COMPONENTS, useValue: config.fields },
  ]);
}
