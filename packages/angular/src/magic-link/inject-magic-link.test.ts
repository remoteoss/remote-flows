import '@angular/compiler';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import { http, HttpResponse } from 'msw';
import { server } from '@/src/tests/server';
import {
  injectIdentity,
  injectMagicLink,
  provideRemoteFlows,
  type IdentityFacade,
  type MagicLinkFacade,
  type MagicLinkOptions,
} from '../index';

beforeAll(() => {
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
});

afterEach(() => {
  TestBed.resetTestingModule();
});
afterAll(() => TestBed.resetTestEnvironment());

it('reads and refreshes identity in signals and creates a link with a typed command', async () => {
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideRemoteFlows({
        fields: {},
        proxy: { url: 'https://gateway.test' },
      }),
    ],
  });
  const user = {
    id: 'manager',
    name: 'Manager',
    email: 'manager@example.test',
    status: 'active',
  };
  const company = { id: 'company', name: 'Example' };
  const options: MagicLinkOptions = { user_id: user.id, path: '/dashboard' };
  const url = 'https://example.test/login';
  let current = user;
  const received = vi.fn<(request: unknown) => void>();
  server.use(
    http.get('https://gateway.test/v1/identity/current', () =>
      HttpResponse.json({ data: { user: current, company } }),
    ),
    http.post('https://gateway.test/v1/magic-link', async ({ request }) => {
      received(await request.json());
      return HttpResponse.json({ data: { url } });
    }),
  );
  const identity: IdentityFacade =
    TestBed.runInInjectionContext(injectIdentity);
  const magicLink: MagicLinkFacade =
    TestBed.runInInjectionContext(injectMagicLink);
  await vi.waitFor(() => {
    TestBed.tick();
    expect(identity.data()?.user?.id).toBe(user.id);
  });
  current = { ...user, status: 'invited' };
  await identity.refresh();
  await vi.waitFor(() => expect(identity.data()?.user?.status).toBe('invited'));

  expect(await magicLink.generate(options)).toBe(url);
  expect(received).toHaveBeenCalledWith(options);
  await vi.waitFor(() => expect(magicLink.url()).toBe(url));
  magicLink.reset();
  await vi.waitFor(() => expect(magicLink.url()).toBeUndefined());
});
