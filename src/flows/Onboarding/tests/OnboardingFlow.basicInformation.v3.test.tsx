import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import { getYearMonthDate } from '@/src/common/dates';
import {
  basicInformationSchemaV3Korea,
  basicInformationSchemaV3Portugal,
  contractDetailsSchemaV1Portugal,
  employmentUpdatedResponse,
} from '@/src/flows/Onboarding/tests/fixtures';
import { generateUniqueEmploymentId } from '@/src/flows/Onboarding/tests/helpers';
import {
  createEmploymentResponse,
  renderOnboardingFlow,
} from '@/src/flows/Onboarding/tests/testHarness';
import { server } from '@/src/tests/server';
import {
  fillDatePickerByTestId,
  fillRadio,
  queryClient,
} from '@/src/tests/testHelpers';

describe('OnboardingFlow - Basic Information v3', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryClient.clear();

    server.use(
      http.get('*/v1/employments/:id', ({ params }) => {
        return HttpResponse.json(createEmploymentResponse({ id: params?.id }));
      }),
    );
  });

  describe('Portugal v3 basic information EOR', () => {
    beforeEach(() => {
      server.use(
        http.get('*/v1/countries/PRT/employment_basic_information*', () => {
          return HttpResponse.json(basicInformationSchemaV3Portugal);
        }),
        http.get('*/v1/countries/PRT/contract_details*', () => {
          return HttpResponse.json(contractDetailsSchemaV1Portugal);
        }),
      );
    });

    it('should render the basic information form correctly', async () => {
      renderOnboardingFlow({
        countryCode: 'PRT',
        skipSteps: ['select_country'],
        options: {
          jsonSchemaVersion: {
            employment_basic_information: 3,
          },
        },
      });

      await screen.findByText(/Step: Basic Information/i);

      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });

      await waitFor(() => {
        expect(
          screen.getByLabelText(/Does the employee have a seniority date?/i),
        ).toBeInTheDocument();
      });
    });

    it('should submit correct payload structure with v3 fieldsets', async () => {
      const patchSpy = vi.fn();

      server.use(
        http.patch('*/v1/employments/*', async ({ request }) => {
          const body = await request.json();
          patchSpy(body);
          return HttpResponse.json(employmentUpdatedResponse);
        }),
      );

      renderOnboardingFlow({
        employmentId: generateUniqueEmploymentId(),
        countryCode: 'PRT',
        skipSteps: ['select_country'],
        options: {
          jsonSchemaVersion: {
            employment_basic_information: 3,
          },
        },
      });

      await screen.findByText(/Step: Basic Information/i);

      // Form will be pre-filled from employmentDefaultResponse
      // Just modify one field to trigger the update
      await waitFor(() => {
        expect(screen.getByLabelText(/Personal email/i)).toBeInTheDocument();
      });

      await fillRadio('Does the employee have a seniority date?', 'Yes');

      await waitFor(() => {
        expect(
          screen.getByRole('radiogroup', {
            name: /Does the employee have a seniority date?/i,
          }),
        ).toBeInTheDocument();
      });

      const startDate = new Date();
      startDate.setMonth(startDate.getMonth() + 3);
      const { year, month, day } = getYearMonthDate(startDate);
      await fillDatePickerByTestId(
        `${year}-${month}-${day}`,
        'provisional_start_date',
      );
      await fillDatePickerByTestId('2026-02-11', 'seniority_date');

      // Submit the form
      const nextButton = screen.getByText(/Next Step/i);
      nextButton.click();

      // Wait for PATCH to be called
      await waitFor(() => {
        expect(patchSpy).toHaveBeenCalledTimes(1);
      });

      // Assert payload structure
      const payload = patchSpy.mock.calls[0][0];

      expect(payload).toMatchObject({
        basic_information: {
          name: expect.any(String),
          email: expect.any(String),
          work_email: expect.any(String),
          job_title: expect.any(String),
          has_seniority_date: 'yes',
          seniority_date: '2026-02-11',
          tax_servicing_countries: expect.any(Array),
          tax_job_category: expect.any(String),
        },
        pricing_plan_details: {
          frequency: 'monthly',
        },
      });
    });
  });

  describe('Korea (no seniority field)', () => {
    beforeEach(() => {
      server.use(
        http.get('*/v1/countries/KOR/employment_basic_information*', () => {
          return HttpResponse.json(basicInformationSchemaV3Korea);
        }),
      );
    });

    it('should render the basic information form correctly', async () => {
      renderOnboardingFlow({
        countryCode: 'KOR',
        skipSteps: ['select_country'],
        options: {
          jsonSchemaVersion: {
            employment_basic_information: 3,
          },
        },
      });

      await screen.findByText(/Step: Basic Information/i);

      await waitFor(() => {
        expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
      });

      expect(
        screen.queryByLabelText(/Seniority date/i),
      ).not.toBeInTheDocument();
      expect(
        screen.getByText(
          'Previous seniority cannot be recognized in South Korea',
        ),
      ).toBeInTheDocument();
    });
  });
});
