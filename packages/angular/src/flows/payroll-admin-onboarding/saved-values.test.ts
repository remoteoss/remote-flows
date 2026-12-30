import '@angular/compiler';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import {
  focusManager,
  notifyManager,
  provideTanStackQuery,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { http, HttpResponse } from 'msw';
import {
  employmentOptions,
  gpFormSchemaOptionsWithVersion,
  RequestError,
} from '@remoteoss/remote-flows-core';
import { server } from '@/src/tests/server';
import { provideRemoteFlows, REMOTE_CLIENT } from '../../provide-remote-flows';
import { injectRemoteQueries } from '../../remote-query';
import { injectInvoiceSchedule } from '../invoice-schedule/inject-invoice-schedule';
import { injectPayrollAdminOnboarding } from './inject-payroll-admin-onboarding';

const EMPLOYMENT_ID = 'employment-1';

const textField = (title: string) => ({
  title,
  type: 'string',
  'x-jsf-presentation': { inputType: 'text' },
});

const moneyField = (title: string) => ({
  title,
  type: ['integer', 'null'],
  'x-jsf-presentation': { inputType: 'money', currency: 'CAD' },
});

const contractDetailsSchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    job_title: textField('Job title'),
    annual_salary: moneyField('Annual salary'),
    work_email: textField('Work email'),
  },
  'x-jsf-order': ['job_title', 'annual_salary', 'work_email'],
};

const administrativeDetailsSchema = {
  type: 'object',
  additionalProperties: false,
  properties: { tax_number: textField('Tax number') },
  'x-jsf-order': ['tax_number'],
};

const schemasByForm: Record<string, unknown> = {
  global_payroll_basic_information: {
    type: 'object',
    properties: { name: textField('Name') },
  },
  global_payroll_contract_details: contractDetailsSchema,
  global_payroll_administrative_details: administrativeDetailsSchema,
};

const legalEntitiesResponse = {
  data: {
    legal_entities: [
      {
        id: 'le-1',
        name: 'Acme GP Legal Entity',
        country_code: 'CAN',
        is_default: true,
        global_payroll_enabled: true,
      },
    ],
    current_page: 1,
    total_pages: 1,
    total_count: 1,
  },
};

const savedEmployment = {
  contract_details: {
    job_title: 'Payroll analyst',
    annual_salary: 500000,
    work_email: null,
  },
  administrative_details: { tax_number: '123-456' },
};

type EmploymentSections = Partial<
  Record<keyof typeof savedEmployment, Record<string, unknown>>
>;

function mockApi({
  employmentStatus = 200,
  waitForEmployment,
}: {
  employmentStatus?: number;
  waitForEmployment?: Promise<void>;
} = {}) {
  const employment: EmploymentSections = structuredClone(savedEmployment);
  const employmentReads: string[] = [];
  const putBodies: Record<string, unknown> = {};

  server.use(
    http.get(
      'https://gateway.test/v1/companies/:companyId/legal-entities',
      () => HttpResponse.json(legalEntitiesResponse),
    ),
    http.get(
      'https://gateway.test/v1/countries/:countryCode/:form',
      ({ params }) =>
        HttpResponse.json({
          data: schemasByForm[params.form as string],
        }),
    ),
    http.get(
      'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
      () => HttpResponse.json({ data: { steps: [] } }),
    ),
    http.get(
      'https://gateway.test/v1/employments/:employmentId',
      async ({ params }) => {
        employmentReads.push(String(params.employmentId));
        await waitForEmployment;
        if (employmentStatus !== 200) {
          return HttpResponse.json(
            { message: 'Not found' },
            { status: employmentStatus },
          );
        }
        return HttpResponse.json({ data: { employment } });
      },
    ),
    http.put(
      'https://gateway.test/v2/employments/:employmentId/contract-details',
      async ({ request }) => {
        const body = (await request.json()) as {
          contract_details: Record<string, unknown>;
        };
        putBodies.contract_details = body;
        employment.contract_details = body.contract_details;
        return HttpResponse.json({ data: { employment } });
      },
    ),
    http.put(
      'https://gateway.test/v2/employments/:employmentId/administrative-details',
      async ({ request }) => {
        const body = (await request.json()) as {
          administrative_details: Record<string, unknown>;
        };
        putBodies.administrative_details = body;
        employment.administrative_details = body.administrative_details;
        return HttpResponse.json({ data: { employment } });
      },
    ),
  );

  return { employment, employmentReads, putBodies };
}

