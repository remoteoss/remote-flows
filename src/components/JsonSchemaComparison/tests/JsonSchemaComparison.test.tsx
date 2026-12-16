import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/src/tests/server';
import { queryClient, TestProviders } from '@/src/tests/testHelpers';
import { JsonSchemaComparison } from '../JsonSchemaComparison';

const basicInformationVersions = [
  { value: 1, label: 'v1' },
  { value: 3, label: 'v3' },
  { value: 4, label: 'v4 (Recommended)' },
];

const contractVersionsByCountry = {
  ARE: [1, 2, 3, 4, 5, 6, 7].map((value) => ({ value, label: `v${value}` })),
};

describe('JsonSchemaComparison', () => {
  let schemaRequests: string[];
  let schemaRequestCountries: string[];

  beforeEach(() => {
    queryClient.clear();
    schemaRequests = [];
    schemaRequestCountries = [];
    server.use(
      http.get('*/v1/countries', () =>
        HttpResponse.json({
          data: [
            {
              code: 'ARE',
              name: 'United Arab Emirates',
              eor_onboarding: true,
            },
            { code: 'FRA', name: 'France', eor_onboarding: true },
            { code: 'DEU', name: 'Germany', eor_onboarding: false },
          ],
        }),
      ),
      http.get('*/v1/countries/:country/:form', ({ params, request }) => {
        const version = new URL(request.url).searchParams.get(
          'json_schema_version',
        );
        const label = `${params.form} v${version}`;
        schemaRequests.push(label);
        schemaRequestCountries.push(String(params.country));

        return HttpResponse.json({
          data: {
            type: 'object',
            properties: {
              comparison_field: {
                type: 'string',
                title: label,
                'x-jsf-presentation': { inputType: 'text' },
              },
            },
            'x-jsf-fieldsets': {
              comparison_group: {
                title: `${label} group`,
                propertiesByName: ['comparison_field'],
              },
            },
          },
        });
      }),
    );
  });

  it('renders different schema versions side by side and switches between Basic Information and Contract Details', async () => {
    const user = userEvent.setup();
    render(
      <JsonSchemaComparison
        basicInformationVersions={basicInformationVersions}
        contractVersionsByCountry={contractVersionsByCountry}
      />,
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      const fields = screen.getAllByRole('textbox');
      expect(fields).toHaveLength(2);
      expect(fields[0]).toHaveAccessibleName('employment_basic_information v1');
      expect(fields[1]).toHaveAccessibleName('employment_basic_information v1');
    });
    expect(
      screen.getAllByText('employment_basic_information v1 group'),
    ).toHaveLength(2);
    expect(new Set(schemaRequests)).toEqual(
      new Set(['employment_basic_information v1']),
    );

    await user.click(screen.getByLabelText('Right Version'));
    await user.click(screen.getByRole('option', { name: 'v3' }));

    await waitFor(() => {
      const fields = screen.getAllByRole('textbox');
      expect(fields[0]).toHaveAccessibleName('employment_basic_information v1');
      expect(fields[1]).toHaveAccessibleName('employment_basic_information v3');
    });
    expect(
      screen.getByText('employment_basic_information v1 group'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('employment_basic_information v3 group'),
    ).toBeInTheDocument();
    expect(new Set(schemaRequests)).toEqual(
      new Set([
        'employment_basic_information v1',
        'employment_basic_information v3',
      ]),
    );

    await user.click(screen.getByRole('tab', { name: 'Contract Details' }));

    await waitFor(() => {
      const fields = screen.getAllByRole('textbox');
      expect(fields[0]).toHaveAccessibleName('contract_details v1');
      expect(fields[1]).toHaveAccessibleName('contract_details v3');
    });
    expect(screen.getByText('contract_details v1 group')).toBeInTheDocument();
    expect(screen.getByText('contract_details v3 group')).toBeInTheDocument();
    expect(
      schemaRequests.filter((request) =>
        request.startsWith('contract_details'),
      ),
    ).not.toHaveLength(0);
  });

  it('falls back to the latest version when the basic information list is empty', async () => {
    render(
      <JsonSchemaComparison
        basicInformationVersions={[]}
        contractVersionsByCountry={contractVersionsByCountry}
      />,
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(screen.getAllByRole('textbox')).toHaveLength(2);
    });
    expect(new Set(schemaRequests)).toEqual(
      new Set(['employment_basic_information vlatest']),
    );
  });

  it('starts from the first configured country when ARE is not configured', async () => {
    const user = userEvent.setup();
    render(
      <JsonSchemaComparison
        basicInformationVersions={basicInformationVersions}
        contractVersionsByCountry={{
          FRA: [
            { value: 2, label: 'v2' },
            { value: 3, label: 'v3' },
          ],
        }}
      />,
      { wrapper: TestProviders },
    );

    await user.click(screen.getByRole('tab', { name: 'Contract Details' }));

    await waitFor(() => {
      const fields = screen.getAllByRole('textbox');
      expect(fields[0]).toHaveAccessibleName('contract_details v2');
      expect(fields[1]).toHaveAccessibleName('contract_details v2');
    });
    expect(schemaRequests).not.toContain('contract_details v1');
  });

  it('requests basic information for a valid country when no contract mapping is configured', async () => {
    render(
      <JsonSchemaComparison
        basicInformationVersions={basicInformationVersions}
        contractVersionsByCountry={{}}
      />,
      { wrapper: TestProviders },
    );

    await waitFor(() => {
      expect(screen.getAllByRole('textbox')).toHaveLength(2);
    });
    expect(new Set(schemaRequestCountries)).toEqual(new Set(['ARE']));
  });

  it('only loads contract details for a country the dropdown offers', async () => {
    const user = userEvent.setup();
    render(
      <JsonSchemaComparison
        basicInformationVersions={basicInformationVersions}
        contractVersionsByCountry={{
          DEU: [
            { value: 1, label: 'v1' },
            { value: 2, label: 'v2' },
          ],
          FRA: [
            { value: 2, label: 'v2' },
            { value: 3, label: 'v3' },
          ],
        }}
      />,
      { wrapper: TestProviders },
    );

    await user.click(screen.getByRole('tab', { name: 'Contract Details' }));

    await waitFor(() => {
      const fields = screen.getAllByRole('textbox');
      expect(fields[0]).toHaveAccessibleName('contract_details v2');
    });
    expect(screen.getByLabelText('Country')).toHaveTextContent('France');
    expect(schemaRequestCountries.filter((c) => c !== 'ARE')).toEqual(
      expect.arrayContaining(['FRA']),
    );
    expect(schemaRequestCountries).not.toContain('DEU');
  });
});
