import { queryOptions } from '@tanstack/react-query';
import { countriesOptions as coreCountriesOptions } from '@remoteoss/remote-flows-core';
import { Client } from '@/src/client/client';

export const countriesOptions = (client: Client, queryKeySuffix = 'default') =>
  queryOptions(coreCountriesOptions(client, queryKeySuffix));