let queryClient: QueryClient;
let queryKey: ReturnType<typeof injectRemoteQueries>['queryKey'];

function createGPFlow({
  employmentId = signal(EMPLOYMENT_ID),
  initialValues,
}: Partial<Parameters<typeof injectPayrollAdminOnboarding>[0]> = {}) {
  return TestBed.runInInjectionContext(() =>
    injectPayrollAdminOnboarding({
      companyId: signal('company-1'),
      countryCode: signal('CAN'),
      legalEntityId: signal('le-1'),
      employmentId,
      initialValues,
    }),
  );
}

async function ready(bag: ReturnType<typeof createGPFlow>) {
  await vi.waitFor(() => {
    TestBed.tick();
    expect(bag.isLoading()).toBe(false);
  });
}

async function flushQueryNotifications() {
  await new Promise<void>((resolve) => notifyManager.schedule(resolve));
  TestBed.tick();
}

function control(bag: ReturnType<typeof createGPFlow>, key: string) {
  const field = bag.fields().find((field) => field.key === key);
  if (field?.kind !== 'leaf') {
    throw new Error(`The leaf field ${key} is not shown`);
  }
  return field.control;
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
      provideRemoteFlows({
        fields: {},
        proxy: { url: 'https://gateway.test' },
        queryClient: 'host',
      }),
    ],
  });
  queryKey = TestBed.runInInjectionContext(injectRemoteQueries).queryKey;
});

afterEach(() => {
  focusManager.setFocused(undefined);
  TestBed.resetTestingModule();
  queryClient.clear();
  vi.restoreAllMocks();
});

afterAll(() => TestBed.resetTestEnvironment());

