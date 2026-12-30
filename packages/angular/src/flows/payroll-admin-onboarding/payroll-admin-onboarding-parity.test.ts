import '@angular/compiler';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BrowserTestingModule,
  platformBrowserTesting,
} from '@angular/platform-browser/testing';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { usePayrollAdminOnboarding } from '@/src/flows/PayrollAdminOnboarding/hooks';
import { server } from '@/src/tests/server';
import { queryClient, TestProviders } from '@/src/tests/testHelpers';
import { provideRemoteFlows } from '../../provide-remote-flows';
import { injectPayrollAdminOnboarding } from './inject-payroll-admin-onboarding';

type VersionOptions = Parameters<
  typeof usePayrollAdminOnboarding
>[0]['options'];

function mountReact(options?: VersionOptions) {
  const { result, rerender } = renderHook(
    (companyId: string) =>
      usePayrollAdminOnboarding({ companyId, countryCode: 'PRI', options }),
    { initialProps: 'company-a', wrapper: TestProviders },
  );

  return {
    read: () => ({
      step: result.current.stepState.currentStep.name,
      employmentId: result.current.employmentId ?? null,
      legalEntityId: result.current.legalEntityId,
      fields: result.current.fields
        .filter((field) => field.isVisible)
        .map((field) => field.name),
    }),
    async submit(fieldName: string, value: string) {
      await act(async () => {
        const bag = result.current;
        await bag.onSubmit({ [fieldName]: value });
        bag.next();
      });
    },
    back: () => act(() => result.current.back()),
    switchCountry: (country: string) =>
      act(() => result.current.setInternalCountryCode(country)),
    switchCompany: (id: string) => rerender(id),
  };
}

function mountAngular(options?: VersionOptions) {
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideRemoteFlows({
        fields: {},
        proxy: { url: 'http://gateway.test' },
      }),
    ],
  });
  const companyId = signal('company-a');
  const countryCode = signal('PRI');
  const bag = TestBed.runInInjectionContext(() =>
    injectPayrollAdminOnboarding({
      companyId,
      countryCode,
      legalEntityId: signal<string | undefined>(undefined),
      options: signal(options),
    }),
  );

  return {
    read: () => {
      TestBed.tick();
      return {
        step: bag.step(),
        employmentId: bag.employmentId(),
        legalEntityId: bag.legalEntityId(),
        fields: bag.fields().map((field) => field.key),
      };
    },
    async submit(fieldName: string, value: string) {
      const field = bag.fields().find((field) => field.key === fieldName);
      if (field?.kind !== 'leaf') {
        throw new Error(`Expected a field named ${fieldName}`);
      }
      field.control.setValue(value);
      expect((await bag.submit()).status).toBe('succeeded');
    },
    back: () => bag.back(),
    switchCountry: (country: string) => countryCode.set(country),
    switchCompany: (id: string) => companyId.set(id),
  };
}

function textSchema(name: string) {
  return {
    data: {
      type: 'object',
      'x-rmt-meta': { jsfVersion: '1' },
      properties: { [name]: { type: 'string', title: name } },
      required: [name],
    },
  };
}

beforeAll(() => {
  TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
});

afterAll(() => TestBed.resetTestEnvironment());

afterEach(() => {
  TestBed.resetTestingModule();
  queryClient.clear();
});

