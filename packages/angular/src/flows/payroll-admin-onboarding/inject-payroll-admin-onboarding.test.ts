import '@angular/compiler';
import {
  Component,
  createEnvironmentInjector,
  EnvironmentInjector,
  Input,
  isSignal,
  Output,
  provideZonelessChangeDetection,
  runInInjectionContext,
  signal,
  ɵsetClassMetadata as setClassMetadata,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import {
  defaultScheduler,
  focusManager,
  injectQuery,
  keepPreviousData,
  notifyManager,
  provideTanStackQuery,
  type Query,
  QueryClient,
} from '@tanstack/angular-query-experimental';
import { http, HttpResponse } from 'msw';
import {
  buildGPAdminSteps,
  gpFormSchemaOptionsWithVersion,
  gpLegalEntitiesOptions,
  RequestError,
} from '@remoteoss/remote-flows-core';
import * as stepState from '@/packages/core/src/steps/stepState';
import { server } from '@/src/tests/server';
import {
  ArrayFieldComponent,
  FieldsetComponent,
  LeafFieldComponent,
  type FieldComponents,
} from '../../forms/field-contract';
import { provideRemoteFlows, REMOTE_CLIENT } from '../../provide-remote-flows';
import { injectRemoteQueries } from '../../remote-query';
import { injectPayrollAdminOnboarding } from './inject-payroll-admin-onboarding';
import type {
  PayrollAdminCommandSuccess,
  PayrollAdminInitialValues,
  PayrollAdminOnboardingConfig,
} from './types';
import { PayrollAdminOnboardingFlowComponent } from './payroll-admin-onboarding-flow';

const basicInformationSchema = {
  type: 'object',
  'x-rmt-meta': { jsfVersion: '1' },
  properties: {
    name: { type: 'string', title: 'Name' },
  },
  required: ['name'],
};

let queryClient: QueryClient;
let queryKey: ReturnType<typeof injectRemoteQueries>['queryKey'];

function createGPFlow({
  companyId = signal('company-1'),
  countryCode = signal('PRI'),
  legalEntityId = signal('entity-1'),
  employmentId,
  initialValues,
  onSuccess,
  onError,
}: Partial<Parameters<typeof injectPayrollAdminOnboarding>[0]> = {}) {
  return TestBed.runInInjectionContext(() =>
    injectPayrollAdminOnboarding({
      companyId,
      countryCode,
      legalEntityId,
      employmentId,
      initialValues,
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

function nameControl(bag: ReturnType<typeof createGPFlow>) {
  return fieldControl(bag, 'name');
}

function fillName(bag: ReturnType<typeof createGPFlow>, value = 'Example') {
  nameControl(bag).setValue(value);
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
const createContext = {
  action: 'submit',
  step: 'select_country',
  employmentId: null,
};
const createdResult = {
  ...createContext,
  status: 'succeeded',
  response: employmentResponse,
};
const inviteContext = {
  action: 'sendInvite',
  step: 'invite',
  employmentId: 'employment-1',
};
const invitedResult = {
  ...inviteContext,
  status: 'succeeded',
  response: { status: 'invited' },
};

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

function deferInvitation(status = 200) {
  const invitations: string[] = [];
  const pending: { respond?: () => void } = {};
  server.use(
    http.post(
      'https://gateway.test/v1/employments/:employmentId/invite',
      async ({ params }) => {
        invitations.push(String(params.employmentId));
        await new Promise<void>((resolve) => {
          pending.respond = resolve;
        });
        return HttpResponse.json({ status: 'invited' }, { status });
      },
    ),
  );
  return { invitations, pending };
}

beforeAll(() => {
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
});

@Component({ template: '' })
class StubLeafFieldComponent extends LeafFieldComponent {}

@Component({ template: '' })
class StubFieldsetComponent extends FieldsetComponent {}

@Component({ template: '' })
class StubArrayFieldComponent extends ArrayFieldComponent {}

const registeredFields: FieldComponents = {
  text: StubLeafFieldComponent,
  email: StubLeafFieldComponent,
  select: StubLeafFieldComponent,
  radio: StubLeafFieldComponent,
  number: StubLeafFieldComponent,
  money: StubLeafFieldComponent,
  fieldset: StubFieldsetComponent,
  'group-array': StubArrayFieldComponent,
};

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideTanStackQuery(queryClient),
      provideRemoteFlows({
        fields: registeredFields,
        proxy: { url: 'https://gateway.test' },
        queryClient: 'host',
      }),
    ],
  });
  queryKey = TestBed.runInInjectionContext(injectRemoteQueries).queryKey;
  server.use(
    http.get('https://gateway.test/v1/countries/:countryCode/:form', () =>
      HttpResponse.json({ data: basicInformationSchema }),
    ),
    http.get(
      'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
      () => HttpResponse.json({ data: { steps: [] } }),
    ),
  );
});

afterEach(() => {
  focusManager.setFocused(undefined);
  TestBed.resetTestingModule();
  queryClient.clear();
  vi.restoreAllMocks();
});

afterAll(() => TestBed.resetTestEnvironment());

describe('Global Payroll company switching', () => {
  it('resets the active form and looks up legal entities for the new company', async () => {
    server.use(
      http.get(
        'https://gateway.test/v1/companies/:companyId/legal-entities',
        ({ params }) =>
          HttpResponse.json({
            data: {
              legal_entities: [
                {
                  id: `entity-${params.companyId}`,
                  global_payroll_enabled: true,
                },
              ],
            },
          }),
      ),
    );
    const creates = acceptEmployment();
    const companyId = signal('company-a');
    const bag = createGPFlow({
      companyId,
      legalEntityId: signal('entity-override-a'),
    });
    await ready(bag);
    expect(isSignal(bag.fields)).toBe(true);
    const previousControl = nameControl(bag);
    fillName(bag, 'Company A draft');
    expect(bag.legalEntityId()).toBe('entity-override-a');

    companyId.set('company-b');
    expect(bag.legalEntities()).toEqual([]);
    expect(bag.legalEntityId()).toBeUndefined();
    await ready(bag);

    expect(nameControl(bag)).not.toBe(previousControl);
    expect(nameControl(bag).value).toBe('');
    fillName(bag, 'Company B draft');
    await bag.submit();

    expect(creates).toEqual([
      {
        type: 'global_payroll_employee',
        country_code: 'PRI',
        engaged_by_entity_slug: 'entity-company-b',
        basic_information: { name: 'Company B draft' },
      },
    ]);
  });

  it.each([false, true])(
    'creates a new employment after switching company (host echoed ID: %s)',
    async (echoId) => {
      const creates = acceptEmployment();
      const updates: string[] = [];
      server.use(
        http.put(
          'https://gateway.test/v2/employments/:employmentId/:form',
          ({ params }) => {
            updates.push(String(params.employmentId));
            return HttpResponse.json({ data: {} });
          },
        ),
      );
      const companyId = signal('company-a');
      const employmentId = signal<string | undefined>(undefined);
      const legalEntityId = signal('entity-a');
      const bag = createGPFlow({ companyId, employmentId, legalEntityId });
      await ready(bag);
      fillName(bag, 'Company A employee');
      await bag.submit();
      await ready(bag);
      fillName(bag, 'Company A contract draft');
      if (echoId) {
        employmentId.set('employment-1');
        expect(nameControl(bag).value).toBe('Company A contract draft');
      }

      companyId.set('company-b');
      legalEntityId.set('entity-b');
      await ready(bag);

      expect(bag.employmentId()).toBeNull();
      expect(bag.step()).toBe('select_country');
      expect(nameControl(bag).value).toBe('');
      fillName(bag, 'Company B employee');
      await bag.submit();
      await ready(bag);

      expect(updates).toEqual([]);
      expect(creates).toHaveLength(2);
      expect(creates[1]).toEqual({
        type: 'global_payroll_employee',
        country_code: 'PRI',
        engaged_by_entity_slug: 'entity-b',
        basic_information: { name: 'Company B employee' },
      });
      expect(nameControl(bag).value).toBe('');
    },
  );

  it('does not dispatch a write if the company changes during validation', async () => {
    const creates = acceptEmployment();
    const companyId = signal('company-a');
    const legalEntityId = signal('entity-a');
    const onSuccess = vi.fn();
    const bag = createGPFlow({ companyId, legalEntityId, onSuccess });
    await ready(bag);
    fillName(bag, 'Company A draft');

    const submitting = bag.submit();
    companyId.set('company-b');
    legalEntityId.set('entity-b');

    await expect(submitting).resolves.toMatchObject({
      status: 'skipped',
      reason: 'employment-changed',
    });
    await ready(bag);
    expect(creates).toEqual([]);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(nameControl(bag).value).toBe('');
  });
});

describe('Global Payroll resume employment', () => {
  it('starts on contract_details with the employment schema and cannot navigate to country selection', async () => {
    const creates = acceptEmployment();
    const schemas: { form: string; employmentId: string | null }[] = [];
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/:form',
        ({ params, request }) => {
          schemas.push({
            form: String(params.form),
            employmentId: new URL(request.url).searchParams.get(
              'employment_id',
            ),
          });
          return HttpResponse.json({ data: basicInformationSchema });
        },
      ),
    );
    const bag = createGPFlow({ employmentId: signal('employment-existing') });
    await ready(bag);

    expect(bag.step()).toBe('contract_details');
    expect(bag.employmentId()).toBe('employment-existing');
    expect(schemas).toEqual([
      {
        form: 'global_payroll_contract_details',
        employmentId: 'employment-existing',
      },
    ]);

    bag.back();
    TestBed.tick();

    expect(bag.step()).toBe('contract_details');
    bag.goToStep('select_country');
    TestBed.tick();
    expect(bag.step()).toBe('contract_details');
    expect(schemas.map(({ form }) => form)).toEqual([
      'global_payroll_contract_details',
    ]);
    expect(creates).toEqual([]);
  });

  it('saves contract details to the provided employment without creating one', async () => {
    const creates = acceptEmployment();
    const updates: { employmentId: string; body: unknown }[] = [];
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        async ({ params, request }) => {
          updates.push({
            employmentId: String(params.employmentId),
            body: await request.json(),
          });
          return HttpResponse.json({ data: {} });
        },
      ),
    );
    const bag = createGPFlow({ employmentId: signal('employment-existing') });
    await ready(bag);
    fillName(bag, 'Payroll analyst');

    await bag.submit();

    expect(updates).toEqual([
      {
        employmentId: 'employment-existing',
        body: { contract_details: { name: 'Payroll analyst' } },
      },
    ]);
    expect(creates).toEqual([]);
    expect(bag.step()).toBe('administrative_details');
  });

  it('resets the step and saved drafts when switching to another employment', async () => {
    const creates = acceptEmployment();
    const employmentId = signal('employment-a');
    const bag = createGPFlow({ employmentId });
    await ready(bag);
    fillName(bag, 'Employment A draft');
    bag.next();
    await ready(bag);
    expect(bag.step()).toBe('administrative_details');

    employmentId.set('employment-b');
    await ready(bag);

    expect(bag.step()).toBe('contract_details');
    expect(bag.employmentId()).toBe('employment-b');
    expect(nameControl(bag).value).toBe('');
    expect(creates).toEqual([]);
  });

  it('clears the current draft and server errors when the employment changes on the same step', async () => {
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        () =>
          HttpResponse.json(
            { errors: { contract_details: { name: ['is invalid'] } } },
            { status: 422 },
          ),
      ),
    );
    const employmentId = signal('employment-a');
    const bag = createGPFlow({ employmentId });
    await ready(bag);
    fillName(bag, 'Employment A draft');
    await bag.submit();
    expect(bag.submitError()).not.toBeNull();
    expect(nameControl(bag).errors).toEqual({ server: 'is invalid' });

    employmentId.set('employment-b');
    await ready(bag);

    expect(bag.submitError()).toBeNull();
    expect(nameControl(bag).value).toBe('');
    await vi.waitFor(() => {
      TestBed.tick();
      expect(nameControl(bag).errors).toEqual({ engine: 'Required field' });
    });
  });

  it.each([
    ['employment', 200],
    ['employment', 422],
    ['company', 200],
    ['company', 422],
  ] as const)(
    'ignores an in-flight contract save after the %s changes (HTTP %s)',
    async (changedInput, status) => {
      const pending: { respond?: () => void } = {};
      const creates = acceptEmployment();
      const updates: { employmentId: string; body: unknown }[] = [];
      const statusRequests: string[] = [];
      server.use(
        http.put(
          'https://gateway.test/v2/employments/:employmentId/contract-details',
          async ({ params, request }) => {
            updates.push({
              employmentId: String(params.employmentId),
              body: await request.json(),
            });
            await new Promise<void>((resolve) => {
              pending.respond = resolve;
            });
            return status === 200
              ? HttpResponse.json({ data: {} })
              : HttpResponse.json(
                  { errors: { contract_details: { name: ['is invalid'] } } },
                  { status },
                );
          },
        ),
        http.get(
          'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
          ({ params }) => {
            statusRequests.push(String(params.employmentId));
            return HttpResponse.json({ data: { steps: [] } });
          },
        ),
      );
      const companyId = signal('company-a');
      const employmentId = signal('employment-a');
      const onSuccess = vi.fn();
      const onError = vi.fn();
      const bag = createGPFlow({ companyId, employmentId, onSuccess, onError });
      await ready(bag);
      fillName(bag, 'Employment A draft');

      const submitting = bag.submit();
      try {
        await vi.waitFor(() => expect(pending.respond).toBeDefined());
        if (changedInput === 'company') {
          companyId.set('company-b');
        } else {
          employmentId.set('employment-b');
        }
        await ready(bag);
        expect(bag.isSubmitting()).toBe(false);
      } finally {
        pending.respond?.();
        await expect(submitting).resolves.toEqual({
          status: 'skipped',
          reason: 'employment-changed',
          action: 'submit',
          step: 'contract_details',
          employmentId: 'employment-a',
        });
      }

      const switchedCompany = changedInput === 'company';
      expect(bag.employmentId()).toBe(switchedCompany ? null : 'employment-b');
      expect(bag.step()).toBe(
        switchedCompany ? 'select_country' : 'contract_details',
      );
      expect(nameControl(bag).value).toBe('');
      expect(bag.submitError()).toBeNull();
      expect(onSuccess).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
      expect(updates).toEqual([
        {
          employmentId: 'employment-a',
          body: { contract_details: { name: 'Employment A draft' } },
        },
      ]);
      expect(creates).toEqual([]);
      expect(statusRequests).toEqual(
        switchedCompany ? ['employment-a'] : ['employment-a', 'employment-b'],
      );
    },
  );

  it('does not save when the employment changes during validation', async () => {
    const creates = acceptEmployment();
    const updates: string[] = [];
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        ({ params }) => {
          updates.push(String(params.employmentId));
          return HttpResponse.json({ data: {} });
        },
      ),
    );
    const employmentId = signal('employment-a');
    const onSuccess = vi.fn();
    const bag = createGPFlow({ employmentId, onSuccess });
    await ready(bag);
    fillName(bag, 'Employment A draft');

    const submitting = bag.submit();
    employmentId.set('employment-b');
    await expect(submitting).resolves.toMatchObject({
      status: 'skipped',
      reason: 'employment-changed',
    });
    await ready(bag);

    expect(updates).toEqual([]);
    expect(creates).toEqual([]);
    expect(bag.employmentId()).toBe('employment-b');
    expect(bag.step()).toBe('contract_details');
    expect(nameControl(bag).value).toBe('');
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it.each(['employment', 'company'] as const)(
    'does not adopt an in-flight creation after the %s changes',
    async (changedInput) => {
      const pending: { respond?: () => void } = {};
      server.use(
        http.post('https://gateway.test/v1/employments', async () => {
          await new Promise<void>((resolve) => {
            pending.respond = resolve;
          });
          return HttpResponse.json(employmentResponse);
        }),
      );
      const companyId = signal('company-a');
      const employmentId = signal<string | undefined>(undefined);
      const onSuccess = vi.fn();
      const bag = createGPFlow({ companyId, employmentId, onSuccess });
      await ready(bag);
      fillName(bag);

      const submitting = bag.submit();
      try {
        await vi.waitFor(() => expect(pending.respond).toBeDefined());
        if (changedInput === 'company') {
          companyId.set('company-b');
        } else {
          employmentId.set('employment-b');
        }
        await ready(bag);
      } finally {
        pending.respond?.();
        await expect(submitting).resolves.toEqual({
          ...createContext,
          status: 'skipped',
          reason: 'employment-changed',
        });
      }

      const switchedCompany = changedInput === 'company';
      expect(bag.employmentId()).toBe(switchedCompany ? null : 'employment-b');
      expect(bag.step()).toBe(
        switchedCompany ? 'select_country' : 'contract_details',
      );
      expect(nameControl(bag).value).toBe('');
      expect(onSuccess).not.toHaveBeenCalled();
    },
  );

  it.each([200, 422])(
    'ignores an in-flight invitation returning HTTP %s after the employment changes',
    async (status) => {
      const pending: { respond?: () => void } = {};
      const invitations: string[] = [];
      const statusRequests: string[] = [];
      server.use(
        http.post(
          'https://gateway.test/v1/employments/:employmentId/invite',
          async ({ params }) => {
            invitations.push(String(params.employmentId));
            await new Promise<void>((resolve) => {
              pending.respond = resolve;
            });
            return status === 200
              ? HttpResponse.json({ status: 'invited' })
              : HttpResponse.json(
                  { message: 'Invitation refused' },
                  { status },
                );
          },
        ),
        http.get(
          'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
          ({ params }) => {
            statusRequests.push(String(params.employmentId));
            return HttpResponse.json({ data: { steps: [] } });
          },
        ),
      );
      const employmentId = signal('employment-a');
      const onSuccess = vi.fn();
      const onError = vi.fn();
      const bag = createGPFlow({ employmentId, onSuccess, onError });
      await ready(bag);
      bag.goToStep('invite');
      TestBed.tick();

      const inviting = bag.sendInvite();
      try {
        await vi.waitFor(() => expect(pending.respond).toBeDefined());
        employmentId.set('employment-b');
        await ready(bag);
      } finally {
        pending.respond?.();
        await expect(inviting).resolves.toEqual({
          ...inviteContext,
          employmentId: 'employment-a',
          status: 'skipped',
          reason: 'employment-changed',
        });
      }

      expect(bag.employmentId()).toBe('employment-b');
      expect(bag.step()).toBe('contract_details');
      expect(bag.isInvitationAccepted()).toBe(false);
      expect(bag.submitError()).toBeNull();
      expect(onSuccess).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
      expect(invitations).toEqual(['employment-a']);
      expect(statusRequests).toEqual(['employment-a', 'employment-b']);
      await vi.waitFor(() => {
        TestBed.tick();
        expect(bag.isSubmitting()).toBe(false);
      });
    },
  );

  it('treats an empty employmentId as absent', async () => {
    const bag = createGPFlow({ employmentId: signal('') });
    await ready(bag);

    expect(bag.step()).toBe('select_country');
    expect(bag.employmentId()).toBeNull();
  });

  it('reconciles an accepted invitation without emitting it after switching away and back', async () => {
    const { invitations, pending } = deferInvitation();
    const employmentId = signal('employment-1');
    const onSuccess = vi.fn();
    const onError = vi.fn();
    const bag = createGPFlow({ employmentId, onSuccess, onError });
    await ready(bag);
    bag.goToStep('invite');

    const inviting = bag.sendInvite();
    try {
      await vi.waitFor(() => expect(pending.respond).toBeDefined());
      employmentId.set('employment-b');
      await ready(bag);
      employmentId.set('employment-1');
      await ready(bag);
      bag.goToStep('invite');

      expect(bag.isSubmitting()).toBe(false);
      await expect(bag.sendInvite()).resolves.toEqual({
        ...inviteContext,
        status: 'skipped',
        reason: 'busy',
      });
    } finally {
      pending.respond?.();
      await expect(inviting).resolves.toEqual({
        ...inviteContext,
        status: 'skipped',
        reason: 'employment-changed',
      });
    }

    expect(bag.isInvitationAccepted()).toBe(true);
    await expect(bag.sendInvite()).resolves.toEqual({
      ...inviteContext,
      status: 'skipped',
      reason: 'already-invited',
    });
    expect(invitations).toEqual(['employment-1']);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it.each([200, 422])(
    'does not emit an invitation response with HTTP %s after destroy',
    async (status) => {
      const { pending } = deferInvitation(status);
      let statusRequests = 0;
      server.use(
        http.get(
          'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
          () => {
            statusRequests += 1;
            return HttpResponse.json({ data: { steps: [] } });
          },
        ),
      );
      const injector = createEnvironmentInjector(
        [],
        TestBed.inject(EnvironmentInjector),
      );
      const onSuccess = vi.fn();
      const onError = vi.fn();
      const bag = runInInjectionContext(injector, () =>
        injectPayrollAdminOnboarding({
          companyId: signal('company-1'),
          countryCode: signal('PRI'),
          legalEntityId: signal('entity-1'),
          employmentId: signal('employment-1'),
          onSuccess,
          onError,
        }),
      );
      await ready(bag);
      bag.goToStep('invite');

      const inviting = bag.sendInvite();
      try {
        await vi.waitFor(() => expect(pending.respond).toBeDefined());
      } finally {
        injector.destroy();
        pending.respond?.();
      }
      await expect(inviting).resolves.toEqual({
        ...inviteContext,
        status: 'skipped',
        reason: 'employment-changed',
      });

      expect(statusRequests).toBe(1);
      expect(onSuccess).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
    },
  );

  it('clears invitation acceptance and invites the newly provided employment', async () => {
    const invitations: string[] = [];
    server.use(
      http.post(
        'https://gateway.test/v1/employments/:employmentId/invite',
        ({ params }) => {
          invitations.push(String(params.employmentId));
          return HttpResponse.json({ status: 'invited' });
        },
      ),
    );
    const employmentId = signal('employment-a');
    const bag = createGPFlow({ employmentId });
    await ready(bag);
    bag.goToStep('invite');
    TestBed.tick();
    await bag.sendInvite();
    expect(bag.isInvitationAccepted()).toBe(true);

    employmentId.set('employment-b');
    await ready(bag);
    expect(bag.isInvitationAccepted()).toBe(false);
    bag.goToStep('invite');
    TestBed.tick();
    await bag.sendInvite();

    expect(invitations).toEqual(['employment-a', 'employment-b']);
    expect(bag.isInvitationAccepted()).toBe(true);
  });

  it('keeps the standard step sequence when no employmentId is provided', async () => {
    acceptEmployment();
    const countryCode = signal('PRI');
    const bag = createGPFlow({ countryCode });
    await ready(bag);

    expect(bag.step()).toBe('select_country');
    expect(bag.employmentId()).toBeNull();

    fillName(bag);
    await bag.submit();
    await ready(bag);

    countryCode.set('USA');
    await ready(bag);

    expect(bag.step()).toBe('contract_details');
    bag.back();
    await ready(bag);
    expect(nameControl(bag).value).toBe('Example');
  });
});

