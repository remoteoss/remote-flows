import '@angular/compiler';
import { provideZonelessChangeDetection, signal } from '@angular/core';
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
import { createClient } from '@remoteoss/remote-flows-core/client/client';
import { server } from '@/src/tests/server';
import { REMOTE_CLIENT } from '../../provide-remote-flows';
import { injectPayrollAdminOnboarding } from './inject-payroll-admin-onboarding';

const basicInformationSchema = {
  type: 'object',
  'x-rmt-meta': { jsfVersion: '1' },
  properties: {
    name: { type: 'string', title: 'Name' },
  },
  required: ['name'],
};

let queryClient: QueryClient;

function createGPFlow({
  onSuccess,
  onError,
}: Partial<Parameters<typeof injectPayrollAdminOnboarding>[0]> = {}) {
  return TestBed.runInInjectionContext(() =>
    injectPayrollAdminOnboarding({
      companyId: signal('company-1'),
      countryCode: signal('PRI'),
      legalEntityId: signal('entity-1'),
      onSuccess,
      onError,
    }),
  );
}

async function ready(bag: ReturnType<typeof createGPFlow>) {
  await vi.waitFor(() => {
    TestBed.tick();
    expect(bag.isLoading()).toBe(false);
  });
}

function fillName(bag: ReturnType<typeof createGPFlow>) {
  bag
    .fields()
    .find((field) => field.key === 'name')!
    .control!.setValue('Example');
}

const employmentResponse = { data: { employment: { id: 'employment-1' } } };

function acceptEmployment() {
  const requests: unknown[] = [];
  server.use(
    http.post('https://gateway.test/v1/employments', async ({ request }) => {
      requests.push(await request.json());
      return HttpResponse.json(employmentResponse);
    }),
  );
  return requests;
}

beforeAll(() => {
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
});

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideTanStackQuery(queryClient),
      {
        provide: REMOTE_CLIENT,
        useValue: createClient({ baseUrl: 'https://gateway.test' }),
      },
    ],
  });
  server.use(
    http.get('https://gateway.test/v1/countries/:countryCode/:form', () =>
      HttpResponse.json({ data: basicInformationSchema }),
    ),
  );
});

afterEach(() => {
  TestBed.resetTestingModule();
  queryClient.clear();
});

afterAll(() => TestBed.resetTestEnvironment());

describe('Global Payroll submit', () => {
  it('resolves undefined and sends nothing when a required field is missing', async () => {
    const requests = acceptEmployment();
    const bag = createGPFlow();
    await ready(bag);

    expect(await bag.onSubmit()).toBeUndefined();
    expect(requests).toHaveLength(0);
    expect(bag.step()).toBe('basic_information');
  });

  it('resolves undefined when a submit is already running', async () => {
    const pending: { respond?: () => void } = {};
    server.use(
      http.post('https://gateway.test/v1/employments', async () => {
        await new Promise<void>((resolve) => {
          pending.respond = resolve;
        });
        return HttpResponse.json(employmentResponse);
      }),
    );
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag);
    const submitting = bag.onSubmit();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    expect(await bag.onSubmit()).toBeUndefined();

    pending.respond?.();
    expect(await submitting).toEqual(employmentResponse);
  });

  it('resolves the API response of the saved step', async () => {
    acceptEmployment();
    const onSuccess = vi.fn();
    const bag = createGPFlow({ onSuccess });
    await ready(bag);
    fillName(bag);

    expect(await bag.onSubmit()).toEqual(employmentResponse);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onSuccess).toHaveBeenCalledWith(employmentResponse);
    expect(bag.step()).toBe('contract_details');
  });

  it('rejects with the step error passed to onError when the step is refused', async () => {
    const errorBody = {
      errors: {
        basic_information: { name: ['is invalid'] },
        provisional_start_date: ['must be in the future'],
      },
    };
    server.use(
      http.post('https://gateway.test/v1/employments', () =>
        HttpResponse.json(errorBody, { status: 422 }),
      ),
    );
    const onSuccess = vi.fn();
    const onError = vi.fn();
    const bag = createGPFlow({ onSuccess, onError });
    await ready(bag);
    fillName(bag);

    const rejection = await bag.onSubmit().catch((error: unknown) => error);

    expect(onError).toHaveBeenCalledTimes(1);
    expect(rejection).toBe(onError.mock.calls[0][0]);
    expect(rejection).toMatchObject({
      error: { status: 422, body: errorBody },
      rawError: errorBody,
      fieldErrors: [
        { field: 'name', messages: ['is invalid'], userFriendlyLabel: 'name' },
        {
          field: 'provisional_start_date',
          messages: ['must be in the future'],
          userFriendlyLabel: 'provisional_start_date',
        },
      ],
    });
    expect(onSuccess).not.toHaveBeenCalled();
    expect(bag.submitError()?.message).toBe(
      'provisional_start_date: must be in the future',
    );
  });

  it('resolves the invitation without rejecting when it fails', async () => {
    acceptEmployment();
    server.use(
      http.post(
        'https://gateway.test/v1/employments/:employmentId/invite',
        () =>
          HttpResponse.json(
            { message: 'The employee was already invited.' },
            { status: 422 },
          ),
      ),
    );
    const onError = vi.fn();
    const bag = createGPFlow({ onError });
    await ready(bag);
    fillName(bag);
    await bag.onSubmit();
    bag.goToStep('invite');
    TestBed.tick();

    expect(await bag.sendInvite()).toBeUndefined();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(bag.submitError()).not.toBeNull();
    expect(bag.step()).toBe('invite');
  });

  it('resolves the invitation once it is sent', async () => {
    acceptEmployment();
    server.use(
      http.post(
        'https://gateway.test/v1/employments/:employmentId/invite',
        () => HttpResponse.json({ status: 'invited' }),
      ),
    );
    const onSuccess = vi.fn();
    const bag = createGPFlow({ onSuccess });
    await ready(bag);
    fillName(bag);
    await bag.onSubmit();
    bag.goToStep('invite');
    TestBed.tick();

    expect(await bag.sendInvite()).toBeUndefined();
    expect(onSuccess).toHaveBeenLastCalledWith({ status: 'invited' });
    expect(bag.step()).toBe('done');
  });
});
