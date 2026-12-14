import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { server } from '@/src/tests/server';
import { queryClient, TestProviders } from '@/src/tests/testHelpers';
import { JsonSchemaComparison } from '../JsonSchemaComparison';

describe('JsonSchemaComparison', () => {
  let schemaRequests: string[];

  beforeEach(() => {
    queryClient.clear();
    schemaRequests = [];
    server.use(
      http.get('*/v1/countries', () =>
        HttpResponse.json({
          data: [
            {
              code: 'ARE',
              name: 'United Arab Emirates',
              eor_onboarding: true,
            },
          ],
        }),
      ),
      http.get('*/v1/countries/:country/:form', ({ params, request }) => {
        const version = new URL(request.url).searchParams.get(
          'json_schema_version',
        );
        const label = `${params.form} v${version}`;
        schemaRequests.push(label);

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
    render(<JsonSchemaComparison />, { wrapper: TestProviders });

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
});
