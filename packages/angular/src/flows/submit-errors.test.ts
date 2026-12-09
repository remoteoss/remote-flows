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
import { controlState } from '../forms/control-state';
import { FieldView } from '../forms/field-contract';
import { REMOTE_CLIENT } from '../provide-remote-flows';
import { injectInvoiceSchedule } from './invoice-schedule/inject-invoice-schedule';
import { injectPayrollAdminOnboarding } from './payroll-admin-onboarding/inject-payroll-admin-onboarding';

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
} = {}) {
  return TestBed.runInInjectionContext(() =>
    injectPayrollAdminOnboarding({
      companyId,
      countryCode,
      legalEntityId: signal('entity-1'),
    }),
  );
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

    await bag.onSubmit();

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
    expect(bag.step()).toBe('basic_information');
  });

  it('asks for a correction when every error is shown under its field', async () => {
    rejectEmployment({
      basic_information: { name: ['is invalid'], email: ['is taken'] },
    });
    const bag = createGPFlow();
    await ready(bag);

    await bag.onSubmit();

    expect(bag.submitError()?.message).toBe('Some fields need a correction.');
  });

  it('clears the server error of the field the user edits, not the others', async () => {
    rejectEmployment({
      basic_information: { name: ['is invalid'], email: ['is taken'] },
    });
    const bag = createGPFlow();
    await ready(bag);
    await bag.onSubmit();

    controlOf(bag, 'name').setValue('Another name');

    expect(controlOf(bag, 'name').errors).toBeNull();
    expect(controlOf(bag, 'email').errors).toEqual({ server: 'is taken' });
  });

  it('clears the message and the field errors when the country changes', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const countryCode = signal('PRI');
    const bag = createGPFlow({ countryCode });
    await ready(bag);
    await bag.onSubmit();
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
    await bag.onSubmit();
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

    await bag.onSubmit();

    expect(bag.submitError()?.message).toBe('name: is invalid');
    expect(name.errors).toBeNull();
  });

  it('moves the error of a field that becomes locked into the message', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const bag = createGPFlow();
    await ready(bag);
    await bag.onSubmit();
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
    await bag.onSubmit();
    expect(bag.submitError()?.message).toBe('Some fields need a correction.');

    controlOf(bag, 'show_note').setValue('no');

    await vi.waitFor(() =>
      expect(bag.submitError()?.message).toBe('note: is too short'),
    );
  });

  it('clears the message and the field errors when the company changes and the form stays', async () => {
    rejectEmployment({ basic_information: { name: ['is invalid'] } });
    const companyId = signal('company-1');
    const bag = createGPFlow({ companyId });
    await ready(bag);
    await bag.onSubmit();
    const name = controlOf(bag, 'name');
    expect(name.errors).toEqual({ server: 'is invalid' });

    companyId.set('company-2');
    TestBed.tick();

    expect(controlOf(bag, 'name')).toBe(name);
    expect(bag.submitError()).toBeNull();
    expect(name.errors).toBeNull();
  });

  it('drops a rejection that arrives after the country changed', async () => {
    let respond: (() => void) | undefined;
    server.use(
      http.post('https://gateway.test/v1/employments', async () => {
        await new Promise<void>((resolve) => {
          respond = resolve;
        });
        return HttpResponse.json(
          { errors: { basic_information: { name: ['is invalid'] } } },
          { status: 422 },
        );
      }),
    );
    const countryCode = signal('PRI');
    const bag = createGPFlow({ countryCode });
    await ready(bag);
    const submitting = bag.onSubmit();
    await vi.waitFor(() => expect(respond).toBeDefined());

    countryCode.set('USA');
    await ready(bag);
    respond?.();
    await submitting;
    TestBed.tick();

    expect(bag.submitError()).toBeNull();
    expect(controlOf(bag, 'name').errors).toBeNull();
  });
});

describe('invoice schedule submit errors', () => {
  it('exposes a SubmitError with the API message', async () => {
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
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const bag = TestBed.runInInjectionContext(() =>
      injectInvoiceSchedule({
        employmentId: signal('emp-1'),
        defaultValues: {
          currency: 'USD',
          periodicity: 'one_time',
          start_date: tomorrow.toISOString().slice(0, 10),
          items: [{ description: 'Services', amount: 10000 }],
        },
      }),
    );
    await ready(bag);

    await bag.onSubmit();

    expect(bag.submitError()).toEqual({
      message: 'Schedule rejected',
      fieldErrors: [],
    });
  });
});
