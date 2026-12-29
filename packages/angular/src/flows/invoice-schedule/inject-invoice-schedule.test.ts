import '@angular/compiler';
import {
  isSignal,
  provideZonelessChangeDetection,
  signal,
} from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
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
import * as formStore from '../../forms/form-store';
import { provideRemoteFlows } from '../../provide-remote-flows';
import { injectInvoiceSchedule } from './inject-invoice-schedule';

const invoiceDefaults = {
  currency: '',
  periodicity: '',
  start_date: '',
  number: '',
  note: '',
};

let queryClient: QueryClient;

beforeAll(() => {
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
});

beforeEach(() => {
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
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
});

afterEach(() => {
  TestBed.resetTestingModule();
  queryClient.clear();
  vi.restoreAllMocks();
});

afterAll(() => TestBed.resetTestEnvironment());

function invoiceValues(bag: ReturnType<typeof injectInvoiceSchedule>) {
  return Object.fromEntries(
    Object.keys(invoiceDefaults).map((key) => [
      key,
      bag.fields().find((field) => field.key === key)?.control?.value,
    ]),
  );
}

describe('invoice schedule defaults', () => {
  it.each([
    { name: 'fallbacks', defaultValues: undefined, expected: invoiceDefaults },
    {
      name: 'caller overrides',
      defaultValues: {
        currency: 'USD',
        periodicity: 'one_time',
        start_date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
        number: 'INV-7',
        note: 'Retainer',
      },
    },
    {
      name: 'normalized empty and null caller values',
      defaultValues: {
        currency: null,
        periodicity: '',
        start_date: null,
        number: '',
        note: null,
      },
      expected: invoiceDefaults,
    },
  ])(
    'owns $name when the schema arrives and is recreated',
    async (testCase) => {
      const { defaultValues } = testCase;
      const expected = testCase.expected ?? defaultValues;
      const createStore = vi.spyOn(formStore, 'createFormStore');
      const employmentId = signal('');
      const bag = TestBed.runInInjectionContext(() =>
        injectInvoiceSchedule({ employmentId, defaultValues }),
      );
      TestBed.tick();

      expect(createStore).toHaveBeenCalledOnce();
      expect(createStore).toHaveBeenCalledWith({
        fieldComponents: {},
        schema: expect.any(Function),
        key: employmentId,
        defaultValues: { ...invoiceDefaults, ...defaultValues },
      });
      expect(bag.fields()).toEqual([]);
      expect(await bag.onSubmit()).toEqual({ status: 'skipped' });

      employmentId.set('emp-1');
      await vi.waitFor(() => {
        TestBed.tick();
        expect(bag.isLoading()).toBe(false);
        expect(invoiceValues(bag)).toEqual(expected);
      });

      const note = bag.fields().find((field) => field.key === 'note');
      if (note?.kind !== 'leaf') {
        throw new Error('The note field is not shown');
      }
      note.control.setValue('Edited');
      employmentId.set('emp-2');
      await vi.waitFor(() => {
        TestBed.tick();
        expect(bag.isLoading()).toBe(false);
        expect(invoiceValues(bag)).toEqual(expected);
      });
    },
  );

  it('starts with clean fields on every switch between cached employments', async () => {
    queryClient.setDefaultOptions({
      queries: { retry: false, staleTime: Infinity },
    });
    const currencies = vi.fn((employmentId: string) =>
      HttpResponse.json({
        data: [{ code: employmentId === 'emp-1' ? 'USD' : 'EUR' }],
      }),
    );
    server.use(
      http.get(
        'https://gateway.test/v1/contractors/employments/:employmentId/contractor-currencies',
        ({ params }) => currencies(String(params.employmentId)),
      ),
    );
    const employmentId = signal('emp-1');
    const [bag, warmBag, fields$] = TestBed.runInInjectionContext(() => {
      const bag = injectInvoiceSchedule({ employmentId });
      const warmBag = injectInvoiceSchedule({ employmentId: signal('emp-2') });
      return [bag, warmBag, toObservable(bag.fields)] as const;
    });
    const seen = vi.fn();
    const subscription = fields$.subscribe(seen);
    try {
      const note = () => {
        const field = bag.fields().find((field) => field.key === 'note');
        if (field?.kind !== 'leaf') {
          throw new Error('The note field is not shown');
        }
        return field.control;
      };
      await vi.waitFor(() => {
        TestBed.tick();
        expect(invoiceValues(bag)).toEqual(invoiceDefaults);
        expect(invoiceValues(warmBag)).toEqual(invoiceDefaults);
      });
      expect(isSignal(bag.fields)).toBe(true);
      expect(seen).toHaveBeenLastCalledWith(bag.fields());
      const first = note();
      first.setValue('First employment edit');
      employmentId.set('emp-2');
      TestBed.tick();
      expect(bag.isLoading()).toBe(false);
      const second = note();
      expect(second).not.toBe(first);
      expect(second.value).toBe('');
      second.setValue('Second employment edit');
      employmentId.set('emp-1');
      TestBed.tick();
      expect(bag.isLoading()).toBe(false);
      expect(note()).not.toBe(first);
      expect(note().value).toBe('');
      expect(currencies.mock.calls.map(([id]) => id).sort()).toEqual([
        'emp-1',
        'emp-2',
      ]);
    } finally {
      subscription.unsubscribe();
    }
  });
});
