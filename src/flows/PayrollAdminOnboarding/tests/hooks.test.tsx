import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '@/src/tests/server';
import { usePayrollAdminOnboarding } from '@/src/flows/PayrollAdminOnboarding/hooks';
import { isMutationError } from '@/src/lib/mutations';
import { queryClient, TestProviders } from '@/src/tests/testHelpers';

const gpEnabledLegalEntity = {
  id: 'le-1',
  name: 'Acme GP Legal Entity',
  country_code: 'USA',
  is_default: true,
  global_payroll_enabled: true,
};

const legalEntitiesResponse = (legalEntities: Record<string, unknown>[]) => ({
  data: {
    legal_entities: legalEntities,
    current_page: 1,
    total_pages: 1,
    total_count: legalEntities.length,
  },
});

describe('usePayrollAdminOnboarding — legal entities', () => {
  beforeEach(() => {
    queryClient.clear();
  });

  it('defaults legalEntityId to the first GP-enabled legal entity when none is provided', async () => {
    server.use(
      http.get('*/v1/companies/*/legal-entities', () =>
        HttpResponse.json(legalEntitiesResponse([gpEnabledLegalEntity])),
      ),
    );

    const { result } = renderHook(
      () => usePayrollAdminOnboarding({ companyId: 'company-1' }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.legalEntityId).toBe('le-1');
    });
    expect(result.current.legalEntities).toEqual([gpEnabledLegalEntity]);
  });

  it('exposes an empty legalEntities array and no legalEntityId when the company has no GP-enabled legal entity', async () => {
    server.use(
      http.get('*/v1/companies/*/legal-entities', () =>
        HttpResponse.json(
          legalEntitiesResponse([
            { ...gpEnabledLegalEntity, global_payroll_enabled: false },
          ]),
        ),
      ),
    );

    const { result } = renderHook(
      () => usePayrollAdminOnboarding({ companyId: 'company-1' }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.legalEntities).toEqual([]);
    expect(result.current.legalEntityId).toBeUndefined();
  });

  it('uses an explicitly provided legalEntityId as-is, while still exposing the fetched legalEntities', async () => {
    server.use(
      http.get('*/v1/companies/*/legal-entities', () =>
        HttpResponse.json(legalEntitiesResponse([gpEnabledLegalEntity])),
      ),
    );

    const { result } = renderHook(
      () =>
        usePayrollAdminOnboarding({
          companyId: 'company-1',
          legalEntityId: 'explicit-le',
        }),
      { wrapper: TestProviders },
    );

    expect(result.current.legalEntityId).toBe('explicit-le');

    // legalEntities is still fetched and populated — it must not read as
    // empty just because an explicit legalEntityId skipped derivation, or
    // callers following the "empty legalEntities means no GP legal entity"
    // contract would be misled.
    await waitFor(() => {
      expect(result.current.legalEntities).toEqual([gpEnabledLegalEntity]);
    });
  });

  it('exposes isErrorLegalEntities when the fetch fails, instead of reading as no GP-enabled legal entity', async () => {
    server.use(
      http.get('*/v1/companies/*/legal-entities', () =>
        HttpResponse.json(
          { message: 'Internal server error' },
          { status: 500 },
        ),
      ),
    );

    const { result } = renderHook(
      () => usePayrollAdminOnboarding({ companyId: 'company-1' }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.isErrorLegalEntities).toBe(true);
    });
    expect(result.current.legalEntities).toEqual([]);
    expect(result.current.legalEntityId).toBeUndefined();
  });
});

describe('usePayrollAdminOnboarding — creating the employment', () => {
  beforeEach(() => {
    queryClient.clear();
  });

  it('fetches onboarding steps only with the created employment id', async () => {
    const onboardingStepsPaths: string[] = [];
    server.use(
      http.get('*/v1/companies/*/legal-entities', () =>
        HttpResponse.json(legalEntitiesResponse([gpEnabledLegalEntity])),
      ),
      http.get('*/v1/countries/*/global_payroll_basic_information', () =>
        HttpResponse.json({ data: { type: 'object', properties: {} } }),
      ),
      http.post('*/v1/employments', () =>
        HttpResponse.json({ data: { employment: { id: 'emp-1' } } }),
      ),
      http.get('*/v1/employments/*/onboarding-steps', ({ request }) => {
        onboardingStepsPaths.push(new URL(request.url).pathname);
        return HttpResponse.json({ data: { steps: [] } });
      }),
    );

    const { result } = renderHook(
      () =>
        usePayrollAdminOnboarding({
          companyId: 'company-1',
          countryCode: 'GBR',
        }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.legalEntityId).toBe('le-1');
    });

    await act(() => result.current.onSubmit({ country_code: 'GBR' }));

    await waitFor(() => {
      expect(result.current.apiSteps).toEqual([]);
    });
    expect(onboardingStepsPaths).toEqual([
      '/v1/employments/emp-1/onboarding-steps',
    ]);
  });

  it('rejects with a MutationErrorStructure preserving rawError, fallback message, and response on 422', async () => {
    const errorBody = {
      errors: {
        basic_information: {
          name: ['must be a full legal name'],
        },
      },
    };
    server.use(
      http.get('*/v1/companies/*/legal-entities', () =>
        HttpResponse.json(legalEntitiesResponse([gpEnabledLegalEntity])),
      ),
      http.get('*/v1/countries/*/global_payroll_basic_information', () =>
        HttpResponse.json({ data: { type: 'object', properties: {} } }),
      ),
      http.post('*/v1/employments', () =>
        HttpResponse.json(errorBody, { status: 422 }),
      ),
    );

    const { result } = renderHook(
      () =>
        usePayrollAdminOnboarding({
          companyId: 'company-1',
          countryCode: 'GBR',
        }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.legalEntityId).toBe('le-1');
    });

    const rejection = await act(() =>
      result.current
        .onSubmit({ country_code: 'GBR' })
        .catch((err: unknown) => err),
    );

    expect(isMutationError(rejection)).toBe(true);
    if (isMutationError(rejection)) {
      expect(rejection.error).toEqual(
        new Error('Something went wrong. Please try again later.'),
      );
      expect(rejection.rawError).toEqual(errorBody);
      expect(rejection.normalizedErrors).toEqual(errorBody.errors);
      expect(rejection.fieldErrors).toEqual([
        { field: 'name', messages: ['must be a full legal name'] },
      ]);
      expect(rejection.response).toBeInstanceOf(Response);
      expect(rejection.response?.status).toBe(422);
    }
  });
});

