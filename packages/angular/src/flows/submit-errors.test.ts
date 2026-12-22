import '@angular/compiler';
import {
  Component,
  Input,
  Output,
  provideZonelessChangeDetection,
  signal,
  ɵsetClassMetadata as setClassMetadata,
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
import type { GPStepError } from '@remoteoss/remote-flows-core';
import { createClient } from '@remoteoss/remote-flows-core/client/client';
import { server } from '@/src/tests/server';
import { controlState } from '../forms/control-state';
import { FieldView } from '../forms/field-contract';
import { REMOTE_CLIENT } from '../provide-remote-flows';
import {
  injectInvoiceSchedule,
  type InvoiceSchedulePayload,
} from './invoice-schedule/inject-invoice-schedule';
import { injectPayrollAdminOnboarding } from './payroll-admin-onboarding/inject-payroll-admin-onboarding';
import { PayrollAdminOnboardingFlowComponent } from './payroll-admin-onboarding/payroll-admin-onboarding-flow';
import { PayrollAdminOnboardingFormComponent } from './payroll-admin-onboarding/payroll-admin-onboarding-form';

const basicInformationSchema = {
  type: 'object',
  'x-rmt-meta': { jsfVersion: '1' },
  properties: {
    name: { type: 'string', title: 'Name', default: 'Example' },
    email: { type: 'string', title: 'Email', default: 'person@example.test' },
    lock_name: { type: 'string', enum: ['yes', 'no'], default: 'no' },
    show_note: { type: 'string', enum: ['yes', 'no'], default: 'yes' },
    note: { type: 'string', default: 'A note' },
  },
  allOf: [
    {
      if: {
        properties: { lock_name: { const: 'yes' } },
        required: ['lock_name'],
      },
      then: {
        properties: { name: { 'x-jsf-presentation': { disabled: true } } },
      },
    },
    {
      if: {
        properties: { show_note: { const: 'yes' } },
        required: ['show_note'],
      },
      then: { required: ['note'] },
      else: { properties: { note: false } },
    },
  ],
};

let queryClient: QueryClient;

function rejectEmployment(errors: Record<string, unknown>) {
  server.use(
    http.post('https://gateway.test/v1/employments', () =>
      HttpResponse.json({ errors }, { status: 422 }),
    ),
  );
}

function deferEmploymentRejection() {
  const pending: { respond?: () => void } = {};
  server.use(
    http.post('https://gateway.test/v1/employments', async () => {
      await new Promise<void>((resolve) => {
        pending.respond = resolve;
      });
      return HttpResponse.json(
        { errors: { basic_information: { name: ['is invalid'] } } },
        { status: 422 },
      );
    }),
  );
  return pending;
}

function deferInviteRejection() {
  const pending: { respond?: () => void } = {};
  server.use(
    http.post(
      'https://gateway.test/v1/employments/:employmentId/invite',
      async () => {
        await new Promise<void>((resolve) => {
          pending.respond = resolve;
        });
        return HttpResponse.json(
          { message: 'The employment cannot be invited' },
          { status: 422 },
        );
      },
    ),
  );
  return pending;
}

function deferAdministrativeDetailsSave() {
  const pending: { respond?: () => void; body?: unknown } = {};
  server.use(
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
  return pending;
}

function controlOf(bag: { fields: () => FieldView[] }, key: string) {
  return bag.fields().find((field) => field.key === key)!.control!;
}

async function ready(bag: { isLoading: () => boolean }) {
  await vi.waitFor(() => {
    TestBed.tick();
    expect(bag.isLoading()).toBe(false);
  });
}

function createGPFlow({
  countryCode = signal('PRI'),
  companyId = signal('company-1'),
  onSuccess,
  onError,
}: Partial<Parameters<typeof injectPayrollAdminOnboarding>[0]> = {}) {
  return TestBed.runInInjectionContext(() =>
    injectPayrollAdminOnboarding({
      companyId,
      countryCode,
      legalEntityId: signal('entity-1'),
      onSuccess,
      onError,
    }),
  );
}

async function reachAdministrativeDetails(
  bag: ReturnType<typeof createGPFlow>,
) {
  server.use(
    http.get('https://gateway.test/v1/countries/:countryCode/:form', () =>
      HttpResponse.json({ data: basicInformationSchema }),
    ),
    http.post('https://gateway.test/v1/employments', () =>
      HttpResponse.json({ data: { employment: { id: 'employment-1' } } }),
    ),
    http.put(
      'https://gateway.test/v2/employments/:employmentId/contract-details',
      () => HttpResponse.json({ data: {} }),
    ),
  );
  await ready(bag);
  await bag.onSubmit();
  await ready(bag);
  await bag.onSubmit();
  await ready(bag);
  expect(bag.step()).toBe('administrative_details');
}

async function reachInvite(bag: ReturnType<typeof createGPFlow>) {
  await reachAdministrativeDetails(bag);
  bag.goToStep('invite');
  TestBed.tick();
  expect(bag.step()).toBe('invite');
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
    http.get(
      'https://gateway.test/v1/countries/:countryCode/global_payroll_basic_information',
      () => HttpResponse.json({ data: basicInformationSchema }),
    ),
    http.get(
      'https://gateway.test/v1/employments/:employmentId/onboarding-steps',
      () => HttpResponse.json({ data: { steps: [] } }),
    ),
  );
});

