import 'zone.js';
import { Component } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  injectQuery,
  provideTanStackQuery,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import {
  type InvoiceScheduleBag,
  InvoiceScheduleFlowComponent,
  provideRemoteFlows,
} from '@remoteoss/remote-flows-angular';

const hostClient = new QueryClient({
  defaultOptions: { queries: { gcTime: Infinity, retry: false } },
});
const hostKey = ['contractor-currencies', 'smoke-employment'];
hostClient.setQueryData(hostKey, 'host data');

@Component({
  selector: 'smoke-app',
  imports: [InvoiceScheduleFlowComponent],
  template: `
    <p id="host">{{ hostQuery.data() }}</p>
    <rf-invoice-schedule-flow
      employmentId="smoke-employment"
      #flow="rfInvoiceScheduleFlow"
    >
      @if (!flow.bag.isLoading()) {
        <p id="currencies">{{ currencies(flow.bag) }}</p>
        <p id="sdk-cache">{{ hasSdkQueries() }}</p>
      }
    </rf-invoice-schedule-flow>
  `,
})
class SmokeApp {
  protected readonly hostQuery = injectQuery(() => ({
    queryKey: hostKey,
    queryFn: () => 'unexpected host fetch',
    enabled: false,
  }));

  protected currencies(bag: InvoiceScheduleBag) {
    return bag
      .fields()
      .find((field) => field.key === 'currency')
      ?.meta.options.map((option) => option.value)
      .join(',');
  }

  protected hasSdkQueries() {
    return (
      hostClient
        .getQueryCache()
        .getAll()
        .filter(({ state }) => state.status === 'success').length === 3
    );
  }
}

void bootstrapApplication(SmokeApp, {
  providers: [
    provideTanStackQuery(hostClient),
    provideRemoteFlows({
      fields: {},
      proxy: { url: 'https://gateway.test' },
      queryClient: 'host',
    }),
  ],
});
