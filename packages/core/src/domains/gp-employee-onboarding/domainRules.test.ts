import {
  buildGPEmployeeSteps,
  clearGPEmployeeTaxSubmitFailure,
  createGPEmployeeStepState,
  planGPEmployeePostSubmit,
  reconcileGPEmployeeStepState,
  rememberGPEmployeeTaxSubmitFailure,
  resolveGPEmployeeLocation,
  resolveGPEmployeeTaxAvailability,
  type GPEmployeeLocation,
  type GPEmployeeOnboardingStatus,
  type GPEmployeeStepContext,
  type GPEmployeeTaxSubmitFailures,
  type GPOnboardingStep,
} from '../../index';
import { goToStep, setStepFieldValues } from '../../steps/stepState';

const employment = {
  country: { code: 'USA' },
  work_address_details: { state: 'NY' },
  address_details: { state: 'NJ' },
};

const bankSubstep = {
  id: 'bank',
  label: 'Bank account',
  type: 'employee_provides_bank_details',
  status: 'completed',
  optional: true,
} as const;

const selfOnboarding: GPOnboardingStep = {
  id: 'self-onboarding',
  label: 'Self-onboarding',
  type: 'self_onboarding',
  status: 'completed',
  sub_steps: [bankSubstep],
};

const completion: GPOnboardingStep = {
  id: 'completion',
  label: 'Completion',
  type: 'completion',
  status: 'in_progress',
  sub_steps: [
    {
      id: 'enrollment',
      label: 'Enrollment',
      type: 'enrollment',
      status: 'completed',
      optional: false,
    },
  ],
};

const usLocation: GPEmployeeLocation = {
  countryCode: 'USA',
  jurisdiction: 'NY',
};

const notEnrolled: GPEmployeeStepContext = {
  ...usLocation,
  onboardingStatus: { kind: 'ready', steps: [selfOnboarding] },
};

const enrolled: GPEmployeeStepContext = {
  ...usLocation,
  onboardingStatus: { kind: 'ready', steps: [completion] },
};

describe('resolveGPEmployeeLocation', () => {
  it.each<[GPEmployeeLocation, GPEmployeeLocation]>([
    [
      { countryCode: 'CAN', jurisdiction: 'CA' },
      { countryCode: 'CAN', jurisdiction: 'CA' },
    ],
    [{ jurisdiction: '' }, { countryCode: 'USA', jurisdiction: '' }],
    [{}, usLocation],
  ])(
    'resolves explicit inputs before employment fields: %j',
    (inputs, expected) => {
      expect(resolveGPEmployeeLocation(inputs, employment)).toEqual(expected);
    },
  );

  it('uses the home state only when no work state is present', () => {
    expect(
      resolveGPEmployeeLocation(
        {},
        { ...employment, work_address_details: { state: '' } },
      ),
    ).toEqual({ countryCode: 'USA', jurisdiction: 'NJ' });
    expect(resolveGPEmployeeLocation({})).toEqual({
      countryCode: undefined,
      jurisdiction: undefined,
    });
  });
});

describe('employee step navigation', () => {
  it('shows the optional completed bank step and only the steps permitted before enrollment', () => {
    expect(visiblePositions(notEnrolled)).toEqual([
      ['personal_details', 0],
      ['home_address', 1],
      ['bank_account', 2],
    ]);
  });

  it('uses the first completion substep, not the parent or a later substep', () => {
    expect(
      visiblePositions({
        ...enrolled,
        onboardingStatus: {
          kind: 'ready',
          steps: [
            {
              ...completion,
              status: 'completed',
              sub_steps: [
                { ...completion.sub_steps[0], status: 'in_progress' },
                completion.sub_steps[0],
              ],
            },
          ],
        },
      }),
    ).toEqual([
      ['personal_details', 0],
      ['home_address', 1],
    ]);
  });

  it.each<[GPEmployeeLocation, [string, number][]]>([
    [
      usLocation,
      [
        ['federal_taxes', 2],
        ['state_taxes', 3],
      ],
    ],
    [{ countryCode: 'USA' }, [['federal_taxes', 2]]],
    [{ countryCode: 'CAN', jurisdiction: 'NY' }, []],
  ])(
    'numbers only accessible steps: %j',
    ({ countryCode, jurisdiction }, taxes) => {
      expect(
        visiblePositions({ ...enrolled, countryCode, jurisdiction }),
      ).toEqual([['personal_details', 0], ['home_address', 1], ...taxes]);
    },
  );

  it.each([
    { steps: [selfOnboarding, completion], index: 3 },
    { steps: [completion], index: 2 },
  ])(
    'advances from bank to federal taxes using the refreshed status (index $index)',
    ({ steps, index }) => {
      expect(planGPEmployeePostSubmit('bank_account', notEnrolled)).toEqual({
        kind: 'complete',
      });
      const freshContext: GPEmployeeStepContext = {
        ...usLocation,
        onboardingStatus: { kind: 'ready', steps },
      };
      expect(planGPEmployeePostSubmit('bank_account', freshContext)).toEqual({
        kind: 'step',
        step: { name: 'federal_taxes', index, visible: true },
      });
      expect(planGPEmployeePostSubmit('state_taxes', freshContext)).toEqual({
        kind: 'complete',
      });
    },
  );

  it('reconciles a removed active step without completing or discarding drafts', () => {
    const navigation = setStepFieldValues(
      goToStep(
        createGPEmployeeStepState(enrolled),
        buildGPEmployeeSteps(enrolled),
        'state_taxes',
      ),
      { taxElection: 'saved' },
    );
    const updated = { ...enrolled, jurisdiction: '' };
    expect(reconcileGPEmployeeStepState(navigation, updated)).toEqual({
      currentStep: { name: 'federal_taxes', index: 2, visible: true },
      totalSteps: 3,
      values: { state_taxes: { taxElection: 'saved' } },
    });
  });

  it('updates the index of an active step that remains visible when bank is added', () => {
    const navigation = goToStep(
      createGPEmployeeStepState(enrolled),
      buildGPEmployeeSteps(enrolled),
      'federal_taxes',
    );
    const updated: GPEmployeeStepContext = {
      ...enrolled,
      onboardingStatus: { kind: 'ready', steps: [selfOnboarding, completion] },
    };
    expect(reconcileGPEmployeeStepState(navigation, updated)).toEqual({
      currentStep: { name: 'federal_taxes', index: 3, visible: true },
      totalSteps: 5,
      values: null,
    });
  });

  it('does not finish at home address unless the status request succeeds', () => {
    const error = new Error('Could not load onboarding steps');
    const pending: GPEmployeeOnboardingStatus = { kind: 'pending' };
    expect(
      planGPEmployeePostSubmit('home_address', {
        ...usLocation,
        onboardingStatus: pending,
      }),
    ).toEqual({
      kind: 'status_pending',
    });
    expect(
      planGPEmployeePostSubmit('home_address', {
        ...usLocation,
        onboardingStatus: { kind: 'error', error },
      }),
    ).toEqual({
      kind: 'status_error',
      error,
      retryable: true,
    });
    expect(
      planGPEmployeePostSubmit('home_address', {
        ...usLocation,
        onboardingStatus: { kind: 'ready', steps: [] },
      }),
    ).toEqual({ kind: 'complete' });
  });
});