describe('Global Payroll submit', () => {
  it('does not move to employment forms before the employment is created', async () => {
    const bag = createGPFlow();
    await ready(bag);

    for (const navigate of [
      bag.next,
      () => bag.goToStep('contract_details'),
      () => bag.goToStep('administrative_details'),
    ]) {
      navigate();
      TestBed.tick();
      expect(bag.step()).toBe('select_country');
      expect(bag.isLoading()).toBe(false);
    }
  });

  it('skips submit on invite without an employment', async () => {
    const bag = createGPFlow();
    await ready(bag);
    bag.goToStep('invite');

    await expect(bag.submit()).resolves.toEqual({
      status: 'skipped',
      reason: 'missing-employment',
      action: 'submit',
      step: 'invite',
      employmentId: null,
    });
  });

  it('returns invalid and sends nothing when a required field is missing', async () => {
    const requests = acceptEmployment();
    const bag = createGPFlow();
    await ready(bag);

    expect(await bag.submit()).toEqual({ ...createContext, status: 'invalid' });
    expect(requests).toHaveLength(0);
    expect(bag.step()).toBe('select_country');
  });

  it('skips a submit when another is already running', async () => {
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
    const submitting = bag.submit();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    expect(await bag.submit()).toEqual({
      ...createContext,
      status: 'skipped',
      reason: 'busy',
    });

    pending.respond?.();
    expect(await submitting).toEqual(createdResult);
  });

  it('resolves and emits the successful result of the saved step', async () => {
    acceptEmployment();
    const onSuccess = vi.fn();
    const bag = createGPFlow({ onSuccess });
    await ready(bag);
    fillName(bag);

    expect(await bag.submit()).toEqual(createdResult);
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(onSuccess).toHaveBeenCalledWith(createdResult);
    expect(bag.step()).toBe('contract_details');
  });

  it('resolves the failed result passed to onError when the step is refused', async () => {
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

    const result = await bag.submit();

    expect(onError).toHaveBeenCalledTimes(1);
    expect(result).toBe(onError.mock.calls[0][0]);
    expect(result).toMatchObject({
      ...createContext,
      status: 'failed',
      error: {
        error: { status: 422, body: errorBody },
        rawError: errorBody,
        fieldErrors: [
          {
            field: 'name',
            messages: ['is invalid'],
            userFriendlyLabel: 'name',
          },
          {
            field: 'provisional_start_date',
            messages: ['must be in the future'],
            userFriendlyLabel: 'provisional_start_date',
          },
        ],
      },
    });
    expect(onSuccess).not.toHaveBeenCalled();
    expect(bag.submitError()?.message).toBe(
      'provisional_start_date: must be in the future',
    );
  });

  it('skips sending an invitation without an employment', async () => {
    const bag = createGPFlow();
    await ready(bag);
    bag.goToStep('invite');

    await expect(bag.sendInvite()).resolves.toEqual({
      status: 'skipped',
      reason: 'missing-employment',
      action: 'sendInvite',
      step: 'invite',
      employmentId: null,
    });
  });

  it('resolves the invitation without rejecting when it fails', async () => {
    acceptEmployment();
    let invitations = 0;
    server.use(
      http.post(
        'https://gateway.test/v1/employments/:employmentId/invite',
        () => {
          invitations += 1;
          return invitations === 1
            ? HttpResponse.json(
                { message: 'The employee was already invited.' },
                { status: 422 },
              )
            : HttpResponse.json({ status: 'invited' });
        },
      ),
    );
    const onError = vi.fn();
    const bag = createGPFlow({ onError });
    await ready(bag);
    expect(bag.isInvitationAccepted()).toBe(false);
    fillName(bag);
    await bag.submit();
    bag.goToStep('invite');
    TestBed.tick();

    const result = await bag.sendInvite();
    expect(result).toMatchObject({ ...inviteContext, status: 'failed' });
    expect(result).toBe(onError.mock.calls[0][0]);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(bag.submitError()).not.toBeNull();
    expect(bag.step()).toBe('invite');
    expect(bag.isComplete()).toBe(false);
    expect(bag.isInvitationAccepted()).toBe(false);
    await vi.waitFor(() => {
      TestBed.tick();
      expect(bag.isSubmitting()).toBe(false);
    });

    await expect(bag.sendInvite()).resolves.toEqual(invitedResult);
    await vi.waitFor(() => expect(bag.isSubmitting()).toBe(false));
    await expect(bag.sendInvite()).resolves.toEqual({
      ...inviteContext,
      status: 'skipped',
      reason: 'already-invited',
    });

    expect(invitations).toBe(2);
    expect(bag.isInvitationAccepted()).toBe(true);
    expect(bag.isComplete()).toBe(false);
    expect(bag.submitError()).toBeNull();
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('resolves the invitation once it is sent', async () => {
    acceptEmployment();
    server.use(
      http.post(
        'https://gateway.test/v1/employments/:employmentId/invite',
        () => HttpResponse.json({ status: 'invited' }),
      ),
    );
    const acceptedAtSuccess: boolean[] = [];
    const onSuccess = vi.fn(() => {
      acceptedAtSuccess.push(bag.isInvitationAccepted());
    });
    const bag = createGPFlow({ onSuccess });
    await ready(bag);
    fillName(bag);
    await bag.submit();
    bag.goToStep('invite');
    TestBed.tick();

    expect(await bag.sendInvite()).toEqual(invitedResult);
    expect(onSuccess).toHaveBeenLastCalledWith(invitedResult);
    expect(acceptedAtSuccess).toEqual([false, true]);
    expect(bag.step()).toBe('invite');
    expect(bag.isComplete()).toBe(false);
  });

  it.each([
    { status: 200, initiallyComplete: false },
    { status: 200, initiallyComplete: true },
    { status: 503, initiallyComplete: true },
  ])(
    'publishes HTTP $status status before invitation success (initially complete: $initiallyComplete)',
    async ({ status, initiallyComplete }) => {
      queryClient.setDefaultOptions({
        queries: {
          retry: false,
          notifyOnChangeProps: ['data', 'error'],
          throwOnError: true,
        },
      });
      const pending: { respond?: () => void } = {};
      const completedSteps = [
        { type: 'completion', sub_steps: [{ status: 'completed' }] },
      ];
      let statusRequests = 0;
      let invitations = 0;
      acceptEmployment();
      server.use(
        http.get(
          'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
          async () => {
            statusRequests += 1;
            if (statusRequests === 1) {
              return HttpResponse.json({
                data: { steps: initiallyComplete ? completedSteps : [] },
              });
            }
            await new Promise<void>((resolve) => {
              pending.respond = resolve;
            });
            return status === 200
              ? HttpResponse.json({ data: { steps: completedSteps } })
              : HttpResponse.json(
                  { message: 'Onboarding status unavailable' },
                  { status },
                );
          },
        ),
        http.post(
          'https://gateway.test/v1/employments/:employmentId/invite',
          () => {
            invitations += 1;
            return HttpResponse.json({ status: 'invited' });
          },
        ),
      );
      const onSuccess = vi.fn((result: PayrollAdminCommandSuccess) => {
        if (result.action !== 'sendInvite') {
          return;
        }
        expect(bag.isComplete()).toBe(status === 200);
        expect(bag.apiSteps()).toEqual(status === 200 ? completedSteps : []);
        expect(bag.onboardingStatusError()?.message ?? null).toBe(
          status === 200 ? null : 'Onboarding status unavailable',
        );
        expect(bag.isFetchingOnboardingStatus()).toBe(false);
        expect(bag.isInvitationAccepted()).toBe(true);
      });
      const onError = vi.fn();
      const bag = createGPFlow({ onSuccess, onError });
      await ready(bag);
      fillName(bag);
      await bag.submit();
      await vi.waitFor(() => {
        TestBed.tick();
        expect(bag.isFetchingOnboardingStatus()).toBe(false);
        expect(statusRequests).toBe(1);
        expect(bag.isComplete()).toBe(initiallyComplete);
      });
      bag.goToStep('invite');
      TestBed.tick();

      const inviting = bag.sendInvite();
      try {
        await vi.waitFor(() => {
          TestBed.tick();
          expect(pending.respond).toBeDefined();
          expect(queryClient.isMutating()).toBe(0);
          expect(bag.isFetchingOnboardingStatus()).toBe(true);
        });
        expect(bag.isSubmitting()).toBe(true);
        expect(onSuccess).toHaveBeenCalledExactlyOnceWith(createdResult);
        expect(await bag.sendInvite()).toEqual({
          ...inviteContext,
          status: 'skipped',
          reason: 'busy',
        });
        expect(invitations).toBe(1);
        expect(bag.isSubmitting()).toBe(true);
      } finally {
        pending.respond?.();
        await expect(inviting).resolves.toEqual(invitedResult);
      }

      expect(bag.isSubmitting()).toBe(false);
      expect(onSuccess).toHaveBeenLastCalledWith(invitedResult);
      expect(onError).not.toHaveBeenCalled();
      expect(bag.loadError()).toBeNull();
      await expect(bag.sendInvite()).resolves.toEqual({
        ...inviteContext,
        status: 'skipped',
        reason: 'already-invited',
      });
    },
  );

  it('loads basic information for select_country and submits all three forms before invite', async () => {
    const schemas: string[] = [];
    const requests = acceptEmployment();
    const updates: unknown[] = [];
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/:form',
        ({ params }) => {
          schemas.push(String(params.form));
          return HttpResponse.json({ data: basicInformationSchema });
        },
      ),
      http.put(
        'https://gateway.test/v2/employments/:employmentId/:form',
        async ({ request }) => {
          updates.push(await request.json());
          return HttpResponse.json({ data: {} });
        },
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    expect(bag.step()).toBe('select_country');
    expect(bag.isComplete()).toBe(false);
    expect(schemas).toEqual(['global_payroll_basic_information']);

    fillName(bag);
    await bag.submit();
    expect(bag.step()).toBe('contract_details');
    await ready(bag);
    fillName(bag);
    await bag.submit();
    expect(bag.step()).toBe('administrative_details');
    await ready(bag);
    fillName(bag);
    await bag.submit();
    bag.next();

    expect(bag.step()).toBe('invite');
    expect(requests).toEqual([
      {
        type: 'global_payroll_employee',
        country_code: 'PRI',
        engaged_by_entity_slug: 'entity-1',
        basic_information: { name: 'Example' },
      },
    ]);
    expect(updates).toEqual([
      { contract_details: { name: 'Example' } },
      { administrative_details: { name: 'Example' } },
    ]);
    expect(schemas).toEqual([
      'global_payroll_basic_information',
      'global_payroll_contract_details',
      'global_payroll_administrative_details',
    ]);
  });

  it('keeps raw disabled values and the pre-validation snapshot when navigation happens during a save', async () => {
    const snapshot = vi.spyOn(stepState, 'setStepFieldValues');
    const pending: { respond?: () => void; body?: unknown } = {};
    let includeEarlierAnswer = true;
    const administrativeSchema = {
      ...basicInformationSchema,
      properties: {
        ...basicInformationSchema.properties,
        amount: {
          type: 'integer',
          title: 'Amount',
          'x-jsf-presentation': { inputType: 'money', currency: 'USD' },
        },
        payroll_reference: {
          type: 'string',
          title: 'Payroll reference',
          default: 'Locked reference',
          'x-jsf-presentation': { disabled: true },
        },
      },
    };
    acceptEmployment();
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_administrative_details',
        () =>
          HttpResponse.json({
            data: {
              ...administrativeSchema,
              properties: {
                ...administrativeSchema.properties,
                ...(includeEarlierAnswer
                  ? {
                      earlier_answer: {
                        type: 'string',
                        default: 'Earlier answer',
                      },
                    }
                  : {}),
              },
            },
          }),
      ),
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        () => HttpResponse.json({ data: {} }),
      ),
      http.put(
        'https://gateway.test/v2/employments/:employmentId/administrative-details',
        async ({ request }) => {
          pending.body = await request.json();
          await new Promise<void>((resolve) => {
            pending.respond = resolve;
          });
          return HttpResponse.json({ data: {} });
        },
      ),
    );
    const bag = createGPFlow();
    for (const step of ['select_country', 'contract_details']) {
      await ready(bag);
      expect(bag.step()).toBe(step);
      fillName(bag);
      await bag.submit();
    }
    await ready(bag);
    bag.next();
    includeEarlierAnswer = false;
    bag.goToStep('administrative_details');
    TestBed.tick();
    await queryClient.refetchQueries({
      queryKey: queryKey(
        gpFormSchemaOptionsWithVersion(
          TestBed.inject(REMOTE_CLIENT),
          'PRI',
          'global_payroll_administrative_details',
          'employment-1',
          'latest',
        ).queryKey,
      ),
      exact: true,
    });
    await vi.waitFor(() => {
      TestBed.tick();
      expect(bag.fields().map((field) => field.key)).toEqual([
        'name',
        'amount',
        'payroll_reference',
      ]);
    });
    fillName(bag);
    const amount = fieldControl(bag, 'amount');
    amount.setValue(123.45);
    const reference = bag
      .fields()
      .find((field) => field.key === 'payroll_reference')!.control!;
    await vi.waitFor(() => expect(reference.disabled).toBe(true));

    const submitting = bag.submit();
    amount.setValue(999.99);
    snapshot.mockClear();
    bag.next();
    expect(bag.step()).toBe('invite');
    expect(snapshot).not.toHaveBeenCalled();
    bag.goToStep('select_country');
    TestBed.tick();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());
    pending.respond?.();
    await submitting;

    expect(pending.body).toEqual({
      administrative_details: {
        name: 'Example',
        amount: 12345,
        payroll_reference: 'Locked reference',
      },
    });
    const steps = buildGPAdminSteps(false);
    expect(snapshot).toHaveBeenLastCalledWith(
      {
        currentStep: steps.invite,
        totalSteps: 4,
        values: {
          select_country: { name: 'Example' },
          contract_details: { name: 'Example' },
          administrative_details: {
            name: '',
            amount: '',
            payroll_reference: 'Locked reference',
            earlier_answer: 'Earlier answer',
          },
        },
      },
      {
        name: 'Example',
        amount: 123.45,
        payroll_reference: 'Locked reference',
        earlier_answer: 'Earlier answer',
      },
      'administrative_details',
    );
    expect(bag.step()).toBe('invite');
    snapshot.mockClear();
    bag.next();
    expect(snapshot).not.toHaveBeenCalled();
    expect(bag.step()).toBe('invite');
  });

  it.each([
    [
      'the first completion sub-step is completed',
      [
        {
          type: 'completion',
          sub_steps: [{ status: 'completed' }, { status: 'pending' }],
        },
      ],
      true,
    ],
    [
      'only a later completion sub-step is completed',
      [
        {
          type: 'completion',
          sub_steps: [{ status: 'pending' }, { status: 'completed' }],
        },
      ],
      false,
    ],
    [
      'the completion step is missing',
      [{ type: 'contract_details', sub_steps: [{ status: 'completed' }] }],
      false,
    ],
  ])(
    'refreshes completion after invitation when %s',
    async (_, steps, expected) => {
      let statusRequests = 0;
      let invitations = 0;
      server.use(
        http.get(
          'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
          () => {
            statusRequests += 1;
            return HttpResponse.json({
              data: { steps: statusRequests === 1 ? [] : steps },
            });
          },
        ),
        http.post(
          'https://gateway.test/v1/employments/:employmentId/invite',
          () => {
            invitations += 1;
            return HttpResponse.json({ status: 'invited' });
          },
        ),
      );
      acceptEmployment();
      const bag = createGPFlow();
      await ready(bag);
      expect(statusRequests).toBe(0);
      expect(bag.isComplete()).toBe(false);
      fillName(bag);
      await bag.submit();
      await vi.waitFor(() => {
        TestBed.tick();
        expect(
          queryClient.getQueryState(
            queryKey(['gp-admin', 'onboarding-steps', 'employment-1']),
          )?.status,
        ).toBe('success');
      });
      expect(bag.isComplete()).toBe(false);
      bag.goToStep('invite');
      TestBed.tick();

      await bag.sendInvite();
      await bag.sendInvite();

      expect(invitations).toBe(1);
      expect(bag.isInvitationAccepted()).toBe(true);

      await vi.waitFor(() => {
        TestBed.tick();
        expect(bag.isComplete()).toBe(expected);
      });

      expect(statusRequests).toBe(2);
      expect(bag.step()).toBe('invite');
      expect(bag.loadError()).toBeNull();
    },
  );

  it.each([false, true])(
    'reports a completion-query failure separately from invitation success with cached completion %s',
    async (cachedComplete) => {
      let statusRequests = 0;
      let invitations = 0;
      server.use(
        http.get(
          'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
          () => {
            statusRequests += 1;
            if (statusRequests === 3) {
              return HttpResponse.json({
                data: {
                  steps: [
                    { type: 'completion', sub_steps: [{ status: 'pending' }] },
                  ],
                },
              });
            }
            return (cachedComplete && statusRequests === 1) ||
              statusRequests > 3
              ? HttpResponse.json({
                  data: {
                    steps: [
                      {
                        type: 'completion',
                        sub_steps: [{ status: 'completed' }],
                      },
                    ],
                  },
                })
              : HttpResponse.json(
                  { message: 'Onboarding status unavailable' },
                  { status: 503 },
                );
          },
        ),
        http.post(
          'https://gateway.test/v1/employments/:employmentId/invite',
          () => {
            invitations += 1;
            return HttpResponse.json({ status: 'invited' });
          },
        ),
      );
      const employments = acceptEmployment();
      const onSuccess = vi.fn();
      const onError = vi.fn();
      const bag = createGPFlow({ onSuccess, onError });
      await ready(bag);
      fillName(bag);
      await bag.submit();
      await vi.waitFor(() => {
        TestBed.tick();
        expect(
          queryClient.getQueryState(
            queryKey(['gp-admin', 'onboarding-steps', 'employment-1']),
          )?.status,
        ).toBe(cachedComplete ? 'success' : 'error');
      });
      expect(bag.isComplete()).toBe(cachedComplete);
      bag.goToStep('invite');
      TestBed.tick();

      await expect(bag.sendInvite()).resolves.toEqual(invitedResult);

      await vi.waitFor(() => {
        TestBed.tick();
        expect(bag.onboardingStatusError()?.message).toBe(
          'Onboarding status unavailable',
        );
        expect(bag.apiSteps()).toEqual([]);
        expect(bag.isComplete()).toBe(false);
      });

      expect(bag.loadError()).toBeNull();
      expect(statusRequests).toBe(2);
      expect(onSuccess).toHaveBeenLastCalledWith(invitedResult);
      expect(onSuccess).toHaveBeenCalledTimes(2);
      expect(onError).not.toHaveBeenCalled();
      expect(bag.submitError()).toBeNull();
      expect(bag.step()).toBe('invite');
      expect(bag.isInvitationAccepted()).toBe(true);

      bag.goToStep('contract_details');
      TestBed.tick();
      expect(bag.isInvitationAccepted()).toBe(true);
      bag.goToStep('invite');
      TestBed.tick();

      await bag.refreshOnboardingStatus();
      await vi.waitFor(() => {
        TestBed.tick();
        expect(bag.isComplete()).toBe(false);
        expect(bag.onboardingStatusError()).toBeNull();
        expect(bag.isFetchingOnboardingStatus()).toBe(false);
      });
      expect(bag.isInvitationAccepted()).toBe(true);
      await bag.sendInvite();
      expect(invitations).toBe(1);

      await bag.refreshOnboardingStatus();
      await vi.waitFor(() => {
        TestBed.tick();
        expect(bag.isComplete()).toBe(true);
        expect(bag.onboardingStatusError()).toBeNull();
        expect(bag.isFetchingOnboardingStatus()).toBe(false);
      });

      expect(statusRequests).toBe(4);
      expect(invitations).toBe(1);
      expect(employments).toHaveLength(1);
      expect(bag.employmentId()).toBe('employment-1');
      expect(bag.step()).toBe('invite');
      expect(bag.isInvitationAccepted()).toBe(true);
      expect(onSuccess).toHaveBeenCalledTimes(2);
      expect(onError).not.toHaveBeenCalled();
    },
  );

  it('keeps the contract form usable after an initial status failure without losing its values or employment', async () => {
    const employments = acceptEmployment();
    let contract: unknown;
    server.use(
      http.get(
        'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
        () =>
          HttpResponse.json(
            { message: 'Onboarding status unavailable' },
            { status: 500 },
          ),
      ),
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        async ({ request }) => {
          contract = await request.json();
          return HttpResponse.json({ data: {} });
        },
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag);
    await bag.submit();
    await ready(bag);
    const name = fieldControl(bag, 'name');
    name.setValue('Retained contract value');
    await vi.waitFor(() => {
      TestBed.tick();
      expect(
        queryClient.getQueryState(
          queryKey(['gp-admin', 'onboarding-steps', 'employment-1']),
        )?.status,
      ).toBe('error');
    });

    expect(bag.loadError()).toBeNull();
    expect(bag.onboardingStatusError()?.message).toBe(
      'Onboarding status unavailable',
    );
    expect(bag.step()).toBe('contract_details');
    await bag.refreshOnboardingStatus();

    expect(bag.fields().find((field) => field.key === 'name')!.control).toBe(
      name,
    );
    expect(name.value).toBe('Retained contract value');
    expect(bag.employmentId()).toBe('employment-1');
    await bag.submit();

    expect(contract).toEqual({
      contract_details: { name: 'Retained contract value' },
    });
    expect(employments).toHaveLength(1);
    expect(bag.step()).toBe('administrative_details');
  });

  it('loads steps for the created employment and refreshes them without initial loading again', async () => {
    const pending: { respond?: () => void } = {};
    function respondToStatusRequest() {
      const respond = pending.respond;
      pending.respond = undefined;
      respond?.();
    }
    const requests: string[] = [];
    const steps = [
      { type: 'completion', sub_steps: [{ status: 'completed' }] },
    ];
    acceptEmployment();
    server.use(
      http.get(
        'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
        async ({ request }) => {
          requests.push(new URL(request.url).pathname);
          await new Promise<void>((resolve) => {
            pending.respond = resolve;
          });
          return HttpResponse.json({ data: { steps } });
        },
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag);
    await bag.submit();

    try {
      await vi.waitFor(() => {
        TestBed.tick();
        expect(pending.respond).toBeDefined();
      });
      bag.goToStep('invite');
      TestBed.tick();
      expect(bag.isLoading()).toBe(true);
      expect(bag.apiSteps()).toEqual([]);
      expect(bag.isComplete()).toBe(false);
    } finally {
      respondToStatusRequest();
    }
    await ready(bag);

    expect(requests).toEqual(['/v1/employments/employment-1/onboarding-steps']);
    expect(bag.apiSteps()).toEqual(steps);
    expect(bag.isComplete()).toBe(true);

    const refreshing = bag.refreshOnboardingStatus();
    try {
      await vi.waitFor(() => {
        TestBed.tick();
        expect(pending.respond).toBeDefined();
        expect(bag.isFetchingOnboardingStatus()).toBe(true);
      });
      expect(bag.isLoading()).toBe(false);
    } finally {
      respondToStatusRequest();
      await refreshing;
    }

    expect(requests).toEqual([
      '/v1/employments/employment-1/onboarding-steps',
      '/v1/employments/employment-1/onboarding-steps',
    ]);
  });

  it.each([
    'select_country',
    'contract_details',
    'administrative_details',
  ] as const)(
    'waits for refreshed steps before resolving the saved %s response',
    async (submittedStep) => {
      const pending: { respond?: () => void } = {};
      let statusRequests = 0;
      const savedResponse = { data: { saved: true } };
      acceptEmployment();
      server.use(
        http.put(
          'https://gateway.test/v2/employments/:employmentId/:form',
          () => HttpResponse.json(savedResponse),
        ),
        http.get(
          'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
          async () => {
            statusRequests += 1;
            if (statusRequests === 1) {
              return HttpResponse.json({ data: { steps: [] } });
            }
            await new Promise<void>((resolve) => {
              pending.respond = resolve;
            });
            return HttpResponse.json({
              data: {
                steps: [
                  {
                    type: 'completion',
                    sub_steps: [{ status: 'completed' }],
                  },
                ],
              },
            });
          },
        ),
      );
      const onSuccess = vi.fn();
      const bag = createGPFlow({ onSuccess });
      await ready(bag);
      fillName(bag);
      await bag.submit();
      await ready(bag);
      expect(statusRequests).toBe(1);
      bag.goToStep(submittedStep);
      await ready(bag);
      fillName(bag);

      const submitting = bag.submit();
      try {
        await vi.waitFor(() => {
          TestBed.tick();
          expect(pending.respond).toBeDefined();
          expect(queryClient.isMutating()).toBe(0);
        });
        expect(bag.isSubmitting()).toBe(true);
        expect(bag.step()).toBe(submittedStep);
        expect(onSuccess).toHaveBeenCalledTimes(1);
      } finally {
        pending.respond?.();
        await expect(submitting).resolves.toEqual({
          action: 'submit',
          step: submittedStep,
          employmentId: 'employment-1',
          status: 'succeeded',
          response: savedResponse,
        });
      }

      await vi.waitFor(() => {
        TestBed.tick();
        expect(bag.isComplete()).toBe(true);
      });
      expect(statusRequests).toBe(2);
      expect(onSuccess).toHaveBeenLastCalledWith(await submitting);
    },
  );

  it.each(
    (
      ['select_country', 'contract_details', 'administrative_details'] as const
    ).flatMap((submittedStep) =>
      [1, 2].map((overlaps) => [submittedStep, overlaps] as const),
    ),
  )(
    'waits for the latest status after saving %s with %i overlapping refreshes',
    async (submittedStep, overlaps) => {
      const pending = new Map<number, () => void>();
      function respondToStatusRequest(request: number) {
        const respond = pending.get(request);
        pending.delete(request);
        respond?.();
      }
      let statusRequests = 0;
      const savedResponse = { data: { saved: true } };
      acceptEmployment();
      server.use(
        http.put(
          'https://gateway.test/v2/employments/:employmentId/:form',
          () => HttpResponse.json(savedResponse),
        ),
        http.get(
          'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
          async () => {
            const request = ++statusRequests;
            if (request === 1) {
              return HttpResponse.json({ data: { steps: [] } });
            }
            await new Promise<void>((resolve) => {
              pending.set(request, resolve);
            });
            return HttpResponse.json({
              data: {
                steps: [
                  {
                    type: 'completion',
                    sub_steps: [{ status: 'completed' }],
                  },
                ],
              },
            });
          },
        ),
      );
      const onSuccess = vi.fn();
      const bag = createGPFlow({ onSuccess });
      await ready(bag);
      fillName(bag);
      await bag.submit();
      await ready(bag);
      expect(statusRequests).toBe(1);
      bag.goToStep(submittedStep);
      await ready(bag);
      fillName(bag);

      const submitting = bag.submit();
      const refreshes: Promise<void>[] = [];
      const settledRefreshes: number[] = [];
      try {
        await vi.waitFor(() => {
          TestBed.tick();
          expect(pending.has(2)).toBe(true);
          expect(queryClient.isMutating()).toBe(0);
        });
        for (let index = 0; index < overlaps; index += 1) {
          const refreshing = bag.refreshOnboardingStatus();
          refreshes.push(
            refreshing.then(() => {
              settledRefreshes.push(index);
            }),
          );
          await vi.waitFor(() => {
            TestBed.tick();
            expect(pending.has(index + 3)).toBe(true);
            expect(bag.isFetchingOnboardingStatus()).toBe(true);
          });
          expect(bag.isSubmitting()).toBe(true);
          expect(bag.step()).toBe(submittedStep);
          expect(bag.isComplete()).toBe(false);
          expect(onSuccess).toHaveBeenCalledTimes(1);
          expect(settledRefreshes).toEqual([]);
        }

        respondToStatusRequest(overlaps + 2);
        await expect(submitting).resolves.toEqual({
          action: 'submit',
          step: submittedStep,
          employmentId: 'employment-1',
          status: 'succeeded',
          response: savedResponse,
        });
        await Promise.all(refreshes);
        await vi.waitFor(() => {
          TestBed.tick();
          expect(bag.isComplete()).toBe(true);
        });
        expect(statusRequests).toBe(overlaps + 2);
        expect(onSuccess).toHaveBeenCalledTimes(2);
        expect(onSuccess).toHaveBeenLastCalledWith(await submitting);
        expect(settledRefreshes).toHaveLength(overlaps);
      } finally {
        for (const request of pending.keys()) {
          respondToStatusRequest(request);
        }
        await Promise.all([submitting, ...refreshes]);
      }
    },
  );

  it.each(['company', 'employment', 'destroy'] as const)(
    'releases an invitation waiting for a superseding status refresh on %s',
    async (change) => {
      let statusRequests = 0;
      let respondToReplacement: (() => void) | undefined;
      let notifyFirstRefresh: (() => void) | undefined;
      server.use(
        http.get(
          'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
          async ({ params }) => {
            if (
              params.employmentId === 'employment-1' &&
              ++statusRequests === 3
            ) {
              await new Promise<void>((resolve) => {
                respondToReplacement = resolve;
              });
            }
            return HttpResponse.json({ data: { steps: [] } });
          },
        ),
        http.post(
          'https://gateway.test/v1/employments/:employmentId/invite',
          () => HttpResponse.json({ status: 'invited' }),
        ),
      );
      const companyId = signal('company-1');
      const employmentId = signal('employment-1');
      const injector = createEnvironmentInjector(
        [],
        TestBed.inject(EnvironmentInjector),
      );
      const onSuccess = vi.fn();
      const onError = vi.fn();
      const bag = runInInjectionContext(injector, () =>
        injectPayrollAdminOnboarding({
          companyId,
          employmentId,
          countryCode: signal('PRI'),
          legalEntityId: signal('entity-1'),
          onSuccess,
          onError,
        }),
      );
      let inviting: ReturnType<typeof bag.sendInvite> | undefined;
      let replacement:
        | ReturnType<typeof bag.refreshOnboardingStatus>
        | undefined;
      try {
        await ready(bag);
        bag.goToStep('invite');
        vi.spyOn(notifyManager, 'schedule').mockImplementationOnce((notify) => {
          notifyFirstRefresh = notify;
        });
        inviting = bag.sendInvite();
        const finished = vi.fn();
        void inviting.then(finished);
        await vi.waitFor(() => expect(notifyFirstRefresh).toBeDefined());
        expect(statusRequests).toBe(2);
        replacement = bag.refreshOnboardingStatus();
        await vi.waitFor(() => expect(respondToReplacement).toBeDefined());
        expect(finished).not.toHaveBeenCalled();

        switch (change) {
          case 'company':
            companyId.set('company-2');
            break;
          case 'employment':
            employmentId.set('employment-2');
            break;
          case 'destroy':
            injector.destroy();
            break;
        }

        await vi.waitFor(() => {
          expect(finished).toHaveBeenCalledExactlyOnceWith({
            ...inviteContext,
            status: 'skipped',
            reason: 'employment-changed',
          });
        });
        expect(onSuccess).not.toHaveBeenCalled();
        expect(onError).not.toHaveBeenCalled();
      } finally {
        notifyFirstRefresh?.();
        respondToReplacement?.();
        if (!injector.destroyed) {
          injector.destroy();
        }
        await Promise.all([inviting, replacement]);
      }
    },
  );

  it('skips a queued status refetch after switching companies', async () => {
    const status = vi.fn(() => HttpResponse.json({ data: { steps: [] } }));
    server.use(
      http.get(
        'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
        status,
      ),
    );
    const companyId = signal('company-1');
    const bag = createGPFlow({
      companyId,
      employmentId: signal('employment-1'),
    });
    await ready(bag);
    expect(status).toHaveBeenCalledOnce();

    const refreshing = bag.refreshOnboardingStatus();
    companyId.set('company-2');
    await refreshing;
    await ready(bag);

    expect(bag.employmentId()).toBeNull();
    expect(status).toHaveBeenCalledOnce();
  });

  it('does not refresh status before an employment exists', async () => {
    let statusRequests = 0;
    server.use(
      http.get(
        'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
        () => {
          statusRequests += 1;
          return HttpResponse.json({ data: { steps: [] } });
        },
      ),
    );
    const employments = acceptEmployment();
    const bag = createGPFlow();
    await ready(bag);

    await expect(bag.refreshOnboardingStatus()).resolves.toBeUndefined();
    TestBed.tick();

    expect(statusRequests).toBe(0);
    expect(employments).toHaveLength(0);
    expect(bag.apiSteps()).toEqual([]);
    expect(bag.isComplete()).toBe(false);
    expect(bag.onboardingStatusError()).toBeNull();
    expect(bag.isFetchingOnboardingStatus()).toBe(false);
  });

  it('starts a fresh status request after invitation while the initial request is still pending', async () => {
    const pending: { respond?: () => void } = {};
    let statusRequests = 0;
    let receivedInitial: () => void = () => {};
    const initialResponse = new Promise<void>((resolve) => {
      receivedInitial = resolve;
    });
    const onResponse = ({ response }: { response: Response }) => {
      if (response.headers.get('x-status-snapshot') === 'initial') {
        receivedInitial();
      }
    };
    const employments = acceptEmployment();
    let invitations = 0;
    server.use(
      http.get(
        'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
        async () => {
          statusRequests += 1;
          if (statusRequests === 1) {
            await new Promise<void>((resolve) => {
              pending.respond = resolve;
            });
            return HttpResponse.json(
              {
                data: {
                  steps: [
                    { type: 'completion', sub_steps: [{ status: 'pending' }] },
                  ],
                },
              },
              {
                headers: { 'x-status-snapshot': 'initial' },
              },
            );
          }
          return HttpResponse.json({
            data: {
              steps: [
                { type: 'completion', sub_steps: [{ status: 'completed' }] },
              ],
            },
          });
        },
      ),
      http.post(
        'https://gateway.test/v1/employments/:employmentId/invite',
        () => {
          invitations += 1;
          return HttpResponse.json({ status: 'invited' });
        },
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag);
    await bag.submit();
    await vi.waitFor(() => {
      TestBed.tick();
      expect(pending.respond).toBeDefined();
    });
    bag.goToStep('invite');
    TestBed.tick();
    server.events.on('response:mocked', onResponse);

    const inviting = bag.sendInvite();
    try {
      await vi.waitFor(() => expect(statusRequests).toBe(2));
      await inviting;
      await vi.waitFor(() => {
        TestBed.tick();
        expect(bag.isComplete()).toBe(true);
      });
    } finally {
      pending.respond?.();
      await inviting;
      await initialResponse;
      server.events.removeListener('response:mocked', onResponse);
    }

    TestBed.tick();
    expect(bag.isComplete()).toBe(true);
    expect(bag.employmentId()).toBe('employment-1');
    expect(invitations).toBe(1);
    expect(employments).toHaveLength(1);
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
    await bag.submit();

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

  it('uses the legal entity selected when submission started', async () => {
    const creates = acceptEmployment();
    const legalEntityId = signal('entity-first');
    const bag = createGPFlow({ legalEntityId });
    await ready(bag);
    fillName(bag);

    const submitting = bag.submit();
    legalEntityId.set('entity-second');
    await submitting;

    expect(creates).toEqual([
      {
        type: 'global_payroll_employee',
        country_code: 'PRI',
        engaged_by_entity_slug: 'entity-first',
        basic_information: { name: 'Example' },
      },
    ]);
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
    const result = await bag.submit();

    expect(result).toMatchObject({
      status: 'failed',
      error: { error: { message: noLegalEntityMessage } },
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
    const result = await bag.submit();

    expect(result).toMatchObject({
      status: 'failed',
      error: { error: { message: noLegalEntityMessage } },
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
    await bag.submit();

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

  it('does not fetch the list or schema again when the window regains focus', async () => {
    let listRequests = 0;
    let schemaRequests = 0;
    server.use(
      http.get(
        'https://gateway.test/v1/companies/:companyId/legal-entities',
        () => {
          listRequests += 1;
          return HttpResponse.json({ data: { legal_entities: [] } });
        },
      ),
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_basic_information',
        () => {
          schemaRequests += 1;
          return HttpResponse.json({ data: basicInformationSchema });
        },
      ),
    );
    const bag = createGPFlow();
    let sentinelFetches = 0;
    TestBed.runInInjectionContext(() =>
      injectQuery(() => ({
        queryKey: ['focus-sentinel'],
        queryFn: async () => ++sentinelFetches,
        refetchOnWindowFocus: 'always',
      })),
    );
    await ready(bag);
    await vi.waitFor(() => expect(sentinelFetches).toBe(1));
    const client = TestBed.inject(REMOTE_CLIENT);
    const fetchedQueries: Query[] = [];
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'fetch') {
        fetchedQueries.push(event.query);
      }
    });

    focusManager.setFocused(false);
    focusManager.setFocused(true);
    await vi.waitFor(() => expect(sentinelFetches).toBe(2));
    unsubscribe();
    await Promise.all(fetchedQueries.map((query) => query.promise));

    const fetchedKeys = fetchedQueries.map((query) => query.queryKey);
    expect(fetchedKeys).not.toContainEqual(
      queryKey(
        gpFormSchemaOptionsWithVersion(
          client,
          'PRI',
          'global_payroll_basic_information',
          undefined,
          'latest',
        ).queryKey,
      ),
    );
    expect(fetchedKeys).not.toContainEqual(
      queryKey(gpLegalEntitiesOptions(client, 'company-1').queryKey),
    );
    expect(listRequests).toBe(1);
    expect(schemaRequests).toBe(1);
  });
});

describe('Global Payroll back navigation', () => {
  it('restores the typed name on select_country when going back from contract_details', async () => {
    acceptEmployment();
    const basicSchemaRequests: (string | null)[] = [];
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_basic_information',
        ({ request }) => {
          basicSchemaRequests.push(
            new URL(request.url).searchParams.get('json_schema_version'),
          );
          return HttpResponse.json({ data: basicInformationSchema });
        },
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag, 'Ada Lovelace');
    await bag.submit();
    expect(bag.step()).toBe('contract_details');
    await ready(bag);

    bag.back();
    expect(bag.step()).toBe('select_country');
    await ready(bag);

    expect(nameControl(bag).value).toBe('Ada Lovelace');
    expect(basicSchemaRequests).toEqual(['latest']);
    expect(
      queryClient.getQueryState(
        queryKey([
          'gp-form-schema',
          'PRI',
          'global_payroll_basic_information',
          undefined,
          'latest',
        ]),
      ),
    ).toMatchObject({ status: 'success', fetchStatus: 'idle' });
  });

  it('updates basic information with PUT instead of creating a second employment when resubmitting select_country after back', async () => {
    const creates = acceptEmployment();
    const updates: unknown[] = [];
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/basic-information',
        async ({ params, request }) => {
          updates.push({
            employmentId: params.employmentId,
            body: await request.json(),
          });
          return HttpResponse.json({ data: { updated: true } });
        },
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag, 'Ada Lovelace');
    await bag.submit();
    await ready(bag);

    bag.back();
    await ready(bag);
    fillName(bag, 'Ada Byron');
    await bag.submit();

    expect(creates).toHaveLength(1);
    expect(updates).toEqual([
      {
        employmentId: 'employment-1',
        body: { basic_information: { name: 'Ada Byron' } },
      },
    ]);
    expect(bag.employmentId()).toBe('employment-1');
    expect(bag.step()).toBe('contract_details');
  });

  it('retains values typed on contract_details after going back and moving forward again', async () => {
    acceptEmployment();
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/basic-information',
        () => HttpResponse.json({ data: { updated: true } }),
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag, 'Ada Lovelace');
    await bag.submit();
    await ready(bag);

    fillName(bag, 'Senior Engineer');
    bag.back();
    await ready(bag);
    expect(nameControl(bag).value).toBe('Ada Lovelace');

    await bag.submit();
    expect(bag.step()).toBe('contract_details');
    await ready(bag);

    expect(nameControl(bag).value).toBe('Senior Engineer');
  });

  it('does nothing when back is called on select_country', async () => {
    server.use(
      http.post('https://gateway.test/v1/employments', () =>
        HttpResponse.json({ message: 'Invalid request' }, { status: 422 }),
      ),
    );
    const snapshot = vi.spyOn(stepState, 'setStepFieldValues');
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag);
    await bag.submit();
    expect(bag.submitError()?.message).toBe('Invalid request');

    bag.back();
    TestBed.tick();

    expect(bag.step()).toBe('select_country');
    expect(bag.submitError()?.message).toBe('Invalid request');
    expect(snapshot).not.toHaveBeenCalled();
  });

  it('does nothing when back is called while a submission is pending', async () => {
    const pendingContract: { respond?: () => void } = {};
    const pendingInvite: { respond?: () => void } = {};
    acceptEmployment();
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        async () => {
          await new Promise<void>((resolve) => {
            pendingContract.respond = resolve;
          });
          return HttpResponse.json({ data: {} });
        },
      ),
      http.post(
        'https://gateway.test/v1/employments/:employmentId/invite',
        async () => {
          await new Promise<void>((resolve) => {
            pendingInvite.respond = resolve;
          });
          return HttpResponse.json({ status: 'invited' });
        },
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag);
    await bag.submit();
    await ready(bag);
    fillName(bag, 'Contract draft');

    const submitting = bag.submit();
    await vi.waitFor(() => expect(pendingContract.respond).toBeDefined());
    bag.back();
    TestBed.tick();
    expect(bag.step()).toBe('contract_details');

    pendingContract.respond?.();
    await submitting;
    expect(bag.step()).toBe('administrative_details');
    await vi.waitFor(() => {
      TestBed.tick();
      expect(bag.isSubmitting()).toBe(false);
    });

    bag.goToStep('invite');
    TestBed.tick();
    const inviting = bag.sendInvite();
    await vi.waitFor(() => expect(pendingInvite.respond).toBeDefined());
    bag.back();
    TestBed.tick();
    expect(bag.step()).toBe('invite');

    pendingInvite.respond?.();
    await inviting;
  });

  it('clears the submit error when going back from a rejected step', async () => {
    acceptEmployment();
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        () =>
          HttpResponse.json(
            { errors: { contract_details: { name: ['is invalid'] } } },
            { status: 422 },
          ),
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag);
    await bag.submit();
    await ready(bag);
    fillName(bag, 'Bad contract');
    await bag.submit();
    expect(bag.submitError()).not.toBeNull();
    expect(nameControl(bag).errors).toEqual({ server: 'is invalid' });

    bag.back();
    TestBed.tick();

    expect(bag.step()).toBe('select_country');
    expect(bag.submitError()).toBeNull();
  });

  it('restores administrative details values when going back from invite', async () => {
    acceptEmployment();
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        () => HttpResponse.json({ data: {} }),
      ),
      http.put(
        'https://gateway.test/v2/employments/:employmentId/administrative-details',
        () => HttpResponse.json({ data: {} }),
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag, 'Ada Lovelace');
    await bag.submit();
    await ready(bag);
    fillName(bag, 'Contract value');
    await bag.submit();
    await ready(bag);
    fillName(bag, 'Administrative value');
    await bag.submit();
    expect(bag.step()).toBe('invite');

    bag.back();
    expect(bag.step()).toBe('administrative_details');
    await ready(bag);

    expect(nameControl(bag).value).toBe('Administrative value');
  });

  it('preserves money fields and cleared defaults across back and forward navigation on contract_details', async () => {
    const contractSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        annual_gross_salary: {
          title: 'Annual gross salary',
          type: ['integer', 'null'],
          'x-jsf-presentation': { inputType: 'money', currency: 'USD' },
        },
        signing_bonus: {
          title: 'Signing bonus',
          type: ['integer', 'null'],
          'x-jsf-presentation': { inputType: 'money', currency: 'USD' },
        },
        note: {
          title: 'Note',
          type: 'string',
          default: 'Default note',
        },
      },
      required: ['annual_gross_salary'],
    };
    const contractUpdates: unknown[] = [];
    acceptEmployment();
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_contract_details',
        () => HttpResponse.json({ data: contractSchema }),
      ),
      http.put(
        'https://gateway.test/v2/employments/:employmentId/basic-information',
        () => HttpResponse.json({ data: { updated: true } }),
      ),
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        async ({ request }) => {
          contractUpdates.push(await request.json());
          return HttpResponse.json({ data: {} });
        },
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag, 'Ada Lovelace');
    await bag.submit();
    await ready(bag);

    const control = (key: string) => fieldControl(bag, key);

    expect(control('note').value).toBe('Default note');
    control('annual_gross_salary').setValue('50000');
    control('note').setValue('');

    bag.back();
    await ready(bag);
    await bag.submit();
    expect(bag.step()).toBe('contract_details');
    await ready(bag);

    expect(control('annual_gross_salary').value).toBe('50000');
    expect(control('signing_bonus').value).toBe('');
    expect(control('note').value).toBe('');

    await bag.submit();
    expect(contractUpdates).toEqual([
      {
        contract_details: {
          annual_gross_salary: 5000000,
        },
      },
    ]);
  });

  it('restores administrative details values when skipping with goToStep and going back', async () => {
    acceptEmployment();
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        () => HttpResponse.json({ data: {} }),
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag, 'Ada Lovelace');
    await bag.submit();
    await ready(bag);
    fillName(bag, 'Contract value');
    await bag.submit();
    await ready(bag);
    expect(bag.step()).toBe('administrative_details');

    fillName(bag, 'Skipped draft');
    bag.goToStep('invite');
    TestBed.tick();
    expect(bag.step()).toBe('invite');

    bag.back();
    expect(bag.step()).toBe('administrative_details');
    await ready(bag);

    expect(nameControl(bag).value).toBe('Skipped draft');
  });

  it('keeps the active control, unsaved edits and server error when a schema refetch returns an unchanged schema', async () => {
    const basicWithEmailSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        name: { type: 'string', title: 'Name' },
        email: { type: 'string', title: 'Email' },
      },
      required: ['name'],
    };
    let schemaFetches = 0;
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_basic_information',
        () => {
          schemaFetches += 1;
          return HttpResponse.json({ data: basicWithEmailSchema });
        },
      ),
      http.post('https://gateway.test/v1/employments', () =>
        HttpResponse.json(
          {
            errors: {
              basic_information: { email: ['is already taken'] },
            },
          },
          { status: 422 },
        ),
      ),
    );
    const bag = createGPFlow();
    await ready(bag);

    const control = (key: string) => fieldControl(bag, key);

    const name = control('name');
    const email = control('email');
    name.setValue('Ada Lovelace');
    email.setValue('ada@example.com');
    await bag.submit();

    expect(email.errors).toEqual({ server: 'is already taken' });
    expect(bag.submitError()?.message).toBe('Some fields need a correction.');

    name.setValue('Unsaved draft');

    const client = TestBed.inject(REMOTE_CLIENT);
    await queryClient.refetchQueries({
      queryKey: queryKey(
        gpFormSchemaOptionsWithVersion(
          client,
          'PRI',
          'global_payroll_basic_information',
          undefined,
          'latest',
        ).queryKey,
      ),
    });
    TestBed.tick();

    expect(schemaFetches).toBe(2);
    expect(control('name')).toBe(name);
    expect(control('email')).toBe(email);
    expect(name.value).toBe('Unsaved draft');
    expect(email.errors).toEqual({ server: 'is already taken' });
    expect(bag.submitError()?.message).toBe('Some fields need a correction.');
  });

  it('clears loadError immediately when going back from a step whose schema failed to load', async () => {
    acceptEmployment();
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_contract_details',
        () =>
          HttpResponse.json(
            { message: 'Contract schema unavailable' },
            { status: 500 },
          ),
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    fillName(bag, 'Ada Lovelace');
    await bag.submit();
    expect(bag.step()).toBe('contract_details');

    await vi.waitFor(() => {
      TestBed.tick();
      expect(bag.loadError()).not.toBeNull();
    });
    expect(bag.isLoading()).toBe(false);

    bag.back();

    expect(bag.step()).toBe('select_country');
    expect(bag.loadError()).toBeNull();
    expect(bag.isLoading()).toBe(true);

    await ready(bag);
    expect(bag.loadError()).toBeNull();
    expect(nameControl(bag).value).toBe('Ada Lovelace');
  });

  it('clears loadError when moving to invite after receiving a null basic information schema', async () => {
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_basic_information',
        () => HttpResponse.json(null),
      ),
    );
    const bag = createGPFlow();
    await vi.waitFor(() => {
      TestBed.tick();
      expect(bag.loadError()).toBeInstanceOf(RequestError);
      expect(bag.isLoading()).toBe(false);
    });

    bag.goToStep('invite');

    expect(bag.step()).toBe('invite');
    expect(bag.loadError()).toBeNull();
    expect(bag.isLoading()).toBe(false);

    TestBed.tick();
    await Promise.resolve();
    TestBed.tick();

    expect(bag.loadError()).toBeNull();
    expect(bag.isLoading()).toBe(false);
  });
});

