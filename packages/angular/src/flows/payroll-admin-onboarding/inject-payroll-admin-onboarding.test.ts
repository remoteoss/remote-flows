import '@angular/compiler';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import {
  focusManager,
  provideTanStackQuery,
  type Query,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { http, HttpResponse } from 'msw';
import {
  gpFormSchemaOptions,
  gpLegalEntitiesOptions,
} from '@remoteoss/remote-flows-core';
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
  legalEntityId = signal('entity-1'),
  onSuccess,
  onError,
}: Partial<Parameters<typeof injectPayrollAdminOnboarding>[0]> = {}) {
  return TestBed.runInInjectionContext(() =>
    injectPayrollAdminOnboarding({
      companyId: signal('company-1'),
      countryCode: signal('PRI'),
      legalEntityId,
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

function respondWithLegalEntities(
  legalEntities: { id: string; country_code: string }[],
) {
  server.use(
    http.get(
      'https://gateway.test/v1/companies/:companyId/legal-entities',
      () =>
        HttpResponse.json({
          data: {
            legal_entities: legalEntities.map((legalEntity) => ({
              ...legalEntity,
              global_payroll_enabled: true,
            })),
          },
        }),
    ),
  );
}

const noLegalEntityMessage =
  'No GP-enabled legal entity available. Cannot create an employment.';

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
  focusManager.setFocused(undefined);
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

describe('Global Payroll legal entity', () => {
  it('creates the employment under the first legal entity with global payroll enabled', async () => {
    respondWithLegalEntities([
      { id: 'entity-usa', country_code: 'USA' },
      { id: 'entity-pri', country_code: 'PRI' },
    ]);
    const requests = acceptEmployment();
    const bag = createGPFlow({ legalEntityId: signal(undefined) });
    await ready(bag);
    fillName(bag);
    await bag.onSubmit();

    expect(bag.legalEntityId()).toBe('entity-usa');
    expect(bag.legalEntities().map((legalEntity) => legalEntity.id)).toEqual([
      'entity-usa',
      'entity-pri',
    ]);
    expect(requests).toEqual([
      {
        type: 'global_payroll_employee',
        country_code: 'PRI',
        engaged_by_entity_slug: 'entity-usa',
        basic_information: { name: 'Example' },
      },
    ]);
  });

  it('uses the legal entity passed by the partner over the list', async () => {
    respondWithLegalEntities([{ id: 'entity-usa', country_code: 'USA' }]);
    const bag = createGPFlow({ legalEntityId: signal('entity-partner') });
    await ready(bag);

    expect(bag.legalEntityId()).toBe('entity-partner');
    expect(bag.loadError()).toBeNull();
  });

  it('opens the flow and refuses to create the employment when the company has no legal entity with global payroll enabled', async () => {
    respondWithLegalEntities([]);
    const requests = acceptEmployment();
    const bag = createGPFlow({ legalEntityId: signal(undefined) });
    await ready(bag);

    expect(bag.loadError()).toBeNull();
    expect(bag.legalEntities()).toEqual([]);
    expect(bag.legalEntityId()).toBeUndefined();

    fillName(bag);
    const rejection = await bag.onSubmit().catch((error: unknown) => error);

    expect(rejection).toMatchObject({
      error: { message: noLegalEntityMessage },
    });
    expect(bag.submitError()?.message).toBe(noLegalEntityMessage);
    expect(requests).toHaveLength(0);
  });

  it('opens the flow and refuses to create the employment when the list fails to load and no legal entity is passed', async () => {
    server.use(
      http.get(
        'https://gateway.test/v1/companies/:companyId/legal-entities',
        () => HttpResponse.json({ message: 'Unavailable' }, { status: 500 }),
      ),
    );
    const requests = acceptEmployment();
    const bag = createGPFlow({ legalEntityId: signal(undefined) });
    await ready(bag);

    expect(bag.loadError()).toBeNull();
    expect(bag.isErrorLegalEntities()).toBe(true);

    fillName(bag);
    const rejection = await bag.onSubmit().catch((error: unknown) => error);

    expect(rejection).toMatchObject({
      error: { message: noLegalEntityMessage },
    });
    expect(requests).toHaveLength(0);
  });

  it('keeps the flow usable with a partner legal entity when the list fails to load', async () => {
    server.use(
      http.get(
        'https://gateway.test/v1/companies/:companyId/legal-entities',
        () => HttpResponse.json({ message: 'Unavailable' }, { status: 500 }),
      ),
    );
    const requests = acceptEmployment();
    const bag = createGPFlow({ legalEntityId: signal('entity-partner') });
    await ready(bag);
    fillName(bag);
    await bag.onSubmit();

    expect(bag.loadError()).toBeNull();
    expect(bag.isErrorLegalEntities()).toBe(true);
    expect(bag.legalEntities()).toEqual([]);
    expect(requests).toEqual([
      {
        type: 'global_payroll_employee',
        country_code: 'PRI',
        engaged_by_entity_slug: 'entity-partner',
        basic_information: { name: 'Example' },
      },
    ]);
  });

  it('does not fetch the list again when the window regains focus', async () => {
    let listRequests = 0;
    server.use(
      http.get(
        'https://gateway.test/v1/companies/:companyId/legal-entities',
        () => {
          listRequests += 1;
          return HttpResponse.json({ data: { legal_entities: [] } });
        },
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    const client = TestBed.inject(REMOTE_CLIENT);
    const fetchedQueries: Query[] = [];
    const focus: { handled?: () => void } = {};
    const focusHandled = new Promise<void>((resolve) => {
      focus.handled = resolve;
    });
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'fetch') {
        fetchedQueries.push(event.query);
        focus.handled?.();
      }
    });

    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await focusHandled;
    unsubscribe();
    await Promise.all(fetchedQueries.map((query) => query.promise));

    const fetchedKeys = fetchedQueries.map((query) => query.queryKey);
    expect(fetchedKeys).toContainEqual(
      gpFormSchemaOptions(client, 'PRI', 'global_payroll_basic_information')
        .queryKey,
    );
    expect(fetchedKeys).not.toContainEqual(
      gpLegalEntitiesOptions(client, 'company-1').queryKey,
    );
    expect(listRequests).toBe(1);
  });
});