afterEach(() => {
  TestBed.resetTestingModule();
  queryClient.clear();
});

afterAll(() => TestBed.resetTestEnvironment());

describe('Global Payroll submit errors', () => {
  it('shows a field error under its field and lists only the other errors in the message', async () => {
    rejectEmployment({
      basic_information: { name: ['is invalid'] },
      provisional_start_date: ['must be in the future'],
    });
    const bag = createGPFlow();
    await ready(bag);

    await expect(bag.onSubmit()).rejects.toThrow();

    const name = controlOf(bag, 'name');
    expect(name.errors).toEqual({ server: 'is invalid' });
    expect(name.touched).toBe(true);
    expect(bag.submitError()).toEqual({
      message: 'provisional_start_date: must be in the future',
      fieldErrors: [
        { field: 'name', messages: ['is invalid'], userFriendlyLabel: 'name' },
        {
          field: 'provisional_start_date',
          messages: ['must be in the future'],
          userFriendlyLabel: 'provisional_start_date',
        },
      ],
    });
    expect(bag.step()).toBe('select_country');
  });

  it('asks for a correction when every error is shown under its field', async () => {
    rejectEmployment({
      basic_information: { name: ['is invalid'], email: ['is taken'] },
    });
    const bag = createGPFlow();
    await ready(bag);

    await expect(bag.onSubmit()).rejects.toThrow();

    expect(bag.submitError()?.message).toBe('Some fields need a correction.');
  });

  it('clears the server error of the field the user edits, not the others', async () => {
    rejectEmployment({
      basic_information: { name: ['is invalid'], email: ['is taken'] },
    });
    const bag = createGPFlow();
    await ready(bag);
    await expect(bag.onSubmit()).rejects.toThrow();

    controlOf(bag, 'name').setValue('Another name');

    expect(controlOf(bag, 'name').errors).toBeNull();
    expect(controlOf(bag, 'email').errors).toEqual({ server: 'is taken' });
  });

  it('clears the message and the field errors when the country changes', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const countryCode = signal('PRI');
    const bag = createGPFlow({ countryCode });
    await ready(bag);
    await expect(bag.onSubmit()).rejects.toThrow();
    const name = controlOf(bag, 'name');
    expect(name.errors).toEqual({ server: 'is invalid' });

    countryCode.set('USA');
    TestBed.tick();

    expect(bag.submitError()).toBeNull();
    expect(name.errors).toBeNull();
  });

  it('clears the server error of a field that becomes locked', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const bag = createGPFlow();
    await ready(bag);
    await expect(bag.onSubmit()).rejects.toThrow();
    const name = controlOf(bag, 'name');
    const state = TestBed.runInInjectionContext(() =>
      controlState(signal(name)),
    );
    TestBed.tick();
    expect(state()).toEqual({ error: 'is invalid', touched: true });

    controlOf(bag, 'lock_name').setValue('yes');

    await vi.waitFor(() => expect(name.disabled).toBe(true));
    expect(name.errors).toBeNull();
    expect(state()).toEqual({ error: null, touched: true });
  });

  it('lists the error of a locked field in the message, not under the field', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const bag = createGPFlow();
    await ready(bag);
    controlOf(bag, 'lock_name').setValue('yes');
    const name = controlOf(bag, 'name');
    await vi.waitFor(() => expect(name.disabled).toBe(true));

    await expect(bag.onSubmit()).rejects.toThrow();

    expect(bag.submitError()?.message).toBe('name: is invalid');
    expect(name.errors).toBeNull();
  });

  it('moves the error of a field that becomes locked into the message', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const bag = createGPFlow();
    await ready(bag);
    await expect(bag.onSubmit()).rejects.toThrow();
    expect(bag.submitError()?.message).toBe('Some fields need a correction.');

    controlOf(bag, 'lock_name').setValue('yes');

    await vi.waitFor(() =>
      expect(bag.submitError()?.message).toBe('name: is invalid'),
    );
  });

  it('lists the error of a field that a later edit hides', async () => {
    rejectEmployment({ basic_information: { note: ['is too short'] } });
    const bag = createGPFlow();
    await ready(bag);
    await expect(bag.onSubmit()).rejects.toThrow();
    expect(bag.submitError()?.message).toBe('Some fields need a correction.');

    controlOf(bag, 'show_note').setValue('no');

    await vi.waitFor(() =>
      expect(bag.submitError()?.message).toBe('note: is too short'),
    );
  });

  it('keeps the message and the field errors when the company changes and the form stays', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const companyId = signal('company-1');
    const bag = createGPFlow({ companyId });
    await ready(bag);
    await expect(bag.onSubmit()).rejects.toThrow();
    const name = controlOf(bag, 'name');
    expect(name.errors).toEqual({ server: 'is invalid' });

    companyId.set('company-2');
    TestBed.tick();

    expect(controlOf(bag, 'name')).toBe(name);
    expect(bag.submitError()?.message).toBe('Some fields need a correction.');
    expect(name.errors).toEqual({ server: 'is invalid' });
  });

  it('lists in the message a rejection that arrives after the country changed the form', async () => {
    const pending = deferEmploymentRejection();
    const countryCode = signal('PRI');
    const bag = createGPFlow({ countryCode });
    await ready(bag);
    const submitting = bag.onSubmit();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    countryCode.set('USA');
    await ready(bag);
    pending.respond?.();
    await expect(submitting).rejects.toThrow();
    TestBed.tick();

    expect(bag.submitError()?.message).toBe('name: is invalid');
    expect(controlOf(bag, 'name').errors).toBeNull();
  });

  it('shows under its field a rejection that arrives after the company changed', async () => {
    const pending = deferEmploymentRejection();
    const companyId = signal('company-1');
    const bag = createGPFlow({ companyId });
    await ready(bag);
    const submitting = bag.onSubmit();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    companyId.set('company-2');
    TestBed.tick();
    pending.respond?.();
    await expect(submitting).rejects.toThrow();
    TestBed.tick();

    expect(bag.submitError()?.message).toBe('Some fields need a correction.');
    expect(controlOf(bag, 'name').errors).toEqual({ server: 'is invalid' });

    companyId.set('company-3');
    TestBed.tick();

    expect(bag.submitError()?.message).toBe('Some fields need a correction.');
    expect(controlOf(bag, 'name').errors).toEqual({ server: 'is invalid' });
  });

  it('shows a rejection that lands right after the user moved to the next step', async () => {
    const pending = deferEmploymentRejection();
    const bag = createGPFlow();
    await ready(bag);
    const submitting = bag.onSubmit();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    bag.next();
    pending.respond?.();
    await expect(submitting).rejects.toThrow();
    TestBed.tick();

    expect(bag.step()).toBe('contract_details');
    expect(bag.submitError()?.message).toBe('name: is invalid');
  });

  it('shows a rejected invitation', async () => {
    const bag = createGPFlow();
    await reachInvite(bag);
    const pending = deferInviteRejection();
    const inviting = bag.sendInvite();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    pending.respond?.();
    await inviting;

    expect(bag.submitError()).toEqual({
      message: 'The employment cannot be invited',
      fieldErrors: [],
    });
    expect(bag.step()).toBe('invite');
  });

  it('shows an invitation rejection that arrives after the country changed', async () => {
    const countryCode = signal('PRI');
    const bag = createGPFlow({ countryCode });
    await reachInvite(bag);
    const pending = deferInviteRejection();
    const inviting = bag.sendInvite();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    countryCode.set('USA');
    TestBed.tick();
    pending.respond?.();
    await inviting;

    expect(bag.submitError()?.message).toBe('The employment cannot be invited');
  });
});

