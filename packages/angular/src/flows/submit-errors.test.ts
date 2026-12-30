import '@angular/compiler';
import {
  Component,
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
import { server } from '@/src/tests/server';
import { signalInputForJit } from '../../test-utils/jit';
import { controlState } from '../forms/control-state';
import {
  ArrayFieldComponent,
  FIELD_COMPONENTS,
  FieldsetComponent,
  LeafFieldComponent,
  type FieldComponents,
  type FieldView,
} from '../forms/field-contract';
import { FieldOutlet } from '../forms/field-outlet';
import {
  InvoiceScheduleFlowComponent,
  InvoiceScheduleFormComponent,
  InvoiceSchedulePreviewDirective,
  RequestError,
  type PayrollAdminCommandFailure,
  type PayrollAdminCommandSuccess,
  type InvoiceScheduleError,
  type InvoiceSchedulePayload,
  type SubmitError,
} from '../index';
import {
  injectIdentity,
  injectMagicLink,
} from '../magic-link/inject-magic-link';
import { provideRemoteFlows } from '../provide-remote-flows';
import { injectInvoiceSchedule } from './invoice-schedule/inject-invoice-schedule';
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

function deferAdministrativeDetailsSave(errors?: Record<string, unknown>) {
  const pending: { respond?: () => void; body?: unknown } = {};
  server.use(
    http.put(
      'https://gateway.test/v2/employments/:employmentId/administrative-details',
      async ({ request }) => {
        pending.body = await request.json();
        await new Promise<void>((resolve) => {
          pending.respond = resolve;
        });
        return errors
          ? HttpResponse.json({ errors }, { status: 422 })
          : HttpResponse.json({ data: {} });
      },
    ),
  );
  return pending;
}

function findField(
  fields: readonly FieldView[],
  key: string,
): FieldView | undefined {
  for (const field of fields) {
    if (field.key === key) {
      return field;
    }
    if (field.kind === 'fieldset' || field.kind === 'flat-fieldset') {
      const nested = findField(field.children, key);
      if (nested) {
        return nested;
      }
    }
  }
  return undefined;
}

function controlOf(bag: { fields: () => readonly FieldView[] }, key: string) {
  const field = findField(bag.fields(), key);
  if (field?.kind !== 'leaf') {
    throw new Error(`The leaf field ${key} is not shown`);
  }
  return field.control;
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
  schema: Record<string, unknown> = basicInformationSchema,
) {
  server.use(
    http.get(
      'https://gateway.test/v1/countries/:countryCode/global_payroll_administrative_details',
      () => HttpResponse.json({ data: schema }),
    ),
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
  await bag.submit();
  await ready(bag);
  await bag.submit();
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

    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });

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

  it('keeps an error for an unregistered field type in the form-level message', async () => {
    TestBed.overrideProvider(FIELD_COMPONENTS, { useValue: {} });
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const bag = createGPFlow();
    await ready(bag);

    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });

    expect(controlOf(bag, 'name').errors).toEqual({ server: 'is invalid' });
    expect(bag.submitError()?.message).toBe('name: is invalid');
  });

  it('asks for a correction when every error is shown under its field', async () => {
    rejectEmployment({
      basic_information: { name: ['is invalid'], email: ['is taken'] },
    });
    const bag = createGPFlow();
    await ready(bag);

    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });

    expect(bag.submitError()?.message).toBe('Some fields need a correction.');
  });

  it('clears the server error of the field the user edits, not the others', async () => {
    rejectEmployment({
      basic_information: { name: ['is invalid'], email: ['is taken'] },
    });
    const bag = createGPFlow();
    await ready(bag);
    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });

    controlOf(bag, 'name').setValue('Another name');

    expect(controlOf(bag, 'name').errors).toBeNull();
    expect(controlOf(bag, 'email').errors).toEqual({ server: 'is taken' });
  });

  it.each(['during validation', 'while saving'])(
    'lists an error for a field edited %s without hiding unchanged field errors',
    async (timing) => {
      const bag = createGPFlow();
      await reachAdministrativeDetails(bag);
      const pending = deferAdministrativeDetailsSave({
        administrative_details: { name: ['is invalid'], email: ['is taken'] },
      });
      const name = controlOf(bag, 'name');
      const submitting = bag.submit();
      if (timing === 'while saving') {
        await vi.waitFor(() => expect(pending.respond).toBeDefined());
      }
      name.setValue('Another name');
      await vi.waitFor(() => expect(pending.respond).toBeDefined());
      pending.respond?.();
      await expect(submitting).resolves.toMatchObject({ status: 'failed' });

      expect(pending.body).toMatchObject({
        administrative_details: { name: 'Example' },
      });
      expect(name.errors).toBeNull();
      expect(controlOf(bag, 'email').errors).toEqual({ server: 'is taken' });
      expect(bag.submitError()?.message).toBe('name: is invalid');
    },
  );

  it('lists an error for an unsubmitted field revealed while saving', async () => {
    const bag = createGPFlow();
    await reachAdministrativeDetails(bag);
    const showNote = controlOf(bag, 'show_note');
    showNote.setValue('no');
    await vi.waitFor(() =>
      expect(bag.fields().some((field) => field.key === 'note')).toBe(false),
    );

    const pending = deferAdministrativeDetailsSave({
      administrative_details: { note: ['is invalid'] },
    });
    const submitting = bag.submit();
    try {
      await vi.waitFor(() => expect(pending.respond).toBeDefined());
      expect(pending.body).toEqual({
        administrative_details: {
          name: 'Example',
          email: 'person@example.test',
          lock_name: 'no',
          show_note: 'no',
        },
      });

      showNote.setValue('yes');
      await vi.waitFor(() =>
        expect(controlOf(bag, 'note').value).toBe('A note'),
      );
    } finally {
      pending.respond?.();
      await submitting;
    }

    expect(controlOf(bag, 'note').errors).toBeNull();
    expect(bag.submitError()?.message).toBe('note: is invalid');
  });

  it.each(['remove', 'reorder'] as const)(
    'lists errors for the array and affected rows after a %s with identical row values',
    async (change) => {
      const bag = createGPFlow();
      await reachAdministrativeDetails(bag, {
        type: 'object',
        'x-rmt-meta': { jsfVersion: '1' },
        properties: {
          items: {
            type: 'array',
            'x-jsf-presentation': { inputType: 'group-array' },
            items: {
              type: 'object',
              properties: { label: { type: 'string' } },
            },
          },
        },
      });
      const items = () => {
        const field = bag.fields().find((view) => view.key === 'items');
        if (field?.kind !== 'array') {
          throw new Error('The items are not shown');
        }
        return field;
      };
      items().array.add();
      items().array.add();
      const [first, second] = items().array.rows;
      const firstLabel = controlOf(
        { fields: () => first.fields },
        'items.0.label',
      );
      const secondLabel = controlOf(
        { fields: () => second.fields },
        'items.1.label',
      );
      firstLabel.setValue('Same name');
      secondLabel.setValue('Same name');

      const pending = deferAdministrativeDetailsSave({
        'administrative_details.items': ['does not match'],
        'administrative_details.items.0.label': ['is invalid'],
        'administrative_details.items.1.label': ['is already used'],
      });
      const submitting = bag.submit();
      await vi.waitFor(() => expect(pending.respond).toBeDefined());
      if (change === 'remove') {
        first.remove();
      } else {
        const { control } = items();
        const firstRow = control.at(0);
        control.removeAt(0);
        control.insert(1, firstRow);
      }
      pending.respond?.();
      await expect(submitting).resolves.toMatchObject({ status: 'failed' });

      expect(pending.body).toEqual({
        administrative_details: {
          items: [{ label: 'Same name' }, { label: 'Same name' }],
        },
      });
      expect(items().array.rows.map((row) => row.id)).toEqual(
        change === 'remove' ? [second.id] : [second.id, first.id],
      );
      expect(items().control.errors).toBeNull();
      expect(firstLabel.errors).toBeNull();
      expect(secondLabel.errors).toBeNull();
      expect(bag.submitError()?.message).toBe(
        'items: does not match; items.0.label: is invalid; items.1.label: is already used',
      );
    },
  );

  it('clears the message and the field errors when the country changes', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const countryCode = signal('PRI');
    const bag = createGPFlow({ countryCode });
    await ready(bag);
    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });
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
    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });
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

    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });

    expect(bag.submitError()?.message).toBe('name: is invalid');
    expect(name.errors).toBeNull();
  });

  it('moves the error of a field that becomes locked into the message', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const bag = createGPFlow();
    await ready(bag);
    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });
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
    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });
    expect(bag.submitError()?.message).toBe('Some fields need a correction.');

    controlOf(bag, 'show_note').setValue('no');

    await vi.waitFor(() =>
      expect(bag.submitError()?.message).toBe('note: is too short'),
    );
  });

  it('clears the message and field errors when the company changes on the same step', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const companyId = signal('company-1');
    const bag = createGPFlow({ companyId });
    await ready(bag);
    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });
    const name = controlOf(bag, 'name');
    expect(name.errors).toEqual({ server: 'is invalid' });

    companyId.set('company-2');
    await ready(bag);

    expect(controlOf(bag, 'name')).not.toBe(name);
    expect(bag.submitError()).toBeNull();
    expect(controlOf(bag, 'name').errors).toBeNull();
  });

  it('lists in the message a rejection that arrives after the country changed the form', async () => {
    const pending = deferEmploymentRejection();
    const countryCode = signal('PRI');
    const bag = createGPFlow({ countryCode });
    await ready(bag);
    const submitting = bag.submit();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    countryCode.set('USA');
    await ready(bag);
    pending.respond?.();
    await expect(submitting).resolves.toMatchObject({ status: 'failed' });
    TestBed.tick();

    expect(bag.submitError()?.message).toBe('name: is invalid');
    expect(controlOf(bag, 'name').errors).toBeNull();
  });

  it('discards a create rejection that arrives after the company changes', async () => {
    const pending = deferEmploymentRejection();
    const companyId = signal('company-1');
    const onError = vi.fn();
    const bag = createGPFlow({ companyId, onError });
    await ready(bag);
    const submitting = bag.submit();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    companyId.set('company-2');
    pending.respond?.();
    await expect(submitting).resolves.toMatchObject({
      status: 'skipped',
      reason: 'employment-changed',
    });
    await ready(bag);

    expect(bag.submitError()).toBeNull();
    expect(controlOf(bag, 'name').errors).toBeNull();
    expect(onError).not.toHaveBeenCalled();
  });

  it('shows a rejection that lands right after the user jumps to the invitation', async () => {
    const pending = deferEmploymentRejection();
    const bag = createGPFlow();
    await ready(bag);
    const submitting = bag.submit();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    bag.goToStep('invite');
    pending.respond?.();
    await expect(submitting).resolves.toMatchObject({ status: 'failed' });
    TestBed.tick();

    expect(bag.step()).toBe('invite');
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

  it('attaches the 422 messages to the correct city controls in sibling fieldsets', async () => {
    const cityFieldset = (title: string) => ({
      title,
      type: 'object',
      properties: {
        city: { type: 'string', title: 'City', default: 'Toronto' },
      },
      'x-jsf-presentation': { inputType: 'fieldset' },
    });
    server.use(
      http.get(
        'https://gateway.test/v1/countries/:countryCode/global_payroll_basic_information',
        () =>
          HttpResponse.json({
            data: {
              ...basicInformationSchema,
              properties: {
                address: cityFieldset('Address'),
                billing: cityFieldset('Billing'),
              },
              allOf: [],
            },
          }),
      ),
    );
    rejectEmploymentWith({
      errors: {
        basic_information: {
          address: { city: ['Invalid address city'] },
          billing: { city: ['Invalid billing city'] },
        },
      },
    });
    const bag = createGPFlow();
    await ready(bag);

    await expect(bag.submit()).resolves.toMatchObject({
      status: 'failed',
      error: { error: { status: 422 } },
    });

    expect(controlOf(bag, 'address.city').errors).toEqual({
      server: 'Invalid address city',
    });
    expect(controlOf(bag, 'billing.city').errors).toEqual({
      server: 'Invalid billing city',
    });
    expect(bag.submitError()?.fieldErrors.map(({ field }) => field)).toEqual([
      'address.city',
      'billing.city',
    ]);
  });

  it('reports a countries request failure as a RequestError before opening the picker', async () => {
    server.use(
      http.get('https://gateway.test/v1/countries', () =>
        HttpResponse.json({ message: 'Unavailable' }, { status: 503 }),
      ),
    );
    const bag = createGPFlow({ countryCode: signal(undefined) });
    await vi.waitFor(() => {
      TestBed.tick();
      expect(bag.loadError()).toBeInstanceOf(RequestError);
    });
    expect(bag.loadError()).toHaveProperty('status', 503);
    expect(bag.fields()).toHaveLength(0);
  });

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

    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });

    expect(controlOf(bag, 'name').errors).toEqual({
      server: 'Your company name is mentioned in the name',
    });
    expect(bag.submitError()?.message).toBe('Some fields need a correction.');
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].error).toEqual({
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
    expect(onError.mock.calls[0][0].error.error.message).toBe(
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

    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });

    expect(bag.submitError()).toEqual({
      message: 'Already exists',
      fieldErrors: [],
    });
    expect(controlOf(bag, 'name').errors).toBeNull();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].error).toEqual({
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

      await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });

      expect(bag.submitError()).toEqual({
        message,
        fieldErrors: [],
      });
      expect(onError.mock.calls[0][0].error).toEqual({
        error: expect.any(Error),
        rawError: body,
        fieldErrors: [],
      });
      expect(onError.mock.calls[0][0].error.error.message).toBe(message);
    },
  );
});

