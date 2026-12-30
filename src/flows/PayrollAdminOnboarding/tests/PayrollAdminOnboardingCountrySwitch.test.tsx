import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { usePayrollAdminOnboarding } from '@/src/flows/PayrollAdminOnboarding/hooks';
import { server } from '@/src/tests/server';
import { queryClient, TestProviders } from '@/src/tests/testHelpers';

it('keeps live conditional values when the country schema changes', async () => {
  queryClient.clear();
  server.use(
    http.get(
      '*/v1/countries/:country/global_payroll_basic_information',
      ({ params }) =>
        HttpResponse.json({
          data: {
            type: 'object',
            properties: {
              country_code: { type: 'string', title: 'Country' },
              [`country_${params.country}`]: {
                type: 'string',
                title: 'Country field',
              },
              has_reference: { type: 'string', title: 'Has reference' },
              reference: { type: 'string', title: 'Reference' },
            },
            allOf: [
              {
                if: {
                  properties: { has_reference: { const: 'yes' } },
                  required: ['has_reference'],
                },
                then: { required: ['reference'] },
                else: { properties: { reference: false } },
              },
            ],
          },
        }),
    ),
  );

  const { result } = renderHook(
    () =>
      usePayrollAdminOnboarding({
        companyId: 'company-1',
        countryCode: 'FRA',
        initialValues: { basic_information: { has_reference: 'no' } },
      }),
    { wrapper: TestProviders },
  );
  const findField = (name: string) =>
    result.current.fields.find((field) => field.name === name);
  await waitFor(() => expect(findField('country_FRA')).toBeDefined());

  const liveValues = { has_reference: 'yes', reference: 'New reference' };
  act(() =>
    result.current.setFieldValues({ ...liveValues, country_code: 'FRA' }),
  );
  await waitFor(() => expect(findField('reference')?.isVisible).toBe(true));

  const switchedValues = { ...liveValues, country_code: 'PRT' };
  act(() => result.current.setFieldValues(switchedValues));
  await waitFor(() => expect(findField('country_PRT')).toBeDefined());

  expect.soft(findField('reference')?.isVisible).toBe(true);
  expect(await result.current.parseFormValues(switchedValues)).toEqual(
    switchedValues,
  );
});

it('converts display-unit money values through onValuesChange when the schema is ready', async () => {
  queryClient.clear();
  server.use(
    http.get(
      '*/v1/countries/:country/global_payroll_basic_information',
      ({ params }) =>
        HttpResponse.json({
          data: {
            type: 'object',
            properties: {
              country_code: { type: 'string', title: 'Country' },
              [`country_${params.country}`]: {
                type: 'string',
                title: 'Country field',
              },
              salary: {
                type: 'integer',
                title: 'Salary',
                'x-jsf-presentation': { inputType: 'money', currency: 'EUR' },
              },
              bonus_reason: { type: 'string', title: 'Bonus reason' },
            },
            allOf: [
              {
                if: {
                  properties: { salary: { minimum: 500000 } },
                  required: ['salary'],
                },
                then: { required: ['bonus_reason'] },
                else: { properties: { bonus_reason: false } },
              },
            ],
          },
        }),
    ),
  );

  const { result } = renderHook(
    () =>
      usePayrollAdminOnboarding({
        companyId: 'company-1',
        countryCode: 'FRA',
        initialValues: { basic_information: { salary: 5000 } },
      }),
    { wrapper: TestProviders },
  );
  const findField = (name: string) =>
    result.current.fields.find((field) => field.name === name);

  await waitFor(() => expect(findField('bonus_reason')?.isVisible).toBe(true));
  expect(await result.current.parseFormValues({ salary: 5000 })).toEqual({
    salary: 500000,
  });
});

it('does not submit against a different schema version than the loaded form', async () => {
  queryClient.clear();
  const writes: unknown[] = [];
  let requestedVersion3 = false;
  let releaseVersion3!: () => void;
  const version3 = new Promise<void>((resolve) => {
    releaseVersion3 = resolve;
  });
  server.use(
    http.get(
      '*/v1/countries/PRI/global_payroll_basic_information',
      async ({ request }) => {
        const version = new URL(request.url).searchParams.get(
          'json_schema_version',
        );
        if (version === '3') {
          requestedVersion3 = true;
          await version3;
        }
        return HttpResponse.json({
          data: {
            type: 'object',
            properties: {
              country_code: { type: 'string', title: 'Country' },
              [`name_v${version}`]: { type: 'string', title: 'Name' },
            },
          },
        });
      },
    ),
    http.post('*/v1/employments', async ({ request }) => {
      writes.push({
        version: new URL(request.url).searchParams.get('json_schema_version'),
        body: await request.json(),
      });
      return HttpResponse.json({
        data: { employment: { id: 'employment-a' } },
      });
    }),
    http.get('*/v1/employments/employment-a/onboarding-steps', () =>
      HttpResponse.json({ data: { steps: [] } }),
    ),
  );
  const { result, rerender } = renderHook(
    ({
      version,
      frenchVersion,
    }: {
      version?: number;
      frenchVersion?: number;
    }) =>
      usePayrollAdminOnboarding({
        companyId: 'company-1',
        countryCode: 'PRI',
        legalEntityId: 'entity-a',
        options: {
          jsonSchemaVersion:
            version === undefined
              ? undefined
              : { global_payroll_basic_information: version },
          jsonSchemaVersionByCountry:
            frenchVersion === undefined
              ? undefined
              : { FRA: { global_payroll_basic_information: frenchVersion } },
        },
      }),
    { initialProps: {}, wrapper: TestProviders },
  );
  const waitForName = (name: string) =>
    waitFor(() =>
      expect(result.current.fields.map((field) => field.name)).toContain(name),
    );

  try {
    await waitForName('name_vlatest');
    const submitLatest = result.current.onSubmit;
    rerender({ frenchVersion: 5 });
    await expect(
      submitLatest({ country_code: 'FRA', name_vlatest: 'Employee' }),
    ).rejects.toThrow('Load the form for the selected country');

    rerender({ version: 3, frenchVersion: 5 });
    await waitFor(() => expect(requestedVersion3).toBe(true));
    await expect(
      result.current.onSubmit({
        country_code: 'PRI',
        name_vlatest: 'Employee',
      }),
    ).rejects.toThrow('Wait for the form to load');
    await expect(
      submitLatest({ country_code: 'PRI', name_vlatest: 'Employee' }),
    ).rejects.toThrow('The form changed');
    expect(writes).toEqual([]);

    rerender({ version: 4, frenchVersion: 5 });
    await waitForName('name_v4');
    releaseVersion3();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    await act(() =>
      result.current.onSubmit({ country_code: 'PRI', name_v4: 'Employee' }),
    );
    expect(writes).toEqual([
      {
        version: '4',
        body: {
          type: 'global_payroll_employee',
          country_code: 'PRI',
          engaged_by_entity_slug: 'entity-a',
          basic_information: { country_code: 'PRI', name_v4: 'Employee' },
        },
      },
    ]);
  } finally {
    releaseVersion3();
  }
});