describe('Global Payroll nested API errors', () => {
  function rejectEmploymentWith(body: Record<string, unknown>) {
    server.use(
      http.post('https://gateway.test/v1/employments', () =>
        HttpResponse.json(body, { status: 422 }),
      ),
    );
  }

  it('shows a nested message with a param under that field and reports it in fieldErrors', async () => {
    const body = {
      error: {
        message: {
          code: 'parameter_value_invalid',
          message: 'Your company name is mentioned in the name',
          param: 'name',
        },
      },
    };
    rejectEmploymentWith(body);
    const onError = vi.fn();
    const bag = createGPFlow({ onError });
    await ready(bag);

    await expect(bag.onSubmit()).rejects.toThrow();

    expect(controlOf(bag, 'name').errors).toEqual({
      server: 'Your company name is mentioned in the name',
    });
    expect(bag.submitError()?.message).toBe('Some fields need a correction.');
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toEqual({
      error: expect.any(Error),
      rawError: body,
      fieldErrors: [
        {
          field: 'name',
          messages: ['Your company name is mentioned in the name'],
          userFriendlyLabel: 'name',
        },
      ],
    });
    expect(onError.mock.calls[0][0].error.message).toBe(
      'Something went wrong. Please try again later.',
    );
  });

  it('uses a nested message without a param as the submit error message', async () => {
    const body = {
      error: { message: { code: 'conflict', message: 'Already exists' } },
    };
    rejectEmploymentWith(body);
    const onError = vi.fn();
    const bag = createGPFlow({ onError });
    await ready(bag);

    await expect(bag.onSubmit()).rejects.toThrow();

    expect(bag.submitError()).toEqual({
      message: 'Already exists',
      fieldErrors: [],
    });
    expect(controlOf(bag, 'name').errors).toBeNull();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toEqual({
      error: expect.objectContaining({ message: 'Already exists' }),
      rawError: body,
      fieldErrors: [],
    });
  });

  it.each([
    [{ error: 'Not allowed' }, 'Not allowed'],
    [
      { errors: { code: 'not_found', message: 'Company not found' } },
      'Company not found',
    ],
    [
      {
        message: 'Outer summary',
        error: { message: { message: 'Already exists' } },
      },
      'Already exists',
    ],
  ])(
    'gives submitError and onError the same API message for %j',
    async (body, message) => {
      rejectEmploymentWith(body);
      const onError = vi.fn();
      const bag = createGPFlow({ onError });
      await ready(bag);

      await expect(bag.onSubmit()).rejects.toThrow();

      expect(bag.submitError()).toEqual({
        message,
        fieldErrors: [],
      });
      expect(onError).toHaveBeenCalledExactlyOnceWith({
        error: expect.any(Error),
        rawError: body,
        fieldErrors: [],
      });
      expect(onError.mock.calls[0][0].error.message).toBe(message);
    },
  );
});