function visiblePositions(context: GPEmployeeStepContext) {
  return Object.values(buildGPEmployeeSteps(context))
    .filter((step) => step.visible !== false)
    .map(({ name, index }) => [name, index]);
}

describe('resolveGPEmployeeTaxAvailability', () => {
  it.each([
    [
      { ...notEnrolled, countryCode: 'CAN', jurisdiction: undefined },
      'unsupported_country',
    ],
    [{ ...notEnrolled, jurisdiction: undefined }, 'pending_enrollment'],
    [{ ...enrolled, jurisdiction: undefined }, 'no_jurisdiction'],
    [{ ...enrolled, jurisdiction: ' ' }, 'no_jurisdiction'],
  ])(
    'explains why the state tax step is not accessible: %j',
    (context, reason) => {
      expect(resolveGPEmployeeTaxAvailability('state_taxes', context)).toEqual({
        isAvailable: false,
        unavailableReason: reason,
        canSkip: false,
        retryable: false,
      });
    },
  );

  it('requires retry when the initial onboarding status fails to load', () => {
    expect(
      resolveGPEmployeeTaxAvailability('federal_taxes', {
        ...usLocation,
        onboardingStatus: {
          kind: 'error',
          error: new Error('Could not load onboarding steps'),
        },
      }),
    ).toEqual({
      isAvailable: false,
      unavailableReason: 'status_error',
      canSkip: false,
      retryable: true,
    });
  });

  it.each([400, 404, 422])(
    'allows skipping for a missing schema (HTTP %i)',
    (status) => {
      expect(
        resolveGPEmployeeTaxAvailability('federal_taxes', enrolled, {
          schemaFailure: { error: { status } },
        }),
      ).toEqual({
        isAvailable: false,
        unavailableReason: 'schema_unavailable',
        canSkip: true,
        retryable: false,
      });
    },
  );

  it.each([
    { status: 401 },
    { status: 403 },
    { status: 500 },
    new TypeError('Failed to fetch'),
    undefined,
  ])(
    'requires retry instead of skipping on a schema load error: %j',
    (error) => {
      expect(
        resolveGPEmployeeTaxAvailability('state_taxes', enrolled, {
          schemaFailure: { error },
          submitFailures: { state_taxes: 'pending_enrollment' },
        }),
      ).toEqual({
        isAvailable: false,
        unavailableReason: 'load_error',
        canSkip: false,
        retryable: true,
      });
    },
  );

  it('clears only the remembered failure for the tax step being retried', () => {
    const initial: GPEmployeeTaxSubmitFailures = {
      state_taxes: 'pending_enrollment',
    };
    expect(
      rememberGPEmployeeTaxSubmitFailure(initial, 'federal_taxes', {
        status: 404,
        message: 'Employment not found',
      }),
    ).toBe(initial);
    const remembered = rememberGPEmployeeTaxSubmitFailure(
      initial,
      'federal_taxes',
      { status: 404, message: 'Tax task not found' },
    );
    expect(
      resolveGPEmployeeTaxAvailability('federal_taxes', enrolled, {
        submitFailures: remembered,
      }),
    ).toEqual({
      isAvailable: false,
      unavailableReason: 'pending_enrollment',
      canSkip: true,
      retryable: false,
    });

    const cleared = clearGPEmployeeTaxSubmitFailure(
      remembered,
      'federal_taxes',
    );
    expect(cleared).toEqual(initial);
    expect(
      resolveGPEmployeeTaxAvailability('federal_taxes', enrolled, {
        submitFailures: cleared,
      }),
    ).toEqual({
      isAvailable: true,
      unavailableReason: null,
      canSkip: false,
      retryable: false,
    });
  });
});