describe('usePayrollAdminOnboarding — select country step', () => {
  beforeEach(() => {
    queryClient.clear();
    server.use(
      http.get('*/v1/companies/*/legal-entities', () =>
        HttpResponse.json(legalEntitiesResponse([gpEnabledLegalEntity])),
      ),
    );
  });

  const renderSelectCountryStep = async () => {
    const { result } = renderHook(
      () => usePayrollAdminOnboarding({ companyId: 'company-1' }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.fields[0]?.options).toHaveLength(4);
    });

    return result;
  };

  it('requires a country from the offered list', async () => {
    const result = await renderSelectCountryStep();

    expect(result.current.fields[0].options).toEqual([
      { value: 'PRT', label: 'Portugal' },
      { value: 'ESP', label: 'Spain' },
      { value: 'DEU', label: 'Germany' },
      { value: 'FRA', label: 'France' },
    ]);
    await expect(
      act(() => result.current.handleValidation({ country_code: '' })),
    ).resolves.toMatchObject({
      formErrors: { country_code: 'Required field' },
    });
    await expect(
      act(() => result.current.handleValidation({ country_code: 'XXX' })),
    ).resolves.toMatchObject({
      formErrors: { country_code: 'The option "XXX" is not valid.' },
    });
    await expect(
      act(() => result.current.handleValidation({ country_code: 'PRT' })),
    ).resolves.toEqual({});
  });

  it('creates the employment with the selected country only', async () => {
    let employmentBody: unknown;
    server.use(
      http.get('*/v1/countries/*/global_payroll_basic_information', () =>
        HttpResponse.json({ data: { type: 'object', properties: {} } }),
      ),
      http.post('*/v1/employments', async ({ request }) => {
        employmentBody = await request.json();
        return HttpResponse.json({ data: { employment: { id: 'emp-1' } } });
      }),
      http.get('*/v1/employments/*/onboarding-steps', () =>
        HttpResponse.json({ data: { steps: [] } }),
      ),
    );
    const result = await renderSelectCountryStep();

    await act(() =>
      result.current.onSubmit({ country_code: 'PRT', region: 'lisbon' }),
    );
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(employmentBody).toEqual({
      type: 'global_payroll_employee',
      country_code: 'PRT',
      engaged_by_entity_slug: 'le-1',
      basic_information: { country_code: 'PRT' },
    });
  });
});

describe('usePayrollAdminOnboarding — returning to a saved step', () => {
  beforeEach(() => {
    queryClient.clear();
  });

  const conditionalSchema = {
    type: 'object',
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
      detail: {
        type: 'string',
        title: 'Detail',
        oneOf: [
          { const: 'x', title: 'X' },
          { const: 'y', title: 'Y' },
        ],
        'x-jsf-presentation': { inputType: 'select' },
      },
    },
    required: ['kind'],
    allOf: [
      {
        if: { properties: { kind: { const: 'a' } }, required: ['kind'] },
        then: { required: ['detail'] },
        else: { properties: { detail: false } },
      },
    ],
  };

  it('shows conditional fields and validates saved values without any edit', async () => {
    server.use(
      http.get('*/v1/companies/*/legal-entities', () =>
        HttpResponse.json(legalEntitiesResponse([gpEnabledLegalEntity])),
      ),
      http.get('*/v1/countries/*/global_payroll_contract_details', () =>
        HttpResponse.json({ data: conditionalSchema }),
      ),
      http.get('*/v1/employments/*/onboarding-steps', () =>
        HttpResponse.json({ data: { steps: [] } }),
      ),
    );

    const { result } = renderHook(
      () =>
        usePayrollAdminOnboarding({
          companyId: 'company-1',
          countryCode: 'FRA',
          employmentId: 'emp-1',
          initialValues: { contract_details: { kind: 'a', detail: 'x' } },
        }),
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(result.current.fields.length).toBeGreaterThan(0);
    });

    const detail = result.current.fields.find((f) => f.name === 'detail');
    expect(detail?.isVisible).toBe(true);
    expect(
      await result.current.handleValidation({ kind: 'a', detail: 'x' }),
    ).toEqual({ formErrors: undefined });
  });
});