describe('Global Payroll step callbacks', () => {
  it('reports a rejected step once, in the shape of the React onError', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const onError = vi.fn();
    const onSuccess = vi.fn();
    const bag = createGPFlow({ onError, onSuccess });
    await ready(bag);

    await expect(bag.onSubmit()).rejects.toThrow();

    expect(onSuccess).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
    const [{ error, rawError, fieldErrors }] = onError.mock.calls[0];
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('Something went wrong. Please try again later.');
    expect(rawError).toEqual({
      errors: { basic_information: { name: ['is invalid'] } },
    });
    expect(fieldErrors).toEqual([
      { field: 'name', messages: ['is invalid'], userFriendlyLabel: 'name' },
    ]);
  });

  it('reports a rejection that arrives after the country changed the form', async () => {
    const pending = deferEmploymentRejection();
    const countryCode = signal('PRI');
    const onError = vi.fn();
    const bag = createGPFlow({ countryCode, onError });
    await ready(bag);
    const submitting = bag.onSubmit();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    countryCode.set('USA');
    await ready(bag);
    pending.respond?.();
    await expect(submitting).rejects.toThrow();

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].fieldErrors).toEqual([
      { field: 'name', messages: ['is invalid'], userFriendlyLabel: 'name' },
    ]);
  });

  it('reports a rejected invitation', async () => {
    const onError = vi.fn();
    const bag = createGPFlow({ onError });
    await reachInvite(bag);
    const pending = deferInviteRejection();
    const inviting = bag.sendInvite();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    pending.respond?.();
    await inviting;

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0]).toEqual({
      error: expect.objectContaining({
        message: 'The employment cannot be invited',
      }),
      rawError: { message: 'The employment cannot be invited' },
      fieldErrors: [],
    });
  });

  it('reports each saved step with its API response before moving on', async () => {
    const steps: string[] = [];
    const onSuccess = vi.fn(() => steps.push(bag.step()));
    const bag = createGPFlow({ onSuccess });
    server.use(
      http.post(
        'https://gateway.test/v1/employments/:employmentId/invite',
        () => HttpResponse.json({ status: 'invited' }),
      ),
    );

    await reachInvite(bag);
    await bag.sendInvite();

    expect(onSuccess.mock.calls).toEqual([
      [{ data: { employment: { id: 'employment-1' } } }],
      [{ data: {} }],
      [{ status: 'invited' }],
    ]);
    expect(steps).toEqual(['select_country', 'contract_details', 'invite']);
    expect(bag.step()).toBe('invite');
  });
});

