import '@angular/compiler';
import {
  Component,
  createComponent,
  createEnvironmentInjector,
  EnvironmentInjector,
  provideZonelessChangeDetection,
  runInInjectionContext,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import {
  provideTanStackQuery,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { http, HttpResponse } from 'msw';
import { server } from '@/src/tests/server';
import { injectIdentity, injectMagicLink, provideRemoteFlows } from './index';
import { provideIsRestoring, REMOTE_QUERY } from './remote-query';

const proxyUrl = 'https://proxy.test';
const magicLinkUrl = 'https://dashboard.test/login';
const hostClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
const childInjectors: EnvironmentInjector[] = [];

beforeAll(() => {
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
});

beforeEach(() => {
  server.use(
    http.get('https://:proxy/v1/identity/current', ({ request }) =>
      HttpResponse.json({
        data: {
          company: {
            id:
              request.headers.get('x-test-account') ??
              new URL(request.url).host,
          },
        },
      }),
    ),
    http.post(`${proxyUrl}/v1/magic-link`, () =>
      HttpResponse.json({ data: { url: magicLinkUrl } }),
    ),
  );
});

afterEach(() => {
  childInjectors.splice(0).forEach((injector) => {
    if (!injector.destroyed) {
      injector.destroy();
    }
  });
  TestBed.resetTestingModule();
  hostClient.clear();
});

afterAll(() => TestBed.resetTestEnvironment());

function createSdkInjector(providers: ReturnType<typeof provideRemoteFlows>) {
  const injector = createEnvironmentInjector(
    [providers],
    TestBed.inject(EnvironmentInjector),
  );
  childInjectors.push(injector);
  return injector;
}

it.each([true, false])(
  'reuses the host client with the host provider first: %s',
  async (hostFirst) => {
    const host = provideTanStackQuery(hostClient);
    const sdk = provideRemoteFlows({
      fields: {},
      proxy: { url: proxyUrl },
      queryClient: 'host',
    });
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        ...(hostFirst ? [host, sdk] : [sdk, host]),
      ],
    });
    hostClient.setQueryData(['identity'], 'host identity');
    const { identity, magicLink } = TestBed.runInInjectionContext(() => ({
      identity: injectIdentity(),
      magicLink: injectMagicLink(),
    }));

    await expect(
      magicLink.generate({ path: '/dashboard', user_id: 'u-1' }),
    ).resolves.toBe(magicLinkUrl);
    await vi.waitFor(() => {
      TestBed.tick();
      expect(identity.data()).toEqual({ company: { id: 'proxy.test' } });
    });

    expect(TestBed.inject(QueryClient)).toBe(hostClient);
    expect(hostClient.getQueryData(['identity'])).toBe('host identity');
    expect(hostClient.getQueryCache().getAll()).toHaveLength(2);
    expect(hostClient.getMutationCache().getAll()).toHaveLength(1);
  },
);

const itWithRestoration = it.skipIf(!provideIsRestoring);

itWithRestoration('only the host client waits for restoration', async () => {
  assert.isDefined(provideIsRestoring);
  const restoring = signal(true);
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideTanStackQuery(hostClient),
      provideIsRestoring(restoring),
    ],
  });
  const config = { fields: {}, proxy: { url: proxyUrl } };
  const isolated = runInInjectionContext(
    createSdkInjector(provideRemoteFlows(config)),
    injectIdentity,
  );
  const shared = runInInjectionContext(
    createSdkInjector(provideRemoteFlows({ ...config, queryClient: 'host' })),
    injectIdentity,
  );

  await vi.waitFor(() => {
    TestBed.tick();
    expect(isolated.data()).toEqual({ company: { id: 'proxy.test' } });
  });
  expect(shared.data()).toBeUndefined();
  expect(hostClient.getQueryCache().getAll()[0].getObserversCount()).toBe(0);

  restoring.set(false);
  await vi.waitFor(() => {
    TestBed.tick();
    expect(shared.data()).toEqual(isolated.data());
  });
});

@Component({ template: '' })
class IdentityComponent {
  readonly identity = injectIdentity();
}