it.each([
  ['React', mountReact],
  ['Angular', mountAngular],
] as const)(
  '%s clears the active employment when the company changes',
  async (_, mount) => {
    const created: unknown[] = [];
    const companyRequests: string[] = [];
    server.use(
      http.get(
        '*/v1/companies/:companyId/legal-entities',
        ({ params, request }) => {
          const url = new URL(request.url);
          companyRequests.push(url.pathname);
          return HttpResponse.json({
            data: {
              legal_entities: [
                {
                  id: `entity-${params.companyId}`,
                  global_payroll_enabled: true,
                },
              ],
            },
          });
        },
      ),
      http.get('*/v1/countries', () =>
        HttpResponse.json({ data: [{ code: 'PRI', name: 'Puerto Rico' }] }),
      ),
      http.get('*/v1/countries/PRI/global_payroll_basic_information', () =>
        HttpResponse.json(textSchema('name')),
      ),
      http.get('*/v1/countries/PRI/global_payroll_contract_details', () =>
        HttpResponse.json(textSchema('job_title')),
      ),
      http.get('*/v1/employments/employment-a/onboarding-steps', () =>
        HttpResponse.json({ data: { steps: [] } }),
      ),
      http.post('*/v1/employments', async ({ request }) => {
        created.push(await request.json());
        return HttpResponse.json({
          data: { employment: { id: 'employment-a' } },
        });
      }),
    );

    const flow = mount();
    await waitFor(() =>
      expect(flow.read()).toEqual({
        step: 'select_country',
        employmentId: null,
        legalEntityId: 'entity-company-a',
        fields: ['name'],
      }),
    );

    await flow.submit('name', 'Example Employee');
    expect(created).toEqual([
      {
        type: 'global_payroll_employee',
        country_code: 'PRI',
        engaged_by_entity_slug: 'entity-company-a',
        basic_information: { name: 'Example Employee' },
      },
    ]);
    await waitFor(() =>
      expect(flow.read()).toEqual({
        step: 'contract_details',
        employmentId: 'employment-a',
        legalEntityId: 'entity-company-a',
        fields: ['job_title'],
      }),
    );

    flow.switchCompany('company-b');
    await waitFor(() =>
      expect(flow.read().legalEntityId).toBe('entity-company-b'),
    );
    expect(companyRequests).toEqual([
      '/v1/companies/company-a/legal-entities',
      '/v1/companies/company-b/legal-entities',
    ]);
    await waitFor(() =>
      expect(flow.read()).toEqual({
        step: 'select_country',
        employmentId: null,
        legalEntityId: 'entity-company-b',
        fields: ['name'],
      }),
    );
  },
);

it.each([
  ['React', mountReact],
  ['Angular', mountAngular],
] as const)(
  '%s uses the active country and form version when loading and saving',
  async (_, mount) => {
    const savedVersions: (string | null)[] = [];
    const updateVersionParams = {
      'basic-information': 'employment_basic_information_json_schema_version',
      'contract-details': 'contract_details_json_schema_version',
      'administrative-details': 'administrative_details_json_schema_version',
    } as const;
    server.use(
      http.get('*/v1/companies/:id/legal-entities', () =>
        HttpResponse.json({
          data: {
            legal_entities: [{ id: 'entity-a', global_payroll_enabled: true }],
          },
        }),
      ),
      http.get('*/v1/countries', () => HttpResponse.json({ data: [] })),
      http.get('*/v1/countries/:country/:form', ({ params, request }) => {
        const version = new URL(request.url).searchParams.get(
          'json_schema_version',
        );
        return HttpResponse.json(
          textSchema(`${params.country}_${params.form}_${version}`),
        );
      }),
      http.post('*/v1/employments', ({ request }) => {
        savedVersions.push(
          new URL(request.url).searchParams.get('json_schema_version'),
        );
        return HttpResponse.json({
          data: { employment: { id: 'employment-a' } },
        });
      }),
      http.get('*/v1/employments/employment-a/onboarding-steps', () =>
        HttpResponse.json({ data: { steps: [] } }),
      ),
      ...Object.entries(updateVersionParams).map(([step, param]) =>
        http.put(`*/v2/employments/employment-a/${step}`, ({ request }) => {
          savedVersions.push(new URL(request.url).searchParams.get(param));
          return HttpResponse.json({ data: {} });
        }),
      ),
    );

    const flow = mount({
      jsonSchemaVersion: {
        global_payroll_basic_information: 2,
        global_payroll_contract_details: 3,
      },
      jsonSchemaVersionByCountry: {
        FRA: { global_payroll_basic_information: 4 },
      },
    });
    const waitForField = (name: string) =>
      waitFor(() => expect(flow.read().fields).toEqual([name]));

    await waitForField('PRI_global_payroll_basic_information_2');
    await waitFor(() => expect(flow.read().legalEntityId).toBe('entity-a'));
    flow.switchCountry('FRA');
    const basicInformation = 'FRA_global_payroll_basic_information_4';
    await waitForField(basicInformation);
    await flow.submit(basicInformation, 'Employee');

    const contractDetails = 'FRA_global_payroll_contract_details_3';
    await waitForField(contractDetails);
    flow.back();
    await waitForField(basicInformation);
    await flow.submit(basicInformation, 'Updated employee');
    await waitForField(contractDetails);
    await flow.submit(contractDetails, 'Engineer');

    const administrativeDetails =
      'FRA_global_payroll_administrative_details_latest';
    await waitForField(administrativeDetails);
    await flow.submit(administrativeDetails, 'Example reference');
    expect(savedVersions).toEqual(['4', '4', '3', 'latest']);
  },
);
