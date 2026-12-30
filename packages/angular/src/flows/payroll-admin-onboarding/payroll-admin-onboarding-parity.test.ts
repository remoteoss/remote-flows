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

function mountReact() {
  const { result, rerender } = renderHook(
    (companyId: string) =>
      usePayrollAdminOnboarding({ companyId, countryCode: 'PRI' }),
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
    async submitBasicInformation(name: string) {
      await act(async () => {
        const bag = result.current;
        await bag.onSubmit({ name });
        bag.next();
      });
    },
    switchCompany: (id: string) => rerender(id),
  };
}

function mountAngular() {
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
  const bag = TestBed.runInInjectionContext(() =>
    injectPayrollAdminOnboarding({
      companyId,
      countryCode: signal('PRI'),
      legalEntityId: signal<string | undefined>(undefined),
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
    async submitBasicInformation(name: string) {
      const field = bag.fields().find((field) => field.key === 'name');
      if (field?.kind !== 'leaf') {
        throw new Error('Expected a name field');
      }
      field.control.setValue(name);
      await bag.submit();
    },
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

    await flow.submitBasicInformation('Example Employee');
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