it.each(['isolated', 'host'] as const)(
  'unsubscribes destroyed consumers and only clears SDK-owned caches (%s)',
  async (queryClient) => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideTanStackQuery(hostClient),
      ],
    });
    const injector = createSdkInjector(
      provideRemoteFlows({ fields: {}, proxy: { url: proxyUrl }, queryClient }),
    );
    const { client } = injector.get(REMOTE_QUERY);
    const identity = runInInjectionContext(injector, injectIdentity);
    const component = createComponent(IdentityComponent, {
      environmentInjector: injector,
    });
    component.changeDetectorRef.detectChanges();
    await vi.waitFor(() => {
      TestBed.tick();
      expect(identity.data()).toEqual({ company: { id: 'proxy.test' } });
    });
    const [query] = client.getQueryCache().getAll();
    expect(query.getObserversCount()).toBe(2);
    component.destroy();
    expect(query.getObserversCount()).toBe(1);
    hostClient.setQueryData(['host'], 'before');

    injector.destroy();

    expect(query.getObserversCount()).toBe(0);
    if (queryClient === 'isolated') {
      expect(client.getQueryCache().getAll()).toEqual([]);
    } else {
      expect(hostClient.getQueryCache().getAll()).toContain(query);
    }
    expect(hostClient.getQueryData(['host'])).toBe('before');
    hostClient.setQueryData(['host'], 'after');
    expect(hostClient.getQueryData(['host'])).toBe('after');
  },
);

it('isolates caches when the same providers are registered in separate injectors', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideTanStackQuery(hostClient),
    ],
  });
  let reads = 0;
  server.use(
    http.get(`${proxyUrl}/v1/identity/current`, () =>
      HttpResponse.json({ data: { company: { id: String(++reads) } } }),
    ),
  );
  const providers = provideRemoteFlows({
    fields: {},
    proxy: { url: proxyUrl },
  });
  const { identity: first, magicLink } = runInInjectionContext(
    createSdkInjector(providers),
    () => ({
      identity: injectIdentity(),
      magicLink: injectMagicLink(),
    }),
  );
  await vi.waitFor(() => {
    TestBed.tick();
    expect(first.data()).toEqual({ company: { id: '1' } });
  });
  const second = runInInjectionContext(
    createSdkInjector(providers),
    injectIdentity,
  );

  await vi.waitFor(() => {
    TestBed.tick();
    expect(first.data()).toEqual({ company: { id: '1' } });
    expect(second.data()).toEqual({ company: { id: '2' } });
  });
  await expect(
    magicLink.generate({ path: '/dashboard', user_id: 'u-1' }),
  ).resolves.toBe(magicLinkUrl);
  expect(hostClient.getQueryCache().getAll()).toEqual([]);
  expect(hostClient.getMutationCache().getAll()).toEqual([]);
});

it('keeps SDK configurations separate on one host client without putting proxy details in keys', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideTanStackQuery(hostClient),
    ],
  });
  const proxyConfigs = [
    { url: proxyUrl },
    { url: 'https://another-proxy.test' },
    { url: proxyUrl, headers: { 'x-test-account': 'another-account' } },
  ];
  const identities = proxyConfigs.map((proxy) =>
    runInInjectionContext(
      createSdkInjector(
        provideRemoteFlows({ fields: {}, proxy, queryClient: 'host' }),
      ),
      injectIdentity,
    ),
  );

  await vi.waitFor(() => {
    TestBed.tick();
    expect(identities.map((identity) => identity.data())).toEqual([
      { company: { id: 'proxy.test' } },
      { company: { id: 'another-proxy.test' } },
      { company: { id: 'another-account' } },
    ]);
  });
  const cache = hostClient.getQueryCache().getAll();
  expect(cache).toHaveLength(proxyConfigs.length);
  expect(JSON.stringify(cache.map(({ queryKey }) => queryKey))).not.toMatch(
    /proxy\.test|another-account/,
  );
});

it('disables refetchOnWindowFocus on the isolated QueryClient by default', () => {
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideRemoteFlows({ fields: {}, proxy: { url: proxyUrl } }),
    ],
  });
  const { client } = TestBed.inject(REMOTE_QUERY);
  expect(client.getDefaultOptions().queries?.refetchOnWindowFocus).toBe(false);
});