function fieldControl(bag: ReturnType<typeof createGPFlow>, key: string) {
  const field = bag.fields().find((field) => field.key === key);
  if (field?.kind !== 'leaf') {
    throw new Error(`The leaf field ${key} is not shown`);
  }
  return field.control;
}

describe('Global Payroll country picker', () => {
  const countryField = {
    type: 'string',
    title: 'Country',
    oneOf: [
      { const: 'PRT', title: 'Portugal' },
      { const: 'ESP', title: 'Spain' },
    ],
  };
  const allowanceField = {
    title: 'Allowance',
    type: ['integer', 'null'],
    'x-jsf-presentation': { inputType: 'money', currency: 'EUR' },
  };

  let countriesRequests: number;
  let basicSchemaRequests: string[];
  let basicSchemaEmployments: (string | null)[];

  beforeEach(() => {
    countriesRequests = 0;
    basicSchemaRequests = [];
    basicSchemaEmployments = [];
    server.use(
      http.get('https://gateway.test/v1/countries', () => {
        countriesRequests += 1;
        return HttpResponse.json({
          data: [
            { code: 'PRT', name: 'Portugal', eor_onboarding: true },
            { code: 'ESP', name: 'Spain', eor_onboarding: false },
          ],
        });
      }),
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_basic_information',
        ({ params, request }) => {
          basicSchemaRequests.push(String(params.countryCode));
          basicSchemaEmployments.push(
            new URL(request.url).searchParams.get('employment_id'),
          );
          const field =
            params.countryCode === 'PRT' ? 'tax_identification_number' : 'nie';
          return HttpResponse.json({
            data: {
              ...basicInformationSchema,
              properties: {
                country_code: countryField,
                [field]: { type: 'string', title: field },
                allowance: allowanceField,
                ...basicInformationSchema.properties,
              },
              'x-jsf-order': ['country_code', field, 'name', 'allowance'],
              required: ['name', field],
            },
          });
        },
      ),
    );
  });

  it.each(['PRT', 'ESP'])(
    'submits the basic information for %s after starting without a country',
    async (country) => {
      const requests = acceptEmployment();
      const initialValues = signal<PayrollAdminInitialValues>({
        basic_information: { name: 'Ada', allowance: 100 },
      });
      const bag = createGPFlow({
        countryCode: signal(undefined),
        initialValues,
      });
      await ready(bag);

      expect(bag.fields().map((field) => field.key)).toEqual(['country_code']);
      expect(countriesRequests).toBe(1);
      expect(basicSchemaRequests).toEqual([]);

      const picker = fieldControl(bag, 'country_code');
      picker.setValue('PRT');
      expect(bag.countryCode()).toBe('PRT');
      await ready(bag);

      expect(bag.fields().map((field) => field.key)).toEqual([
        'country_code',
        'tax_identification_number',
        'name',
        'allowance',
      ]);
      expect(basicSchemaRequests).toEqual(['PRT']);
      expect(fieldControl(bag, 'allowance').value).toBe(100);
      fieldControl(bag, 'allowance').setValue('125');
      fieldControl(bag, 'tax_identification_number').setValue('1234');
      if (country === 'ESP') {
        const submitting = bag.submit();
        fieldControl(bag, 'country_code').setValue('ESP');
        expect(bag.fields()).toEqual([]);
        await expect(submitting).resolves.toMatchObject({
          status: 'skipped',
          reason: 'form-changed',
        });
        await expect(bag.submit()).resolves.toMatchObject({
          status: 'skipped',
          reason: 'form-unavailable',
        });
        expect(requests).toEqual([]);
        await ready(bag);

        expect(bag.fields().map((field) => field.key)).toEqual([
          'country_code',
          'nie',
          'name',
          'allowance',
        ]);
        expect(basicSchemaRequests).toEqual(['PRT', 'ESP']);
        expect(fieldControl(bag, 'allowance').value).toBe('125');
        fieldControl(bag, 'nie').setValue('5678');
      }

      picker.setValue(country === 'PRT' ? 'ESP' : 'PRT');
      initialValues.set({ basic_information: { name: 'Updated default' } });
      expect(fieldControl(bag, 'country_code').value).toBe(country);
      expect(bag.countryCode()).toBe(country);

      await bag.submit();

      expect(requests).toEqual([
        {
          type: 'global_payroll_employee',
          country_code: country,
          engaged_by_entity_slug: 'entity-1',
          basic_information: {
            country_code: country,
            name: 'Ada',
            allowance: 12500,
            ...(country === 'PRT'
              ? { tax_identification_number: '1234' }
              : { nie: '5678' }),
          },
        },
      ]);

      await ready(bag);
      bag.back();
      await ready(bag);
      expect(fieldControl(bag, 'country_code').value).toBe(country);
      expect(fieldControl(bag, 'allowance').value).toBe('125');
    },
  );

  it.each([
    ['countryCode', 'PRT', 'ESP', 'PRT'],
    ['the initial country', undefined, 'ESP', 'ESP'],
    ['the initial country with a blank input', '', 'ESP', 'ESP'],
  ])(
    'skips the picker when %s is supplied',
    async (_, inputCountry, initialCountry, expectedCountry) => {
      const bag = createGPFlow({
        countryCode: signal(inputCountry),
        initialValues: signal({
          basic_information: { country_code: initialCountry },
        }),
      });
      await ready(bag);

      expect(countriesRequests).toBe(0);
      expect(basicSchemaRequests).toEqual([expectedCountry]);
      expect(bag.countryCode()).toBe(expectedCountry);
      expect(nameControl(bag).value).toBe('');
    },
  );

  it('reports a missing country without creating an employment', async () => {
    const requests = acceptEmployment();
    const bag = createGPFlow({ countryCode: signal('') });
    await ready(bag);
    const picker = fieldControl(bag, 'country_code');
    expect(bag.countryCode()).toBeUndefined();
    expect(picker.touched).toBe(false);

    await expect(bag.submit()).resolves.toEqual({
      ...createContext,
      status: 'invalid',
    });
    expect(bag.submitError()).toBeNull();
    expect(picker.touched).toBe(true);
    expect(picker.errors).toEqual({ engine: 'Required field' });
    expect(requests).toEqual([]);
  });

  it.each([201, 422])(
    'keeps the submitted country when a create returns HTTP %i after country edits',
    async (status) => {
      const pending: { respond?: () => void } = {};
      const countries: unknown[] = [];
      const contractSchemas: { country: string; id: string | null }[] = [];
      server.use(
        http.post(
          'https://gateway.test/v1/employments',
          async ({ request }) => {
            const body = (await request.json()) as Record<string, unknown>;
            countries.push(body.country_code);
            await new Promise<void>((resolve) => {
              pending.respond = resolve;
            });
            return status === 201
              ? HttpResponse.json(employmentResponse, { status })
              : HttpResponse.json(
                  { errors: { basic_information: { name: ['is taken'] } } },
                  { status },
                );
          },
        ),
        http.get(
          'https://gateway.test/v1/countries/:countryCode/global_payroll_contract_details',
          ({ params, request }) => {
            contractSchemas.push({
              country: String(params.countryCode),
              id: new URL(request.url).searchParams.get('employment_id'),
            });
            return HttpResponse.json({ data: basicInformationSchema });
          },
        ),
      );
      const countryCode = signal('PRT');
      const bag = createGPFlow({ countryCode });
      await ready(bag);
      fillName(bag);
      fieldControl(bag, 'tax_identification_number').setValue('1234');
      const submitted = bag.submit();
      await vi.waitFor(() => expect(pending.respond).toBeDefined());
      expect(countries).toEqual(['PRT']);

      const field = fieldControl(bag, 'country_code');
      field.setValue('ESP');
      countryCode.set('ESP');
      TestBed.tick();
      expect(field.value).toBe('PRT');
      expect(bag.countryCode()).toBe('PRT');
      pending.respond?.();

      if (status === 201) {
        await expect(submitted).resolves.toEqual(createdResult);
        await ready(bag);
        expect(bag.step()).toBe('contract_details');
        expect(bag.employmentId()).toBe('employment-1');
        expect(contractSchemas).toEqual([
          { country: 'PRT', id: 'employment-1' },
        ]);
      } else {
        await expect(submitted).resolves.toMatchObject({ status: 'failed' });
        expect(bag.step()).toBe('select_country');
        expect(bag.submitError()?.message).toBe('name: is taken');
        expect(nameControl(bag).errors).toBeNull();
        expect(bag.employmentId()).toBeNull();
        expect(contractSchemas).toEqual([]);
      }
      expect(bag.countryCode()).toBe('PRT');
    },
  );

  it('shows an empty picker when the country input is cleared', async () => {
    const countryCode = signal<string | undefined>('PRT');
    const bag = createGPFlow({ countryCode });
    await ready(bag);
    bag.goToStep('invite');
    bag.goToStep('select_country');

    countryCode.set(undefined);
    await ready(bag);

    expect(bag.countryCode()).toBeUndefined();
    const picker = fieldControl(bag, 'country_code');
    expect(picker.value).toBe('');
    picker.setValue('PRT');
    await ready(bag);
    await vi.waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(bag.countryCode()).toBe('PRT');
    expect(fieldControl(bag, 'tax_identification_number').value).toBe('');
  });

  it('clears the previous pick when the external employment changes', async () => {
    const employmentId = signal('employment-a');
    const bag = createGPFlow({ countryCode: signal(undefined), employmentId });
    await ready(bag);
    fieldControl(bag, 'country_code').setValue('PRT');
    await ready(bag);
    expect(basicSchemaEmployments).toEqual([null]);

    employmentId.set('employment-b');
    await ready(bag);

    expect(bag.employmentId()).toBe('employment-b');
    expect(bag.countryCode()).toBeUndefined();
    expect(bag.fields().map((field) => field.key)).toEqual(['country_code']);
    expect(fieldControl(bag, 'country_code').value).toBe('');
    expect(basicSchemaEmployments).toEqual([null]);
  });

  it('resumes on contract details with a prefilled country', async () => {
    const bag = createGPFlow({
      countryCode: signal(undefined),
      employmentId: signal('employment-existing'),
      initialValues: signal({ basic_information: { country_code: 'PRT' } }),
    });
    await ready(bag);

    expect(bag.countryCode()).toBe('PRT');
    expect(bag.step()).toBe('contract_details');
    expect(countriesRequests).toBe(0);
    expect(basicSchemaRequests).toEqual([]);
    bag.back();
    expect(bag.step()).toBe('contract_details');
  });

  it('keeps the resumed form when clearing an explicit country with a different prefilled country', async () => {
    const countries: string[] = [];
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_contract_details',
        ({ params }) => {
          countries.push(String(params.countryCode));
          return HttpResponse.json({ data: basicInformationSchema });
        },
      ),
    );
    const countryCode = signal<string | undefined>('PRT');
    const employmentId = signal('employment-existing');
    const bag = createGPFlow({
      countryCode,
      employmentId,
      initialValues: signal({ basic_information: { country_code: 'ESP' } }),
    });
    await ready(bag);
    const name = nameControl(bag);
    const form = name.root;
    name.setValue('Unsaved contract');

    countryCode.set(undefined);
    TestBed.tick();
    expect(bag.countryCode()).toBe('PRT');
    expect(bag.step()).toBe('contract_details');
    expect(bag.isLoading()).toBe(false);
    expect(nameControl(bag).root).toBe(form);
    expect(nameControl(bag)).toBe(name);
    expect(name.value).toBe('Unsaved contract');
    expect(countries).toEqual(['PRT']);

    employmentId.set('employment-next');
    await ready(bag);
    expect(bag.countryCode()).toBe('ESP');
    expect(countries).toEqual(['PRT', 'ESP']);
  });

  it('resumes the contract step when the partner country arrives after the employment ID', async () => {
    const countryCode = signal<string | undefined>(undefined);
    const bag = createGPFlow({
      countryCode,
      employmentId: signal('employment-existing'),
    });
    await ready(bag);
    expect(bag.step()).toBe('select_country');

    countryCode.set('PRT');
    await ready(bag);
    expect(bag.step()).toBe('contract_details');
    expect(basicSchemaRequests).toEqual([]);
    const name = nameControl(bag);
    name.setValue('Unsaved contract');

    countryCode.set(undefined);
    TestBed.tick();
    expect(bag.step()).toBe('contract_details');
    expect(bag.countryCode()).toBe('PRT');
    expect(bag.isLoading()).toBe(false);
    expect(bag.loadError()).toBeNull();
    expect(nameControl(bag)).toBe(name);
    expect(name.value).toBe('Unsaved contract');
    expect(
      queryClient
        .getQueryCache()
        .find({
          queryKey: queryKey([
            'gp-form-schema',
            'PRT',
            'global_payroll_contract_details',
            'employment-existing',
            'latest',
          ]),
        })
        ?.isActive(),
    ).toBe(true);
  });

  it('can return to a picked country on a resumed flow until basic information is saved', async () => {
    const creates = acceptEmployment();
    const updates: { id: string; body: unknown }[] = [];
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/basic-information',
        async ({ params, request }) => {
          updates.push({
            id: String(params.employmentId),
            body: await request.json(),
          });
          return HttpResponse.json(employmentResponse);
        },
      ),
    );
    const bag = createGPFlow({
      countryCode: signal(undefined),
      employmentId: signal('employment-existing'),
    });
    await ready(bag);
    fieldControl(bag, 'country_code').setValue('PRT');
    await ready(bag);
    expect(bag.step()).toBe('select_country');
    fillName(bag);
    fieldControl(bag, 'tax_identification_number').setValue('1234');

    bag.goToStep('invite');
    expect(bag.step()).toBe('invite');
    bag.goToStep('select_country');
    await ready(bag);
    expect(nameControl(bag).value).toBe('Example');

    await bag.submit();
    await ready(bag);
    expect(updates).toEqual([
      {
        id: 'employment-existing',
        body: {
          basic_information: {
            country_code: 'PRT',
            name: 'Example',
            tax_identification_number: '1234',
          },
        },
      },
    ]);
    expect(creates).toEqual([]);
    expect(bag.step()).toBe('contract_details');
    bag.back();
    expect(bag.step()).toBe('contract_details');
  });

  it('keeps the picked country and advances when the partner feeds back the newly created employment ID', async () => {
    acceptEmployment();
    const updates: { id: string; body: unknown }[] = [];
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/basic-information',
        async ({ params, request }) => {
          updates.push({
            id: String(params.employmentId),
            body: await request.json(),
          });
          return HttpResponse.json(employmentResponse);
        },
      ),
    );
    const employmentId = signal<string | undefined>(undefined);
    const bag = createGPFlow({
      countryCode: signal(undefined),
      employmentId,
      onSuccess: () => {
        employmentId.set('employment-1');
      },
    });
    await ready(bag);

    fieldControl(bag, 'country_code').setValue('PRT');
    await ready(bag);
    fillName(bag);
    fieldControl(bag, 'tax_identification_number').setValue('1234');

    await bag.submit();
    await ready(bag);

    expect(bag.employmentId()).toBe('employment-1');
    expect(bag.countryCode()).toBe('PRT');
    expect(bag.step()).toBe('contract_details');

    bag.back();
    await ready(bag);
    expect(bag.step()).toBe('select_country');
    expect(bag.countryCode()).toBe('PRT');

    await bag.submit();
    await ready(bag);
    expect(updates).toHaveLength(1);
    expect(updates[0]?.id).toBe('employment-1');
    expect(bag.step()).toBe('contract_details');
  });
});

