import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import {
  basicInformationSchemaV3France,
  contractDetailsSchemaV1France,
  employmentDefaultResponseFrance,
} from '@/src/flows/Onboarding/tests/fixtures';
import {
  fillBasicInformation,
  generateUniqueEmploymentId,
} from '@/src/flows/Onboarding/tests/helpers';
import { renderOnboardingFlow } from '@/src/flows/Onboarding/tests/testHarness';
import { server } from '@/src/tests/server';
import { fillRadio, queryClient } from '@/src/tests/testHelpers';

async function fillContractDetails(
  values?: Partial<{
    hasWagePortageHigherDegree: string;
    hasWagePortageYearsOfExperience: string;
    contractDurationType: string;
    annualGrossSalary: string;
  }>,
) {
  const defaultValues = {
    hasWagePortageHigherDegree: 'yes',
    hasWagePortageYearsOfExperience: 'yes',
    contractDurationType: 'indefinite', // Note: schema uses 'indefinite' or 'fixed_term', not 'yes'
    annualGrossSalary: '50000',
  };
  const newValues = {
    ...defaultValues,
    ...values,
  };
  // Wait for contract details form to be available
  await waitFor(() => {
    expect(
      screen.getByRole('radiogroup', {
        name: /Does your employee hold a higher education qualification/i,
      }),
    ).toBeInTheDocument();
  });
  // Fill has_wage_portage_higher_degree
  if (newValues.hasWagePortageHigherDegree) {
    await fillRadio(
      'Does your employee hold a higher education qualification',
      newValues.hasWagePortageHigherDegree,
    );
  }
  // Fill has_wage_portage_years_of_experience
  if (newValues.hasWagePortageYearsOfExperience) {
    await fillRadio(
      'Does the employee have at least 3 years of relevant professional experience',
      newValues.hasWagePortageYearsOfExperience,
    );
  }
  // Fill contract_duration_type
  if (newValues.contractDurationType) {
    await fillRadio('Contract duration', newValues.contractDurationType);
  }
  // Fill annual_gross_salary
  if (newValues.annualGrossSalary) {
    const salaryInput = screen.getByLabelText(/Annual gross salary/i);
    fireEvent.change(salaryInput, {
      target: { value: newValues.annualGrossSalary },
    });
  }
}

async function assertMandatoryAllowances(grossSalary: number) {
  const allowance5Percent = grossSalary * 0.05;
  const reserve10Percent = grossSalary * 0.1;
  const total = grossSalary + allowance5Percent;

  await waitFor(() => {
    expect(
      screen.getByText('Mandatory allowances', { exact: true }),
    ).toBeInTheDocument();
  });

  const allowancesSection = screen
    .getByText('Mandatory allowances', { exact: true })
    .closest('div');

  expect(allowancesSection).toHaveTextContent(
    new RegExp(`${allowance5Percent}\\s*EUR`, 'i'),
  );
  expect(allowancesSection).toHaveTextContent(
    new RegExp(`${reserve10Percent}\\s*EUR`, 'i'),
  );
  expect(allowancesSection).toHaveTextContent(
    new RegExp(`${grossSalary}\\s*EUR`, 'i'),
  );
  expect(allowancesSection).toHaveTextContent(
    new RegExp(`${total}\\s*EUR`, 'i'),
  );
}

describe('OnboardingFlow - France', () => {
  const defaultOptions = {
    jsonSchemaVersion: {
      employment_basic_information: 3,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient.clear();

    server.use(
      // GET basic information schema for France
      http.get('*/v1/countries/FRA/employment_basic_information*', () => {
        return HttpResponse.json(basicInformationSchemaV3France);
      }),
      // GET contract details schema for France
      http.get('*/v1/countries/FRA/contract_details*', () => {
        return HttpResponse.json(contractDetailsSchemaV1France);
      }),
    );
  });

  it('should submit basic information and reach contract details step', async () => {
    const { mocks } = renderOnboardingFlow({
      countryCode: 'FRA',
      skipSteps: ['select_country'],
      options: defaultOptions,
    });

    await screen.findByText(/Step: Basic Information/i);

    await fillBasicInformation(
      {
        ackNonEligibleJobTitles: true,
      },
      {
        skip: ['hasSeniorityDate'],
      },
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Name/i)).toHaveValue('John Doe');
    });

    const nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    await waitFor(() => {
      expect(mocks.onSubmit).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(screen.getByText(/Step: Contract Details/i)).toBeInTheDocument();
    });
  });

  it('should assert that computed values are correct in contract details step', async () => {
    const { mocks } = renderOnboardingFlow({
      countryCode: 'FRA',
      skipSteps: ['select_country'],
      options: defaultOptions,
    });

    await screen.findByText(/Step: Basic Information/i);

    await fillBasicInformation(
      {
        ackNonEligibleJobTitles: true,
      },
      {
        skip: ['hasSeniorityDate'],
      },
    );

    const nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    await waitFor(() => {
      expect(mocks.onSubmit).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(screen.getByText(/Step: Contract Details/i)).toBeInTheDocument();
    });

    await fillContractDetails();

    await assertMandatoryAllowances(50000);
  });

  it('should submit contract details and reach benefits step', async () => {
    server.use(
      http.get('*/v1/employments/:id', ({ params }) => {
        const employmentId = params?.id as string;
        if (!employmentId) {
          return HttpResponse.json(
            { error: 'Employment not found' },
            { status: 404 },
          );
        }

        return HttpResponse.json(employmentDefaultResponseFrance(employmentId));
      }),
    );
    const { mocks } = renderOnboardingFlow({
      countryCode: 'FRA',
      skipSteps: ['select_country'],
      employmentId: generateUniqueEmploymentId(),
      options: defaultOptions,
    });

    await screen.findByText(/Step: Basic Information/i);

    await fillBasicInformation(
      {
        ackNonEligibleJobTitles: true,
      },
      {
        skip: ['hasSeniorityDate'],
      },
    );

    let nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    await waitFor(() => {
      expect(mocks.onSubmit).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(screen.getByText(/Step: Contract Details/i)).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByLabelText('Annual gross salary')).toHaveValue('50000');
    });

    nextButton = screen.getByText(/Next Step/i);
    expect(nextButton).toBeInTheDocument();
    nextButton.click();

    await waitFor(() => {
      expect(mocks.onSubmit).toHaveBeenCalledTimes(2);
    });

    await waitFor(() => {
      expect(screen.getByText(/Step: Benefits/i)).toBeInTheDocument();
    });
  });
});