function signalInputForJit(required: boolean) {
  return [
    { type: Input, args: [{ isSignal: true, required, transform: undefined }] },
  ];
}

describe('Global Payroll flow component outputs', () => {
  beforeAll(() => {
    setClassMetadata(PayrollAdminOnboardingFlowComponent, null, null, {
      companyId: signalInputForJit(true),
      countryCode: signalInputForJit(true),
      legalEntityId: signalInputForJit(false),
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
        (success)="succeeded.push($event)"
        (error)="failed.push($event)"
      />
    `,
  })
  class HostComponent {
    readonly succeeded: unknown[] = [];
    readonly failed: GPStepError[] = [];
  }

  function renderFlow() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const flow = fixture.debugElement.children[0]
      .componentInstance as PayrollAdminOnboardingFlowComponent;
    return { host: fixture.componentInstance, bag: flow.bag };
  }

  it('emits success with the API response of a saved step', async () => {
    server.use(
      http.post('https://gateway.test/v1/employments', () =>
        HttpResponse.json({ data: { employment: { id: 'employment-1' } } }),
      ),
    );
    const { host, bag } = renderFlow();
    await ready(bag);

    await bag.onSubmit();

    expect(host.succeeded).toEqual([
      { data: { employment: { id: 'employment-1' } } },
    ]);
    expect(host.failed).toEqual([]);
  });

  it('emits error once when the API rejects a step', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const { host, bag } = renderFlow();
    await ready(bag);

    await expect(bag.onSubmit()).rejects.toThrow();

    expect(host.succeeded).toEqual([]);
    expect(host.failed).toHaveLength(1);
    expect(host.failed[0].error).toBeInstanceOf(Error);
    expect(host.failed[0].fieldErrors).toEqual([
      { field: 'name', messages: ['is invalid'], userFriendlyLabel: 'name' },
    ]);
  });

  @Component({
    imports: [
      PayrollAdminOnboardingFlowComponent,
      PayrollAdminOnboardingFormComponent,
    ],
    template: `
      <rf-payroll-admin-onboarding-flow
        companyId="company-1"
        countryCode="PRI"
        legalEntityId="entity-1"
        (error)="failed.push($event)"
      >
        <rf-payroll-admin-onboarding-form />
      </rf-payroll-admin-onboarding-flow>
    `,
  })
  class FormHostComponent {
    readonly failed: GPStepError[] = [];
  }

  it('reports a step the form submits and the API rejects only through the error output', async () => {
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_basic_information',
        () => HttpResponse.json({ data: { type: 'object', properties: {} } }),
      ),
    );
    rejectEmployment({ provisional_start_date: ['must be in the future'] });
    const fixture = TestBed.createComponent(FormHostComponent);
    fixture.detectChanges();
    const flow = fixture.debugElement.children[0]
      .componentInstance as PayrollAdminOnboardingFlowComponent;
    await ready(flow.bag);

    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { cancelable: true }));

    await vi.waitFor(() =>
      expect(fixture.componentInstance.failed).toHaveLength(1),
    );
    await vi.waitFor(() => expect(flow.bag.isSubmitting()).toBe(false));
    expect(flow.bag.submitError()?.message).toBe(
      'provisional_start_date: must be in the future',
    );
  });
});

describe('Global Payroll step navigation', () => {
  it('moves to the next step without saving the current one', async () => {
    const bag = createGPFlow();
    await reachAdministrativeDetails(bag);
    const pending = deferAdministrativeDetailsSave();

    bag.next();
    TestBed.tick();

    expect(bag.step()).toBe('invite');
    expect(pending.body).toBeUndefined();
  });

  it('goes to the given step without saving the current one', async () => {
    const bag = createGPFlow();
    await reachAdministrativeDetails(bag);
    const pending = deferAdministrativeDetailsSave();

    bag.goToStep('contract_details');
    await ready(bag);

    expect(bag.step()).toBe('contract_details');
    expect(pending.body).toBeUndefined();
  });

  it('stays on the invitation when the administrative details saved after next', async () => {
    const bag = createGPFlow();
    await reachAdministrativeDetails(bag);
    const pending = deferAdministrativeDetailsSave();
    const submitting = bag.onSubmit();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    bag.next();
    TestBed.tick();
    pending.respond?.();
    await submitting;
    TestBed.tick();

    expect(bag.step()).toBe('invite');
  });

  it('moves on from the submitted step when the user went to another step during the save', async () => {
    const bag = createGPFlow();
    await reachAdministrativeDetails(bag);
    const pending = deferAdministrativeDetailsSave();
    const submitting = bag.onSubmit();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    bag.goToStep('contract_details');
    TestBed.tick();
    pending.respond?.();
    await submitting;
    TestBed.tick();

    expect(bag.step()).toBe('invite');
  });

  it('saves the submitted values when the user moves on while they are validated', async () => {
    const bag = createGPFlow();
    await reachAdministrativeDetails(bag);
    const pending = deferAdministrativeDetailsSave();
    controlOf(bag, 'name').setValue('Submitted name');

    const submitting = bag.onSubmit();
    bag.goToStep('invite');
    TestBed.tick();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());
    pending.respond?.();
    await submitting;

    expect(pending.body).toEqual({
      administrative_details: {
        name: 'Submitted name',
        email: 'person@example.test',
        lock_name: 'no',
        show_note: 'yes',
        note: 'A note',
      },
    });
  });

  it('keeps a submitted field that an edit during validation hides', async () => {
    const bag = createGPFlow();
    await reachAdministrativeDetails(bag);
    const pending = deferAdministrativeDetailsSave();

    const submitting = bag.onSubmit();
    controlOf(bag, 'show_note').setValue('no');
    await vi.waitFor(() => expect(pending.respond).toBeDefined());
    pending.respond?.();
    await submitting;

    expect(pending.body).toEqual({
      administrative_details: {
        name: 'Example',
        email: 'person@example.test',
        lock_name: 'no',
        show_note: 'yes',
        note: 'A note',
      },
    });
  });
});

describe('Global Payroll basic information submitted again', () => {
  async function returnToBasicInformation() {
    server.use(
      http.post('https://gateway.test/v1/employments', () =>
        HttpResponse.json({ data: { employment: { id: 'employment-1' } } }),
      ),
      http.get('https://gateway.test/v1/countries/:countryCode/:form', () =>
        HttpResponse.json({ data: basicInformationSchema }),
      ),
    );
    const bag = createGPFlow();
    await ready(bag);
    await bag.onSubmit();
    await ready(bag);
    bag.goToStep('select_country');
    await ready(bag);
    return bag;
  }

  it('updates the employment it created instead of creating another one', async () => {
    const requests: string[] = [];
    server.use(
      http.post('https://gateway.test/v1/employments', () => {
        requests.push('POST /v1/employments');
        return HttpResponse.json({
          data: { employment: { id: 'employment-1' } },
        });
      }),
      http.put(
        'https://gateway.test/v2/employments/:employmentId/basic-information',
        ({ params }) => {
          requests.push(`PUT ${params.employmentId}`);
          return HttpResponse.json({ data: { updated: true } });
        },
      ),
      http.get('https://gateway.test/v1/countries/:countryCode/:form', () =>
        HttpResponse.json({ data: basicInformationSchema }),
      ),
    );
    const onSuccess = vi.fn();
    const bag = createGPFlow({ onSuccess });
    await ready(bag);
    await bag.onSubmit();
    await ready(bag);

    bag.goToStep('select_country');
    await ready(bag);
    await bag.onSubmit();

    expect(requests).toEqual(['POST /v1/employments', 'PUT employment-1']);
    expect(bag.employmentId()).toBe('employment-1');
    expect(onSuccess).toHaveBeenLastCalledWith({ data: { updated: true } });
    expect(bag.step()).toBe('contract_details');
  });

  it('sends the basic information shown in the form', async () => {
    let body: unknown;
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/basic-information',
        async ({ request }) => {
          body = await request.json();
          return HttpResponse.json({ data: {} });
        },
      ),
    );
    const bag = await returnToBasicInformation();

    controlOf(bag, 'name').setValue('Ana');
    await bag.onSubmit();

    expect(body).toEqual({
      basic_information: {
        name: 'Ana',
        email: 'person@example.test',
        lock_name: 'no',
        show_note: 'yes',
        note: 'A note',
      },
    });
  });

  it('shows a rejected update under its field', async () => {
    server.use(
      http.put(
        'https://gateway.test/v2/employments/:employmentId/basic-information',
        () =>
          HttpResponse.json(
            { errors: { basic_information: { name: ['is invalid'] } } },
            { status: 422 },
          ),
      ),
    );
    const bag = await returnToBasicInformation();

    await expect(bag.onSubmit()).rejects.toThrow();

    expect(controlOf(bag, 'name').errors).toEqual({ server: 'is invalid' });
    expect(bag.submitError()?.message).toBe('Some fields need a correction.');
    expect(bag.step()).toBe('select_country');
  });
});

describe('Global Payroll end of the flow', () => {
  it('stays on the invitation when next is called without sending it', async () => {
    const bag = createGPFlow();
    await reachInvite(bag);

    bag.next();
    TestBed.tick();

    expect(bag.step()).toBe('invite');
  });

  it('stays on invite after sending the invitation when completion is not confirmed', async () => {
    let invitations = 0;
    server.use(
      http.post(
        'https://gateway.test/v1/employments/:employmentId/invite',
        () => {
          invitations += 1;
          return HttpResponse.json({ status: 'invited' });
        },
      ),
    );
    const bag = createGPFlow();
    await reachInvite(bag);

    await bag.sendInvite();
    bag.next();
    TestBed.tick();

    expect(invitations).toBe(1);
    expect(bag.step()).toBe('invite');
    expect(bag.isComplete()).toBe(false);
  });

  it('stays on the step the user went to while the invitation was sent', async () => {
    const pending: { respond?: () => void } = {};
    server.use(
      http.post(
        'https://gateway.test/v1/employments/:employmentId/invite',
        async () => {
          await new Promise<void>((resolve) => {
            pending.respond = resolve;
          });
          return HttpResponse.json({ status: 'invited' });
        },
      ),
    );
    const onSuccess = vi.fn();
    const bag = createGPFlow({ onSuccess });
    await reachInvite(bag);
    const inviting = bag.sendInvite();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    bag.goToStep('select_country');
    TestBed.tick();
    pending.respond?.();
    await inviting;
    TestBed.tick();

    expect(onSuccess).toHaveBeenLastCalledWith({ status: 'invited' });
    expect(bag.step()).toBe('select_country');
  });

  it('cannot go straight to done', () => {
    expectTypeOf<ReturnType<typeof createGPFlow>['goToStep']>()
      .parameter(0)
      .toEqualTypeOf<
        | 'select_country'
        | 'contract_details'
        | 'administrative_details'
        | 'invite'
      >();
  });
});

describe('invoice schedule submit errors', () => {
  function dayFromToday(days: number) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }

  async function createInvoiceScheduleFlow() {
    server.use(
      http.get('https://gateway.test/v1/employments/emp-1', () =>
        HttpResponse.json({
          data: { employment: { id: 'emp-1', contractor_type: 'standard' } },
        }),
      ),
      http.get(
        'https://gateway.test/v1/contractors/employments/emp-1/contractor-currencies',
        () => HttpResponse.json({ data: [{ code: 'USD' }] }),
      ),
      http.post('https://gateway.test/v1/contractor-invoice-schedules', () =>
        HttpResponse.json({ message: 'Schedule rejected' }, { status: 422 }),
      ),
    );
    const bag = TestBed.runInInjectionContext(() =>
      injectInvoiceSchedule({
        employmentId: signal('emp-1'),
        defaultValues: {
          currency: 'USD',
          periodicity: 'one_time',
          start_date: dayFromToday(1),
          items: [{ description: 'Services', amount: 10000 }],
        },
      }),
    );
    await ready(bag);
    return bag;
  }

  it('exposes a SubmitError with the API message', async () => {
    const bag = await createInvoiceScheduleFlow();

    await bag.onSubmit();

    expect(bag.submitError()).toEqual({
      message: 'Schedule rejected',
      fieldErrors: [],
    });
  });

  it('sends the values that were validated, not the ones typed during validation', async () => {
    const bag = await createInvoiceScheduleFlow();
    const beforeSubmit = vi.fn<(payload: InvoiceSchedulePayload) => void>();

    const submitting = bag.onSubmit({ beforeSubmit });
    controlOf(bag, 'start_date').setValue(dayFromToday(2));
    await submitting;

    expect(beforeSubmit).toHaveBeenCalledOnce();
    expect(beforeSubmit.mock.calls[0][0].start_date).toBe(dayFromToday(1));
  });

  it('previews the values that were validated, not the ones typed during validation', async () => {
    const bag = await createInvoiceScheduleFlow();
    let body: { start_date?: string } | undefined;
    server.use(
      http.post(
        'https://gateway.test/v1/employments/emp-1/contractor-invoices/preview',
        async ({ request }) => {
          body = (await request.json()) as { start_date?: string };
          return HttpResponse.json({ data: {} });
        },
      ),
    );

    const previewing = bag.previewInvoice();
    controlOf(bag, 'start_date').setValue(dayFromToday(2));
    await previewing;

    expect(body?.start_date).toBe(dayFromToday(1));
  });
});