describe('Global Payroll initial values', () => {
  it('pre-fills basic information and sends it when submitted without edits', async () => {
    const requests = acceptEmployment();
    const bag = createGPFlow({
      initialValues: signal({ basic_information: { name: 'Ada' } }),
    });
    await ready(bag);

    expect(nameControl(bag).value).toBe('Ada');

    await bag.submit();

    expect(requests).toEqual([
      {
        type: 'global_payroll_employee',
        country_code: 'PRI',
        engaged_by_entity_slug: 'entity-1',
        basic_information: { name: 'Ada' },
      },
    ]);
    expect(bag.step()).toBe('contract_details');
  });

  it('pre-fills contract details and administrative details and submits them without edits', async () => {
    const contractDetailsSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        job_title: { type: 'string', title: 'Job title' },
      },
      required: ['job_title'],
    };
    const administrativeDetailsSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        tax_number: { type: 'string', title: 'Tax number' },
      },
      required: ['tax_number'],
    };
    const updates: { form: string; body: unknown }[] = [];
    acceptEmployment();
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_contract_details',
        () => HttpResponse.json({ data: contractDetailsSchema }),
      ),
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_administrative_details',
        () => HttpResponse.json({ data: administrativeDetailsSchema }),
      ),
      http.put(
        'https://gateway.test/v2/employments/:employmentId/:form',
        async ({ params, request }) => {
          updates.push({
            form: String(params.form),
            body: await request.json(),
          });
          return HttpResponse.json({ data: {} });
        },
      ),
    );
    const bag = createGPFlow({
      initialValues: signal({
        basic_information: { name: 'Ada' },
        contract_details: { job_title: 'Payroll analyst' },
        administrative_details: { tax_number: '123-456' },
      }),
    });
    await ready(bag);

    await bag.submit();
    expect(bag.step()).toBe('contract_details');
    await ready(bag);
    expect(fieldControl(bag, 'job_title').value).toBe('Payroll analyst');

    await bag.submit();
    expect(bag.step()).toBe('administrative_details');
    await ready(bag);
    expect(fieldControl(bag, 'tax_number').value).toBe('123-456');

    await bag.submit();
    expect(bag.step()).toBe('invite');
    expect(updates).toEqual([
      {
        form: 'contract-details',
        body: { contract_details: { job_title: 'Payroll analyst' } },
      },
      {
        form: 'administrative-details',
        body: { administrative_details: { tax_number: '123-456' } },
      },
    ]);
  });

  it('keeps edited and cleared values over initialValues and schema defaults when navigating back', async () => {
    const basicWithNoteSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: {
        name: { type: 'string', title: 'Name' },
        note: { type: 'string', title: 'Note', default: 'Schema default' },
      },
      required: ['name'],
    };
    const updates: unknown[] = [];
    acceptEmployment();
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_basic_information',
        () => HttpResponse.json({ data: basicWithNoteSchema }),
      ),
      http.put(
        'https://gateway.test/v2/employments/:employmentId/basic-information',
        async ({ request }) => {
          updates.push(await request.json());
          return HttpResponse.json({ data: { updated: true } });
        },
      ),
    );
    const bag = createGPFlow({
      initialValues: signal({
        basic_information: { name: 'Ada', note: 'Partner note' },
      }),
    });
    await ready(bag);
    expect(fieldControl(bag, 'name').value).toBe('Ada');
    expect(fieldControl(bag, 'note').value).toBe('Partner note');

    fieldControl(bag, 'name').setValue('Grace');
    fieldControl(bag, 'note').setValue('');
    await bag.submit();
    expect(bag.step()).toBe('contract_details');
    await ready(bag);

    bag.back();
    expect(bag.step()).toBe('select_country');
    await ready(bag);

    expect(fieldControl(bag, 'name').value).toBe('Grace');
    expect(fieldControl(bag, 'note').value).toBe('');

    await bag.submit();
    expect(updates).toEqual([{ basic_information: { name: 'Grace' } }]);
  });

  it('submits display-unit initialValues as cents and preserves display edits across navigation', async () => {
    const contractDetailsSchema = {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      additionalProperties: false,
      properties: {
        salary: {
          title: 'Annual salary',
          type: ['integer', 'null'],
          'x-jsf-presentation': { inputType: 'money', currency: 'CAD' },
        },
      },
      required: ['salary'],
      'x-jsf-order': ['salary'],
    };
    const contractUpdates: unknown[] = [];
    acceptEmployment();
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_contract_details',
        () => HttpResponse.json({ data: contractDetailsSchema }),
      ),
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        async ({ request }) => {
          contractUpdates.push(await request.json());
          return HttpResponse.json({ data: {} });
        },
      ),
    );
    const bag = createGPFlow({
      initialValues: signal({
        basic_information: { name: 'Ada' },
        contract_details: { salary: 5000 },
      }),
    });
    await ready(bag);
    await bag.submit();
    expect(bag.step()).toBe('contract_details');
    await ready(bag);

    expect(fieldControl(bag, 'salary').value).toBe(5000);

    await bag.submit();
    expect(contractUpdates).toEqual([{ contract_details: { salary: 500000 } }]);
    expect(bag.step()).toBe('administrative_details');
    await vi.waitFor(() => {
      TestBed.tick();
      expect(bag.isSubmitting()).toBe(false);
    });

    bag.back();
    expect(bag.step()).toBe('contract_details');
    await ready(bag);
    expect(fieldControl(bag, 'salary').value).toBe(5000);

    fieldControl(bag, 'salary').setValue('6000');
    bag.next();
    expect(bag.step()).toBe('administrative_details');
    bag.back();
    expect(bag.step()).toBe('contract_details');
    await ready(bag);

    expect(fieldControl(bag, 'salary').value).toBe('6000');

    await bag.submit();
    expect(contractUpdates).toEqual([
      { contract_details: { salary: 500000 } },
      { contract_details: { salary: 600000 } },
    ]);
  });

  it.each([undefined, 5000])(
    'creates conditional fieldset controls for a partner prefill with allowance %s',
    async (allowance) => {
      const conditionalSchema = {
        type: 'object',
        'x-rmt-meta': { jsfVersion: '1' },
        properties: {
          kind: {
            type: 'string',
            title: 'Kind',
            oneOf: [
              { const: 'a', title: 'A' },
              { const: 'b', title: 'B' },
            ],
            'x-jsf-presentation': { inputType: 'select' },
          },
          details: {
            type: 'object',
            title: 'Details',
            'x-jsf-presentation': { inputType: 'fieldset' },
            properties: {},
          },
        },
        required: ['kind'],
        allOf: [
          {
            if: { properties: { kind: { const: 'a' } }, required: ['kind'] },
            then: {
              required: ['details'],
              properties: {
                details: {
                  properties: {
                    note: {
                      type: 'string',
                      title: 'Note',
                      default: 'Standard',
                    },
                    allowance: {
                      type: ['integer', 'null'],
                      title: 'Allowance',
                      'x-jsf-presentation': {
                        inputType: 'money',
                        currency: 'CAD',
                      },
                    },
                  },
                  required: ['note'],
                },
              },
            },
            else: { properties: { details: false } },
          },
        ],
      };
      const contractUpdates: unknown[] = [];
      acceptEmployment();
      server.use(
        http.get(
          'https://gateway.test/v1/countries/:countryCode/global_payroll_contract_details',
          () => HttpResponse.json({ data: conditionalSchema }),
        ),
        http.put(
          'https://gateway.test/v2/employments/:employmentId/contract-details',
          async ({ request }) => {
            contractUpdates.push(await request.json());
            return HttpResponse.json({ data: {} });
          },
        ),
      );
      const bag = createGPFlow({
        initialValues: signal({
          basic_information: { name: 'Ada' },
          contract_details: {
            kind: 'a',
            ...(allowance === undefined ? {} : { details: { allowance } }),
          },
        }),
      });
      await ready(bag);
      await bag.submit();
      expect(bag.step()).toBe('contract_details');
      await ready(bag);

      expect(fieldControl(bag, 'kind').value).toBe('a');
      const details = bag.fields().find((field) => field.key === 'details');
      expect(
        details?.kind === 'fieldset'
          ? details.children.map(({ key, control }) => [key, control?.value])
          : undefined,
      ).toEqual([
        ['details.note', 'Standard'],
        ['details.allowance', allowance ?? ''],
      ]);

      await bag.submit();
      expect(contractUpdates).toEqual([
        {
          contract_details: {
            kind: 'a',
            details: {
              note: 'Standard',
              ...(allowance === undefined ? {} : { allowance: 500000 }),
            },
          },
        },
      ]);
      expect(bag.step()).toBe('administrative_details');
    },
  );
});