describe('PayrollAdminOnboardingFlow saved values', () => {
  it('opens the contract and administrative details steps with what is saved, money in dollars', async () => {
    const { employmentReads, putBodies } = mockApi();
    const bag = createGPFlow();
    await ready(bag);

    expect(control(bag, 'job_title').value).toBe('Payroll analyst');
    expect(control(bag, 'annual_salary').value).toBe(5000);

    await bag.submit();
    await ready(bag);

    expect(control(bag, 'tax_number').value).toBe('123-456');
    expect(putBodies.contract_details).toEqual({
      contract_details: { job_title: 'Payroll analyst', annual_salary: 500000 },
    });
    expect(employmentReads).toEqual([EMPLOYMENT_ID, EMPLOYMENT_ID]);

    control(bag, 'tax_number').setValue('999-888');
    await bag.submit();
    await ready(bag);

    expect(putBodies.administrative_details).toEqual({
      administrative_details: { tax_number: '999-888' },
    });
    expect(employmentReads).toEqual([
      EMPLOYMENT_ID,
      EMPLOYMENT_ID,
      EMPLOYMENT_ID,
    ]);
    expect(bag.step()).toBe('invite');
  });

  it('prefers saved values over initialValues and keeps initialValues for fields nothing saved', async () => {
    mockApi();
    const bag = createGPFlow({
      initialValues: signal({
        contract_details: {
          job_title: 'Partner title',
          annual_salary: 9000,
          work_email: 'ada@example.com',
        },
      }),
    });
    await ready(bag);

    expect(control(bag, 'job_title').value).toBe('Payroll analyst');
    expect(control(bag, 'annual_salary').value).toBe(5000);
    expect(control(bag, 'work_email').value).toBe('ada@example.com');
  });

  it('keeps what the admin typed over what is saved when they come back to a step', async () => {
    const { putBodies } = mockApi();
    const bag = createGPFlow();
    await ready(bag);

    control(bag, 'job_title').setValue('Payroll lead');
    control(bag, 'annual_salary').setValue('');
    bag.next();
    await ready(bag);
    expect(control(bag, 'tax_number').value).toBe('123-456');

    bag.back();
    await ready(bag);

    expect(control(bag, 'job_title').value).toBe('Payroll lead');
    expect(control(bag, 'annual_salary').value).toBe('');
    expect(putBodies).toEqual({});

    await bag.submit();
    expect(putBodies.contract_details).toEqual({
      contract_details: { job_title: 'Payroll lead' },
    });
  });

  it('warns and opens with initialValues on a 404 without caching a successful read for either flow', async () => {
    let releaseEmployment!: () => void;
    const { employmentReads, putBodies } = mockApi({
      employmentStatus: 404,
      waitForEmployment: new Promise<void>((resolve) => {
        releaseEmployment = resolve;
      }),
    });
    server.use(
      http.get(
        'https://gateway.test/v1/contractors/employments/:employmentId/contractor-currencies',
        () => HttpResponse.json({ data: [] }),
      ),
    );
    const bag = createGPFlow({
      initialValues: signal({
        contract_details: { job_title: 'Partner title' },
      }),
    });
    const invoice = TestBed.runInInjectionContext(() =>
      injectInvoiceSchedule({ employmentId: signal(EMPLOYMENT_ID) }),
    );
    const key = queryKey(['employment', EMPLOYMENT_ID]);
    try {
      await vi.waitFor(() => {
        TestBed.tick();
        expect(
          queryClient
            .getQueryCache()
            .find({ queryKey: key })
            ?.getObserversCount(),
        ).toBe(2);
        expect(employmentReads).toEqual([EMPLOYMENT_ID]);
      });
    } finally {
      releaseEmployment();
    }
    await ready(bag);
    await vi.waitFor(() =>
      expect(invoice.error()).toBeInstanceOf(RequestError),
    );

    expect(queryClient.getQueryState(key)?.status).toBe('error');
    expect(queryClient.getQueryData(key)).toBeUndefined();
    expect(invoice.error()).toHaveProperty('status', 404);
    expect(bag.loadError()).toBeNull();
    expect(bag.savedValuesWarning()).toBe(
      'Saved employment details were not found. Review the form before continuing.',
    );
    expect(control(bag, 'job_title').value).toBe('Partner title');

    await bag.submit();
    await ready(bag);

    expect(control(bag, 'tax_number').value).toBe('');
    expect(putBodies.contract_details).toEqual({
      contract_details: { job_title: 'Partner title' },
    });
  });

  it.each([
    [503, () => HttpResponse.json({ message: 'Unavailable' }, { status: 503 })],
    [undefined, () => HttpResponse.error()],
  ] as const)(
    'reports saved read failures (status %s) and does not open or submit the form',
    async (status, response) => {
      const { putBodies } = mockApi();
      server.use(
        http.get('https://gateway.test/v1/employments/:employmentId', response),
      );
      const bag = createGPFlow();
      await ready(bag);

      expect(bag.loadError()).toBeInstanceOf(RequestError);
      expect(bag.loadError()).toHaveProperty('status', status);
      expect(bag.savedValuesWarning()).toBeNull();
      expect(bag.fields()).toHaveLength(0);
      expect(
        queryClient.getQueryData(queryKey(['employment', EMPLOYMENT_ID])),
      ).toBeUndefined();
      await bag.submit();
      expect(putBodies).toEqual({});
    },
  );

  it('keeps the form gated during a pending retry after a 503 failure and hydrates saved values once it succeeds', async () => {
    const { putBodies } = mockApi();
    let attempt = 0;
    let releaseRetry!: () => void;
    const retryStarted = new Promise<void>((resolve) => {
      server.use(
        http.get(
          'https://gateway.test/v1/employments/:employmentId',
          async () => {
            attempt += 1;
            if (attempt === 1) {
              return HttpResponse.json(
                { message: 'Unavailable' },
                { status: 503 },
              );
            }
            resolve();
            await new Promise<void>((done) => {
              releaseRetry = done;
            });
            return HttpResponse.json({
              data: {
                employment: {
                  id: EMPLOYMENT_ID,
                  contract_details: { job_title: 'Recovered title' },
                  administrative_details: {},
                },
              },
            });
          },
        ),
      );
    });

    const bag = createGPFlow({
      initialValues: signal({
        contract_details: { job_title: 'Partner default' },
      }),
    });
    await ready(bag);

    expect(bag.loadError()).toBeInstanceOf(RequestError);
    expect(bag.fields()).toHaveLength(0);

    const retrying = queryClient.resetQueries({
      queryKey: queryKey(['employment', EMPLOYMENT_ID]),
      exact: true,
    });
    await retryStarted;
    await flushQueryNotifications();

    expect(bag.isLoading()).toBe(true);
    expect(bag.fields()).toHaveLength(0);
    await bag.submit();
    expect(putBodies).toEqual({});

    releaseRetry();
    await retrying;
    await ready(bag);

    expect(bag.loadError()).toBeNull();
    expect(control(bag, 'job_title').value).toBe('Recovered title');
  });

  it('shows what was last saved when the flow is reopened in the same session', async () => {
    mockApi();
    const client = TestBed.inject(REMOTE_CLIENT);
    const firstBag = createGPFlow();
    await ready(firstBag);

    control(firstBag, 'job_title').setValue('Payroll lead');
    await firstBag.submit();
    await ready(firstBag);
    expect(firstBag.step()).toBe('administrative_details');
    expect(control(firstBag, 'tax_number').value).toBe('123-456');
    expect(
      queryClient.getQueryData(
        queryKey(employmentOptions(client, EMPLOYMENT_ID).queryKey),
      ),
    ).toMatchObject({
      data: {
        data: {
          employment: {
            contract_details: { job_title: 'Payroll lead' },
          },
        },
      },
    });

    const secondBag = createGPFlow();
    await ready(secondBag);

    expect(control(secondBag, 'job_title').value).toBe('Payroll lead');
    expect(control(secondBag, 'annual_salary').value).toBe(5000);
  });

  it('waits for the step schema and the saved employment before opening the form', async () => {
    let releaseEmployment!: () => void;
    const { putBodies } = mockApi({
      waitForEmployment: new Promise<void>((resolve) => {
        releaseEmployment = resolve;
      }),
    });
    const bag = createGPFlow();
    const client = TestBed.inject(REMOTE_CLIENT);

    expect(bag.isLoading()).toBe(true);
    try {
      await vi.waitFor(() => {
        TestBed.tick();
        expect(
          queryClient.getQueryState(
            queryKey(
              gpFormSchemaOptionsWithVersion(
                client,
                'CAN',
                'global_payroll_contract_details',
                EMPLOYMENT_ID,
                'latest',
              ).queryKey,
            ),
          )?.status,
        ).toBe('success');
      });
      await flushQueryNotifications();

      expect(bag.isLoading()).toBe(true);
      expect(bag.fields()).toHaveLength(0);
      await expect(bag.submit()).resolves.toMatchObject({
        status: 'skipped',
        reason: 'form-unavailable',
      });
      expect(putBodies).toEqual({});
    } finally {
      releaseEmployment();
    }

    await ready(bag);

    expect(control(bag, 'job_title').value).toBe('Payroll analyst');
  });

  it('does not fetch saved values before or after creating an employment', async () => {
    const { employmentReads } = mockApi();
    server.use(
      http.post('https://gateway.test/v1/employments', () =>
        HttpResponse.json({ data: { employment: { id: EMPLOYMENT_ID } } }),
      ),
    );
    const bag = TestBed.runInInjectionContext(() =>
      injectPayrollAdminOnboarding({
        companyId: signal('company-1'),
        countryCode: signal('CAN'),
        legalEntityId: signal('le-1'),
      }),
    );
    await ready(bag);

    expect(bag.step()).toBe('select_country');
    expect(employmentReads).toEqual([]);
    control(bag, 'name').setValue('Example');
    await bag.submit();
    await ready(bag);

    expect(bag.step()).toBe('contract_details');
    expect(bag.employmentId()).toBe(EMPLOYMENT_ID);
    expect(control(bag, 'job_title').value).toBe('');
    expect(employmentReads).toEqual([]);
  });

  it('keeps active controls and unsaved edits when saved values change in the background', async () => {
    const { employment, employmentReads } = mockApi();
    const bag = createGPFlow();
    await ready(bag);

    const title = control(bag, 'job_title');
    title.setValue('Payroll lead');
    employment.contract_details = {
      ...employment.contract_details,
      job_title: 'Updated on the server',
    };
    await queryClient.invalidateQueries({
      queryKey: queryKey(['employment', EMPLOYMENT_ID]),
      exact: true,
    });
    await flushQueryNotifications();

    expect(employmentReads).toEqual([EMPLOYMENT_ID, EMPLOYMENT_ID]);
    expect(control(bag, 'job_title').value).toBe('Payroll lead');
    expect(control(bag, 'job_title')).toBe(title);
  });

  it('loads the new employment and ignores a late response for the previous employment', async () => {
    mockApi();
    const employmentId = signal(EMPLOYMENT_ID);
    const bag = createGPFlow({ employmentId });
    await ready(bag);
    expect(control(bag, 'job_title').value).toBe('Payroll analyst');
    control(bag, 'job_title').setValue('Unsaved title');

    let respondToPreviousEmployment: (() => void) | undefined;
    server.use(
      http.get(
        'https://gateway.test/v1/employments/:employmentId',
        async ({ params }) => {
          if (params.employmentId === EMPLOYMENT_ID) {
            await new Promise<void>((resolve) => {
              respondToPreviousEmployment = resolve;
            });
          }
          const jobTitle =
            params.employmentId === EMPLOYMENT_ID
              ? 'Late title'
              : 'New employment title';
          return HttpResponse.json({
            data: { employment: { contract_details: { job_title: jobTitle } } },
          });
        },
      ),
    );
    const refreshPrevious = queryClient.refetchQueries({
      queryKey: queryKey(['employment', EMPLOYMENT_ID]),
      exact: true,
    });
    try {
      await vi.waitFor(() => expect(respondToPreviousEmployment).toBeDefined());

      employmentId.set('employment-2');
      expect(bag.isLoading()).toBe(true);
      expect(bag.fields()).toHaveLength(0);
      await ready(bag);
      expect(control(bag, 'job_title').value).toBe('New employment title');
    } finally {
      respondToPreviousEmployment?.();
      await refreshPrevious;
    }

    await flushQueryNotifications();
    expect(control(bag, 'job_title').value).toBe('New employment title');
  });

  it('keeps initialValues when a saved string is empty', async () => {
    mockApi();
    server.use(
      http.get('https://gateway.test/v1/employments/:employmentId', () =>
        HttpResponse.json({
          data: { employment: { contract_details: { job_title: '' } } },
        }),
      ),
    );
    const bag = createGPFlow({
      initialValues: signal({
        contract_details: { job_title: 'Partner title' },
      }),
    });
    await ready(bag);

    expect(bag.loadError()).toBeNull();
    expect(control(bag, 'job_title').value).toBe('Partner title');
  });
});