describe('Global Payroll step callbacks', () => {
  it('includes the normalized API error in a failed result', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const onError = vi.fn();
    const onSuccess = vi.fn();
    const bag = createGPFlow({ onError, onSuccess });
    await ready(bag);

    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });

    expect(onSuccess).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
    const { error, rawError, fieldErrors } = onError.mock.calls[0][0].error;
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
    const submitting = bag.submit();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    countryCode.set('USA');
    await ready(bag);
    pending.respond?.();
    await expect(submitting).resolves.toMatchObject({ status: 'failed' });

    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].error.fieldErrors).toEqual([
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
    expect(onError.mock.calls[0][0].error).toEqual({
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
      [
        {
          status: 'succeeded',
          action: 'submit',
          step: 'select_country',
          employmentId: null,
          response: { data: { employment: { id: 'employment-1' } } },
        },
      ],
      [
        {
          status: 'succeeded',
          action: 'submit',
          step: 'contract_details',
          employmentId: 'employment-1',
          response: { data: {} },
        },
      ],
      [
        {
          status: 'succeeded',
          action: 'sendInvite',
          step: 'invite',
          employmentId: 'employment-1',
          response: { status: 'invited' },
        },
      ],
    ]);
    expect(steps).toEqual(['select_country', 'contract_details', 'invite']);
    expect(bag.step()).toBe('invite');
  });
});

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
        #flow="rfPayrollAdminOnboardingFlow"
        companyId="company-1"
        countryCode="PRI"
        legalEntityId="entity-1"
        (success)="succeeded.push($event)"
        (error)="failed.push($event)"
      >
        <button type="button" id="save" (click)="flow.bag.submit()">
          Save
        </button>
        <button type="button" id="invite" (click)="flow.bag.sendInvite()">
          Invite
        </button>
      </rf-payroll-admin-onboarding-flow>
    `,
  })
  class HostComponent {
    readonly succeeded: PayrollAdminCommandSuccess[] = [];
    readonly failed: PayrollAdminCommandFailure[] = [];
  }

  function renderFlow() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const flow = fixture.debugElement.children[0]
      .componentInstance as PayrollAdminOnboardingFlowComponent;
    return {
      host: fixture.componentInstance,
      bag: flow.bag,
      save: fixture.nativeElement.querySelector('#save') as HTMLButtonElement,
      invite: fixture.nativeElement.querySelector(
        '#invite',
      ) as HTMLButtonElement,
    };
  }

  it('can submit an invalid form directly from a template', async () => {
    const post = vi.fn(() => HttpResponse.json({}));
    server.use(http.post('https://gateway.test/v1/employments', post));
    const { host, bag, save } = renderFlow();
    await ready(bag);
    const note = controlOf(bag, 'note');
    note.setValue('');
    const submit = vi.spyOn(bag, 'submit');
    save.click();

    await expect(submit.mock.results[0].value).resolves.toEqual({
      status: 'invalid',
      action: 'submit',
      step: 'select_country',
      employmentId: null,
    });
    expect(note.invalid).toBe(true);
    expect(post).not.toHaveBeenCalled();
    expect(host.succeeded).toEqual([]);
    expect(host.failed).toEqual([]);
  });

  it.each([201, 422, 500])(
    'resolves a template submit returning HTTP %i with the original step context',
    async (status) => {
      const pending: { respond?: () => void } = {};
      const response = { data: { employment: { id: 'employment-1' } } };
      const body =
        status === 422
          ? { errors: { basic_information: { name: ['is invalid'] } } }
          : { message: 'The service is unavailable' };
      server.use(
        http.post('https://gateway.test/v1/employments', async () => {
          await new Promise<void>((resolve) => {
            pending.respond = resolve;
          });
          return HttpResponse.json(status === 201 ? response : body, {
            status,
          });
        }),
      );
      const { host, bag, save } = renderFlow();
      await ready(bag);
      const submit = vi.spyOn(bag, 'submit');
      save.click();

      try {
        await vi.waitFor(() => expect(pending.respond).toBeDefined());
        bag.goToStep('invite');
        expect(bag.step()).toBe('invite');
      } finally {
        pending.respond?.();
      }

      const result = await submit.mock.results[0].value;
      const context = {
        action: 'submit',
        step: 'select_country',
        employmentId: null,
      };
      if (status === 201) {
        expect(result).toEqual({ ...context, status: 'succeeded', response });
        expect(host.succeeded).toEqual([result]);
        expect(host.failed).toEqual([]);
      } else {
        expect(result).toEqual({
          ...context,
          status: 'failed',
          error: {
            error: expect.any(RequestError),
            rawError: body,
            fieldErrors:
              status === 422
                ? [
                    {
                      field: 'name',
                      messages: ['is invalid'],
                      userFriendlyLabel: 'name',
                    },
                  ]
                : [],
          },
        });
        expect(host.failed).toEqual([result]);
        expect(host.succeeded).toEqual([]);
      }
    },
  );

  it('resolves a template invite when the API refuses it', async () => {
    const body = { message: 'The employment cannot be invited' };
    server.use(
      http.post('https://gateway.test/v1/employments', () =>
        HttpResponse.json({ data: { employment: { id: 'employment-1' } } }),
      ),
      http.post('https://gateway.test/v1/employments/employment-1/invite', () =>
        HttpResponse.json(body, { status: 422 }),
      ),
    );
    const { host, bag, invite } = renderFlow();
    await ready(bag);
    await bag.submit();
    bag.goToStep('invite');
    await ready(bag);

    const sendInvite = vi.spyOn(bag, 'sendInvite');
    invite.click();

    const result = sendInvite.mock.results[0].value;
    await expect(result).resolves.toEqual({
      status: 'failed',
      action: 'sendInvite',
      step: 'invite',
      employmentId: 'employment-1',
      error: {
        error: expect.any(RequestError),
        rawError: body,
        fieldErrors: [],
      },
    });
    expect(host.failed).toEqual([await result]);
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
    readonly failed: PayrollAdminCommandFailure[] = [];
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
    const submitting = bag.submit();
    await vi.waitFor(() => expect(pending.respond).toBeDefined());

    bag.next();
    TestBed.tick();
    pending.respond?.();
    await expect(submitting).resolves.toEqual({
      status: 'succeeded',
      action: 'submit',
      step: 'administrative_details',
      employmentId: 'employment-1',
      response: { data: {} },
    });
    TestBed.tick();

    expect(bag.step()).toBe('invite');
  });

  it('moves on from the submitted step when the user went to another step during the save', async () => {
    const bag = createGPFlow();
    await reachAdministrativeDetails(bag);
    const pending = deferAdministrativeDetailsSave();
    const submitting = bag.submit();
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

    const submitting = bag.submit();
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

    const submitting = bag.submit();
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
    await bag.submit();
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
    await bag.submit();
    await ready(bag);

    bag.goToStep('select_country');
    await ready(bag);
    await bag.submit();

    expect(requests).toEqual(['POST /v1/employments', 'PUT employment-1']);
    expect(bag.employmentId()).toBe('employment-1');
    expect(onSuccess).toHaveBeenLastCalledWith({
      status: 'succeeded',
      action: 'submit',
      step: 'select_country',
      employmentId: 'employment-1',
      response: { data: { updated: true } },
    });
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
    await bag.submit();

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

    await expect(bag.submit()).resolves.toMatchObject({ status: 'failed' });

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
    const result = await inviting;
    TestBed.tick();

    expect(result).toEqual({
      status: 'succeeded',
      action: 'sendInvite',
      step: 'invite',
      employmentId: 'employment-1',
      response: { status: 'invited' },
    });
    expect(onSuccess).toHaveBeenLastCalledWith(result);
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

  function mockInvoiceScheduleLoad() {
    server.use(
      http.get('https://gateway.test/v1/employments/:employmentId', () =>
        HttpResponse.json({
          data: { employment: { contractor_type: 'standard' } },
        }),
      ),
      http.get(
        'https://gateway.test/v1/contractors/employments/:employmentId/contractor-currencies',
        () => HttpResponse.json({ data: [{ code: 'USD' }] }),
      ),
    );
  }

  async function createInvoiceScheduleFlow(employmentId = signal('emp-1')) {
    mockInvoiceScheduleLoad();
    server.use(
      http.post('https://gateway.test/v1/contractor-invoice-schedules', () =>
        HttpResponse.json({ message: 'Schedule rejected' }, { status: 422 }),
      ),
    );
    const bag = TestBed.runInInjectionContext(() =>
      injectInvoiceSchedule({
        employmentId,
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

  const createUrl = 'https://gateway.test/v1/contractor-invoice-schedules';
  const previewUrl =
    'https://gateway.test/v1/employments/:employmentId/contractor-invoices/preview';

  function deferred<T = void>() {
    let resolve!: (value: T) => void;
    let reject!: (reason: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  }

  @Component({
    imports: [
      InvoiceScheduleFlowComponent,
      InvoiceScheduleFormComponent,
      InvoiceSchedulePreviewDirective,
    ],
    template: `
      <rf-invoice-schedule-flow
        employmentId="emp-1"
        #flow="rfInvoiceScheduleFlow"
      >
        <rf-invoice-schedule-form
          [beforeSubmit]="beforeSubmit"
          (submitFailed)="submitFailures.push($event)"
        />
        <button
          rfInvoiceSchedulePreview
          (previewFailed)="
            previewFailures.push([$event, flow.bag.previewError()])
          "
        >
          Preview
        </button>
      </rf-invoice-schedule-flow>
    `,
  })
  class InvoiceScheduleHost {
    beforeSubmit?: () => void;
    readonly submitFailures: InvoiceScheduleError[] = [];
    readonly previewFailures: [InvoiceScheduleError, SubmitError | null][] = [];
  }

  async function renderInvoiceSchedule(beforeSubmit?: () => void) {
    mockInvoiceScheduleLoad();
    setClassMetadata(InvoiceScheduleFlowComponent, null, null, {
      employmentId: signalInputForJit(true),
    });
    setClassMetadata(InvoiceScheduleFormComponent, null, null, {
      beforeSubmit: signalInputForJit(false),
      submitFailed: [{ type: Output }],
    });
    setClassMetadata(InvoiceSchedulePreviewDirective, null, null, {
      previewFailed: [{ type: Output }],
    });
    setClassMetadata(FieldOutlet, null, null, {
      view: signalInputForJit(true),
    });
    TestBed.overrideComponent(FieldOutlet, {
      set: {
        template: '',
        providers: [{ provide: FIELD_COMPONENTS, useValue: {} }],
      },
    });
    const fixture = TestBed.createComponent(InvoiceScheduleHost);
    fixture.componentInstance.beforeSubmit = beforeSubmit;
    fixture.detectChanges();
    const flow = fixture.debugElement.children[0]
      .componentInstance as InvoiceScheduleFlowComponent;
    const { bag } = flow;
    await ready(bag);
    controlOf(bag, 'currency').setValue('USD');
    controlOf(bag, 'periodicity').setValue('one_time');
    controlOf(bag, 'start_date').setValue(dayFromToday(1));
    const items = () => {
      const view = bag
        .fields()
        .find((field) => field.kind === 'array' && field.key === 'items');
      if (view?.kind !== 'array') {
        throw new Error('The invoice items are not shown');
      }
      return view.array;
    };
    if (!items().rows.length) {
      items().add();
    }
    const item = items().rows[0];
    const row = { fields: () => item.fields };
    controlOf(row, 'items.0.description').setValue('Services');
    controlOf(row, 'items.0.amount').setValue(100);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    return { element, bag, host: fixture.componentInstance, fixture };
  }

  it('emits submitFailed without sending a request when beforeSubmit throws', async () => {
    const request = vi.fn(() => HttpResponse.error());
    server.use(http.post(createUrl, request));
    const rejection = new Error('Cannot submit this schedule');
    const { element, bag, host } = await renderInvoiceSchedule(() => {
      throw rejection;
    });

    element
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { cancelable: true }));

    await vi.waitFor(() =>
      expect(host.submitFailures).toEqual([
        {
          error: rejection,
          rawError: { message: rejection.message },
          fieldErrors: [],
        },
      ]),
    );
    expect(bag.submitError()).toEqual({
      message: rejection.message,
      fieldErrors: [],
    });
    expect(request).not.toHaveBeenCalled();
  });

  it('exposes the preview error synchronously in the previewFailed output on network failure', async () => {
    server.use(http.post(previewUrl, () => HttpResponse.error()));
    const { element, host } = await renderInvoiceSchedule();

    element.querySelector('button')!.click();

    await vi.waitFor(() => expect(host.previewFailures).toHaveLength(1));
    const [[failure, previewError]] = host.previewFailures;
    expect(failure.error).toBeInstanceOf(RequestError);
    expect(failure).toEqual({
      error: failure.error,
      rawError: expect.any(TypeError),
      fieldErrors: [],
    });
    expect(previewError).toEqual({
      message: failure.error.message,
      fieldErrors: [],
    });
  });

  it('clears the last submit and preview when employment changes', async () => {
    const employmentId = signal('emp-1');
    const bag = await createInvoiceScheduleFlow(employmentId);
    server.use(
      http.post(previewUrl, () =>
        HttpResponse.json({ message: 'Preview rejected' }, { status: 422 }),
      ),
    );
    expect((await bag.onSubmit()).status).toBe('failed');
    expect((await bag.previewInvoice()).status).toBe('failed');

    employmentId.set('emp-2');

    expect(bag.submitError()).toBeNull();
    expect(bag.previewError()).toBeNull();
    expect(bag.result()).toBeNull();
    expect(bag.previewResult()).toBeNull();

    await ready(bag);
    server.use(
      http.post(createUrl, () =>
        HttpResponse.json({ data: { successes: [{ id: 'schedule-2' }] } }),
      ),
      http.post(previewUrl, () =>
        HttpResponse.json({
          data: { contractor_invoice_preview: { content: 'cGRm' } },
        }),
      ),
    );
    expect((await bag.onSubmit()).status).toBe('created');
    expect((await bag.previewInvoice()).status).toBe('previewed');

    employmentId.set('emp-3');

    expect(bag.createdScheduleId()).toBeNull();
    expect(bag.preview()).toBeNull();
  });

  it.each([false, true])(
    'ignores late submit and preview responses after an employment switch (rejected: %s)',
    async (rejected) => {
      const employmentId = signal('emp-1');
      const bag = await createInvoiceScheduleFlow(employmentId);
      const oldSubmitStarted = deferred();
      const oldPreviewStarted = deferred();
      const newSubmitStarted = deferred();
      const finishOld = deferred();
      const finishNew = deferred();
      const failure = () =>
        HttpResponse.json({ message: 'Old request rejected' }, { status: 422 });
      const created = (id: string) =>
        HttpResponse.json({ data: { successes: [{ id }] } });
      server.use(
        http.post(createUrl, async ({ request }) => {
          const {
            contractor_invoice_schedules: [schedule],
          } = (await request.json()) as {
            contractor_invoice_schedules: { employment_id: string }[];
          };
          if (schedule.employment_id === 'emp-1') {
            oldSubmitStarted.resolve();
            await finishOld.promise;
            return rejected ? failure() : created('schedule-1');
          }
          newSubmitStarted.resolve();
          await finishNew.promise;
          return created('schedule-2');
        }),
        http.post(previewUrl, async () => {
          oldPreviewStarted.resolve();
          await finishOld.promise;
          return rejected
            ? failure()
            : HttpResponse.json({
                data: { contractor_invoice_preview: { content: 'cGRm' } },
              });
        }),
      );
      const oldPreview = bag.previewInvoice();
      await oldPreviewStarted.promise;
      const oldSubmit = bag.onSubmit();
      await oldSubmitStarted.promise;

      try {
        employmentId.set('emp-2');
        expect(bag.isSubmitting()).toBe(false);
        expect(bag.isPreviewing()).toBe(false);
        await ready(bag);
        const newSubmit = bag.onSubmit();
        await newSubmitStarted.promise;

        finishOld.resolve();
        expect(await oldSubmit).toEqual({ status: 'skipped' });
        expect(await oldPreview).toEqual({ status: 'skipped' });
        expect(bag.result()).toBeNull();
        expect(bag.previewResult()).toBeNull();
        expect(bag.submitError()).toBeNull();
        expect(bag.previewError()).toBeNull();
        expect(bag.isSubmitting()).toBe(true);

        finishNew.resolve();
        expect((await newSubmit).status).toBe('created');
        expect(bag.createdScheduleId()).toBe('schedule-2');
      } finally {
        finishOld.resolve();
        finishNew.resolve();
        await Promise.all([oldSubmit, oldPreview]);
      }
    },
  );

  it.each([false, true])(
    'skips an awaited beforeSubmit after employment changes (throws: %s)',
    async (throws) => {
      const employmentId = signal('emp-1');
      const bag = await createInvoiceScheduleFlow(employmentId);
      const started = deferred<InvoiceSchedulePayload>();
      const finish = deferred();
      const request = vi.fn(() => HttpResponse.error());
      server.use(http.post(createUrl, request));
      const submitting = bag.onSubmit({
        beforeSubmit: (payload) => {
          started.resolve(payload);
          return finish.promise;
        },
      });
      expect((await started.promise).employment_id).toBe('emp-1');

      employmentId.set('emp-2');
      if (throws) {
        finish.reject(new Error('Old hook rejected'));
      } else {
        finish.resolve();
      }

      expect(await submitting).toEqual({ status: 'skipped' });
      expect(request).not.toHaveBeenCalled();
      expect(bag.submitError()).toBeNull();
    },
  );

  it('discards a pending invoice preview when the flow is destroyed', async () => {
    const started = deferred();
    const finish = deferred();
    server.use(
      http.post(previewUrl, async () => {
        started.resolve();
        await finish.promise;
        return HttpResponse.json(
          { message: 'Preview rejected' },
          { status: 422 },
        );
      }),
    );
    const { bag, fixture } = await renderInvoiceSchedule();
    const previewing = bag.previewInvoice();
    try {
      await started.promise;
      expect(bag.isPreviewing()).toBe(true);
      fixture.destroy();
    } finally {
      finish.resolve();
    }

    expect(await previewing).toEqual({ status: 'skipped' });
    expect(bag.previewResult()).toBeNull();
    expect(bag.previewError()).toBeNull();
  });

  it('exposes a SubmitError with the API message', async () => {
    const bag = await createInvoiceScheduleFlow();

    await bag.onSubmit();

    expect(bag.submitError()).toEqual({
      message: 'Schedule rejected',
      fieldErrors: [],
    });
  });

  const apiErrorCases = [
    {
      name: 'plain errors map without message',
      status: 422,
      body: { errors: { currency: ['is invalid'] } },
      stepMessage: 'Something went wrong. Please try again later.',
      submitMessage: 'currency: is invalid',
      fieldErrors: [
        {
          field: 'currency',
          messages: ['is invalid'],
          userFriendlyLabel: 'currency',
        },
      ],
    },
    {
      name: 'plain errors map with message',
      status: 422,
      body: {
        message: 'Schedule rejected',
        errors: { currency: ['is invalid'] },
      },
      stepMessage: 'Schedule rejected',
      submitMessage: 'Schedule rejected; currency: is invalid',
      fieldErrors: [
        {
          field: 'currency',
          messages: ['is invalid'],
          userFriendlyLabel: 'currency',
        },
      ],
    },
    {
      name: 'nested message with param',
      status: 422,
      body: {
        error: {
          message: {
            code: 'parameter_value_invalid',
            message: 'Start date must be in the future',
            param: 'start_date',
          },
        },
      },
      stepMessage: 'Something went wrong. Please try again later.',
      submitMessage: 'start_date: Start date must be in the future',
      fieldErrors: [
        {
          field: 'start_date',
          messages: ['Start date must be in the future'],
          userFriendlyLabel: 'start_date',
        },
      ],
    },
    {
      name: 'nested message without param',
      status: 409,
      body: {
        error: {
          message: {
            code: 'conflict',
            message: 'Schedule already exists',
          },
        },
      },
      stepMessage: 'Schedule already exists',
      submitMessage: 'Schedule already exists',
      fieldErrors: [],
    },
    {
      name: 'nothing readable',
      status: 500,
      body: { error: { message: { code: 'boom' } } },
      stepMessage: 'Something went wrong. Please try again later.',
      submitMessage: 'Something went wrong. Please try again later.',
      fieldErrors: [],
    },
  ];

  it.each(apiErrorCases)(
    'reports $name on create like React',
    async ({ status, body, stepMessage, submitMessage, fieldErrors }) => {
      const bag = await createInvoiceScheduleFlow();
      server.use(
        http.post('https://gateway.test/v1/contractor-invoice-schedules', () =>
          HttpResponse.json(body, { status }),
        ),
      );

      const outcome = await bag.onSubmit();

      expect(outcome).toEqual({
        status: 'failed',
        error: {
          error: expect.any(Error),
          rawError: body,
          fieldErrors,
        },
      });
      if (outcome.status === 'failed') {
        expect(outcome.error.error.message).toBe(stepMessage);
      }
      expect(bag.submitError()).toEqual({
        message: submitMessage,
        fieldErrors,
      });
    },
  );

  it('falls back to the generic message on a non-JSON create failure', async () => {
    const bag = await createInvoiceScheduleFlow();
    server.use(
      http.post(
        'https://gateway.test/v1/contractor-invoice-schedules',
        () =>
          new HttpResponse(
            '<html><body><h1>502 Bad Gateway</h1></body></html>',
            {
              status: 502,
              headers: { 'Content-Type': 'text/html' },
            },
          ),
      ),
    );

    const outcome = await bag.onSubmit();

    expect(outcome).toEqual({
      status: 'failed',
      error: {
        error: expect.any(Error),
        rawError: { message: 'Something went wrong. Please try again later.' },
        fieldErrors: [],
      },
    });
    if (outcome.status === 'failed') {
      expect(outcome.error.error.message).toBe(
        'Something went wrong. Please try again later.',
      );
    }
    expect(bag.submitError()).toEqual({
      message: 'Something went wrong. Please try again later.',
      fieldErrors: [],
    });
  });

  it('reports HTTP 200 bulk failures like React', async () => {
    const bag = await createInvoiceScheduleFlow();
    server.use(
      http.post('https://gateway.test/v1/contractor-invoice-schedules', () =>
        HttpResponse.json({
          data: {
            successes: [],
            failures: [{ employment_id: 'emp-1', errors: ['failed'] }],
          },
        }),
      ),
    );

    const outcome = await bag.onSubmit();

    expect(outcome).toEqual({
      status: 'failed',
      error: {
        error: new Error('Failed to create invoice schedule'),
        rawError: { message: 'Failed to create invoice schedule' },
        fieldErrors: [],
      },
    });
    expect(bag.submitError()).toEqual({
      message: 'Failed to create invoice schedule',
      fieldErrors: [],
    });
  });

  it.each(apiErrorCases)(
    'reports $name on preview like React',
    async ({ status, body, stepMessage, submitMessage, fieldErrors }) => {
      const bag = await createInvoiceScheduleFlow();
      server.use(
        http.post(
          'https://gateway.test/v1/employments/emp-1/contractor-invoices/preview',
          () => HttpResponse.json(body, { status }),
        ),
      );

      const outcome = await bag.previewInvoice();

      expect(outcome).toEqual({
        status: 'failed',
        error: {
          error: expect.any(Error),
          rawError: body,
          fieldErrors,
        },
      });
      if (outcome.status === 'failed') {
        expect(outcome.error.error.message).toBe(stepMessage);
      }
      expect(bag.previewError()).toEqual({
        message: submitMessage,
        fieldErrors,
      });
    },
  );

  it('reports an empty HTTP 200 preview response as a structured error', async () => {
    const bag = await createInvoiceScheduleFlow();
    server.use(
      http.post(
        'https://gateway.test/v1/employments/emp-1/contractor-invoices/preview',
        () => HttpResponse.json({ data: {} }),
      ),
    );

    const outcome = await bag.previewInvoice();

    expect(outcome).toEqual({
      status: 'failed',
      error: {
        error: new Error('Failed to preview invoice'),
        rawError: { message: 'Failed to preview invoice' },
        fieldErrors: [],
      },
    });
    expect(bag.previewError()).toEqual({
      message: 'Failed to preview invoice',
      fieldErrors: [],
    });
  });

  it('prefers the nested error envelope over an outer summary message', async () => {
    const bag = await createInvoiceScheduleFlow();
    const body = {
      message: 'Outer summary',
      error: { message: { message: 'Schedule already exists' } },
    };
    server.use(
      http.post('https://gateway.test/v1/contractor-invoice-schedules', () =>
        HttpResponse.json(body, { status: 422 }),
      ),
    );

    const outcome = await bag.onSubmit();

    expect(outcome).toEqual({
      status: 'failed',
      error: {
        error: expect.objectContaining({ message: 'Schedule already exists' }),
        rawError: body,
        fieldErrors: [],
      },
    });
    expect(bag.submitError()).toEqual({
      message: 'Schedule already exists',
      fieldErrors: [],
    });
  });

  it('preserves the API error body on employment and currency load failures', async () => {
    const nestedWithoutParam = {
      error: {
        message: { code: 'forbidden', message: 'Employment forbidden' },
      },
    };
    server.use(
      http.get('https://gateway.test/v1/employments/emp-1', () =>
        HttpResponse.json(nestedWithoutParam, { status: 403 }),
      ),
      http.get(
        'https://gateway.test/v1/contractors/employments/emp-1/contractor-currencies',
        () => HttpResponse.json({ data: [{ code: 'USD' }] }),
      ),
    );
    const bag = TestBed.runInInjectionContext(() =>
      injectInvoiceSchedule({ employmentId: signal('emp-1') }),
    );
    await vi.waitFor(() => {
      TestBed.tick();
      expect(bag.error()).not.toBeNull();
    });

    expect(bag.error()).toBeInstanceOf(RequestError);
    expect(bag.error()).toMatchObject({
      status: 403,
      message: 'Employment forbidden',
      body: nestedWithoutParam,
    });
  });

  it('preserves field errors in RequestError on currency load failure', async () => {
    const nestedWithParam = {
      error: {
        message: {
          code: 'parameter_value_invalid',
          message: 'Invalid employment id',
          param: 'employment_id',
        },
      },
    };
    server.use(
      http.get('https://gateway.test/v1/employments/emp-1', () =>
        HttpResponse.json({
          data: { employment: { id: 'emp-1', contractor_type: 'standard' } },
        }),
      ),
      http.get(
        'https://gateway.test/v1/contractors/employments/emp-1/contractor-currencies',
        () => HttpResponse.json(nestedWithParam, { status: 422 }),
      ),
    );
    const bag = TestBed.runInInjectionContext(() =>
      injectInvoiceSchedule({ employmentId: signal('emp-1') }),
    );
    await vi.waitFor(() => {
      TestBed.tick();
      expect(bag.error()).not.toBeNull();
    });

    expect(bag.error()).toBeInstanceOf(RequestError);
    expect(bag.error()).toMatchObject({
      status: 422,
      body: nestedWithParam,
      errors: { employment_id: ['Invalid employment id'] },
    });
  });

  it('preserves API error bodies in injectIdentity and injectMagicLink', async () => {
    const identityBody = {
      error: { message: { code: 'unauthorized', message: 'Token expired' } },
    };
    const magicLinkBody = {
      error: {
        message: {
          code: 'parameter_value_invalid',
          message: 'Unknown user',
          param: 'user_id',
        },
      },
    };
    server.use(
      http.get('https://gateway.test/v1/identity/current', () =>
        HttpResponse.json(identityBody, { status: 401 }),
      ),
      http.post('https://gateway.test/v1/magic-link', () =>
        HttpResponse.json(magicLinkBody, { status: 422 }),
      ),
    );
    const { identity, magicLink } = TestBed.runInInjectionContext(() => ({
      identity: injectIdentity(),
      magicLink: injectMagicLink(),
    }));
    await vi.waitFor(() => {
      TestBed.tick();
      expect(identity.error()).not.toBeNull();
    });

    expect(identity.error()).toBeInstanceOf(RequestError);
    expect(identity.error()).toMatchObject({
      status: 401,
      message: 'Token expired',
      body: identityBody,
    });

    const thrown = await magicLink
      .generate({ path: '/dashboard', user_id: 'u-1' })
      .catch((err: unknown) => err);
    expect(thrown).toBeInstanceOf(RequestError);
    expect(thrown).toMatchObject({
      status: 422,
      body: magicLinkBody,
      errors: { user_id: ['Unknown user'] },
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