function signalInputForJit(required: boolean) {
  return [
    { type: Input, args: [{ isSignal: true, required, transform: undefined }] },
  ];
}

describe('Global Payroll flow component inputs', () => {
  beforeAll(() => {
    setClassMetadata(PayrollAdminOnboardingFlowComponent, null, null, {
      companyId: signalInputForJit(true),
      countryCode: signalInputForJit(false),
      legalEntityId: signalInputForJit(false),
      employmentId: signalInputForJit(false),
      initialValues: signalInputForJit(false),
      options: signalInputForJit(false),
      success: [{ type: Output }],
      error: [{ type: Output }],
    });
  });

  @Component({
    imports: [PayrollAdminOnboardingFlowComponent],
    template: `
      <rf-payroll-admin-onboarding-flow
        companyId="company-1"
        countryCode="PRI"
        legalEntityId="entity-1"
      />
    `,
  })
  class DefaultHostComponent {}

  @Component({
    imports: [PayrollAdminOnboardingFlowComponent],
    template: `
      <rf-payroll-admin-onboarding-flow
        companyId="company-1"
        legalEntityId="entity-1"
      />
    `,
  })
  class CountryPickerHostComponent {}

  it('renders the flow component without a country input', async () => {
    server.use(
      http.get('https://gateway.test/v1/countries', () =>
        HttpResponse.json({ data: [{ code: 'PRT', name: 'Portugal' }] }),
      ),
    );
    const fixture = TestBed.createComponent(CountryPickerHostComponent);
    fixture.detectChanges();
    const flow = fixture.debugElement.children[0]
      .componentInstance as PayrollAdminOnboardingFlowComponent;
    await ready(flow.bag);

    expect(flow.countryCode()).toBeUndefined();
    expect(flow.bag.fields().map((field) => field.key)).toEqual([
      'country_code',
    ]);
  });

  @Component({
    imports: [PayrollAdminOnboardingFlowComponent],
    template: `
      <rf-payroll-admin-onboarding-flow
        companyId="company-1"
        countryCode="PRI"
        legalEntityId="entity-1"
        [initialValues]="initialValues"
      />
    `,
  })
  class PrefilledHostComponent {
    readonly initialValues: PayrollAdminInitialValues = {
      basic_information: { name: 'Ada' },
    };
  }

  @Component({
    imports: [PayrollAdminOnboardingFlowComponent],
    template: `
      <rf-payroll-admin-onboarding-flow
        companyId="company-1"
        countryCode="PRI"
        legalEntityId="entity-1"
        [employmentId]="employmentId()"
        [options]="options()"
      />
    `,
  })
  class ResumedHostComponent {
    readonly employmentId = signal<string | undefined>('employment-existing');
    readonly options =
      signal<PayrollAdminOnboardingConfig['options']>(undefined);
  }

  it('loads and submits the schema when the host default selector clones results', async () => {
    const defaults = queryClient.getDefaultOptions();
    queryClient.setDefaultOptions({
      ...defaults,
      queries: {
        ...defaults.queries,
        select: (result) =>
          result && typeof result === 'object' ? { ...result } : result,
      },
    });
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        () => HttpResponse.json({ data: {} }),
      ),
    );
    const fixture = TestBed.createComponent(ResumedHostComponent);
    fixture.detectChanges();
    const { bag } = fixture.debugElement.children[0]
      .componentInstance as PayrollAdminOnboardingFlowComponent;
    await ready(bag);

    expect(bag.fields().map((field) => field.key)).toEqual(['name']);
    fillName(bag);
    await expect(bag.submit()).resolves.toMatchObject({ status: 'succeeded' });
  });

  it.each(['placeholder', 'late'])('waits for schema (%s)', async (result) => {
    const defaults = queryClient.getDefaultOptions();
    queryClient.setDefaultOptions({
      ...defaults,
      queries: { ...defaults.queries, placeholderData: keepPreviousData },
    });
    const pending: { respond?: () => void } = {};
    const savedVersions: (string | null)[] = [];
    server.use(
      http.get(
        'https://gateway.test/v1/countries/PRI/global_payroll_contract_details',
        async ({ request }) => {
          const version = new URL(request.url).searchParams.get(
            'json_schema_version',
          );
          if (version !== '3') {
            return HttpResponse.json({
              data: {
                ...basicInformationSchema,
                properties: {
                  name: { type: 'string', title: 'Name', default: 'Ada' },
                },
              },
            });
          }
          await new Promise<void>((resolve) => {
            pending.respond = resolve;
          });
          return HttpResponse.json({
            data: {
              ...basicInformationSchema,
              properties: { role: { type: 'string', title: 'Role' } },
              required: ['role'],
            },
          });
        },
      ),
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        ({ request }) => {
          savedVersions.push(
            new URL(request.url).searchParams.get(
              'contract_details_json_schema_version',
            ),
          );
          return HttpResponse.json({ data: {} });
        },
      ),
    );
    const fixture = TestBed.createComponent(ResumedHostComponent);
    fixture.componentInstance.options.set({
      jsonSchemaVersion: { global_payroll_contract_details: 2 },
    });
    fixture.detectChanges();
    const { bag } = fixture.debugElement.children[0]
      .componentInstance as PayrollAdminOnboardingFlowComponent;
    await ready(bag);
    fillName(bag);

    const oldNotifications: (() => void)[] = [];
    if (result === 'late') {
      const oldOptions = gpFormSchemaOptionsWithVersion(
        TestBed.inject(REMOTE_CLIENT),
        'PRI',
        'global_payroll_contract_details',
        'employment-existing',
        2,
      );
      const oldKey = queryKey(oldOptions.queryKey);
      const oldState = queryClient.getQueryState(oldKey);
      expect(oldState?.status).toBe('success');
      notifyManager.setScheduler((notify) => oldNotifications.push(notify));
      try {
        queryClient.setQueryData(oldKey, oldState?.data, {
          updatedAt: (oldState?.dataUpdatedAt ?? 0) + 1,
        });
      } finally {
        notifyManager.setScheduler(defaultScheduler);
      }
      expect(oldNotifications).toHaveLength(1);
    }

    fixture.componentInstance.options.set({
      jsonSchemaVersion: { global_payroll_contract_details: 3 },
    });
    fixture.detectChanges();
    try {
      await vi.waitFor(() => {
        TestBed.tick();
        expect(pending.respond).toBeDefined();
      });
      oldNotifications.forEach((notify) => notify());
      TestBed.tick();
      await expect(bag.submit()).resolves.toMatchObject({
        status: 'skipped',
        reason: 'form-unavailable',
      });
      expect(bag.isLoading()).toBe(true);
      expect(bag.fields()).toEqual([]);
      expect(savedVersions).toEqual([]);
    } finally {
      pending.respond?.();
    }

    await ready(bag);
    expect(bag.fields().map((field) => field.key)).toEqual(['role']);
    fieldControl(bag, 'role').setValue('Engineer');
    await expect(bag.submit()).resolves.toMatchObject({
      status: 'succeeded',
    });
    expect(savedVersions).toEqual(['3']);
  });

  it('settles contract and invitation refreshes with the host view detached', async () => {
    let statusRequests = 0;
    server.use(
      http.get(
        'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
        () => {
          statusRequests += 1;
          return HttpResponse.json({ data: { steps: [] } });
        },
      ),
      http.put(
        'https://gateway.test/v2/employments/:employmentId/contract-details',
        () => HttpResponse.json({ data: {} }),
      ),
      http.post(
        'https://gateway.test/v1/employments/:employmentId/invite',
        () => HttpResponse.json({ status: 'invited' }),
      ),
    );
    const fixture = TestBed.createComponent(ResumedHostComponent);
    fixture.detectChanges();
    const { bag } = fixture.debugElement.children[0]
      .componentInstance as PayrollAdminOnboardingFlowComponent;
    await ready(bag);
    fillName(bag);
    fixture.changeDetectorRef.detach();

    await expect(bag.submit()).resolves.toMatchObject({ status: 'succeeded' });
    expect(statusRequests).toBe(2);
    expect(bag.isSubmitting()).toBe(false);
    bag.goToStep('invite');
    await expect(bag.sendInvite()).resolves.toMatchObject({
      status: 'succeeded',
    });
    expect(statusRequests).toBe(3);
    expect(bag.isFetchingOnboardingStatus()).toBe(false);
    expect(bag.isSubmitting()).toBe(false);
  });

  it('forwards the bound employmentId and resets the starting step when it changes', async () => {
    const fixture = TestBed.createComponent(ResumedHostComponent);
    fixture.detectChanges();
    const flow = fixture.debugElement.children[0]
      .componentInstance as PayrollAdminOnboardingFlowComponent;
    await ready(flow.bag);

    expect(flow.employmentId()).toBe('employment-existing');
    expect(flow.bag.employmentId()).toBe('employment-existing');
    expect(flow.bag.step()).toBe('contract_details');

    fixture.componentInstance.employmentId.set(undefined);
    fixture.detectChanges();
    await ready(flow.bag);

    expect(flow.bag.employmentId()).toBeNull();
    expect(flow.bag.step()).toBe('select_country');

    fixture.componentInstance.employmentId.set('employment-another');
    fixture.detectChanges();
    await ready(flow.bag);

    expect(flow.employmentId()).toBe('employment-another');
    expect(flow.bag.employmentId()).toBe('employment-another');
    expect(flow.bag.step()).toBe('contract_details');
  });

  it('defaults initialValues to undefined and forwards bound values to the flow bag', async () => {
    const requests = acceptEmployment();

    const defaultFixture = TestBed.createComponent(DefaultHostComponent);
    defaultFixture.detectChanges();
    const defaultFlow = defaultFixture.debugElement.children[0]
      .componentInstance as PayrollAdminOnboardingFlowComponent;
    await ready(defaultFlow.bag);

    expect(defaultFlow.initialValues()).toBeUndefined();
    expect(defaultFlow.employmentId()).toBeUndefined();
    expect(defaultFlow.bag.step()).toBe('select_country');
    expect(nameControl(defaultFlow.bag).value).toBe('');
    defaultFixture.destroy();

    const prefilledFixture = TestBed.createComponent(PrefilledHostComponent);
    prefilledFixture.detectChanges();
    const prefilledFlow = prefilledFixture.debugElement.children[0]
      .componentInstance as PayrollAdminOnboardingFlowComponent;
    await ready(prefilledFlow.bag);

    expect(prefilledFlow.initialValues()).toEqual({
      basic_information: { name: 'Ada' },
    });
    expect(nameControl(prefilledFlow.bag).value).toBe('Ada');

    await prefilledFlow.bag.submit();
    expect(requests).toEqual([
      {
        type: 'global_payroll_employee',
        country_code: 'PRI',
        engaged_by_entity_slug: 'entity-1',
        basic_information: { name: 'Ada' },
      },
    ]);
  });
});
