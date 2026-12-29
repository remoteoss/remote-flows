import {
  createGPAdminStepState,
  getGPAdminDraft,
  getGPAdminSchemaRequest,
  reduceGPAdminStep,
} from './stepReducer';

const newOnboarding = { countryCode: 'PRI' };
const afterCreate = { ...newOnboarding, employmentId: 'emp-1' };
const resumed = { ...afterCreate, initialEmploymentId: 'emp-1' };

it('rejects form-step navigation before creation but allows a direct invitation jump', () => {
  const state = createGPAdminStepState(newOnboarding);

  expect(
    reduceGPAdminStep(state, { type: 'next', values: {} }, newOnboarding),
  ).toBe(state);
  for (const step of ['contract_details', 'administrative_details'] as const) {
    expect(
      reduceGPAdminStep(state, { type: 'jump', step }, newOnboarding),
    ).toBe(state);
  }

  const invitation = reduceGPAdminStep(
    state,
    { type: 'jump', step: 'invite' },
    newOnboarding,
  );
  expect(invitation.navigation.currentStep.name).toBe('invite');
  const back = reduceGPAdminStep(
    invitation,
    { type: 'back', values: {} },
    newOnboarding,
  );
  expect(back.navigation.currentStep.name).toBe('select_country');
});

it('keeps earlier basic information when the picker only supplies a country', () => {
  const draft = reduceGPAdminStep(
    createGPAdminStepState(newOnboarding),
    { type: 'pick-country', values: { name: 'Example', country_code: 'PRI' } },
    newOnboarding,
  );
  const picked = reduceGPAdminStep(
    draft,
    { type: 'pick-country', values: { country_code: 'PRT' } },
    newOnboarding,
  );
  expect(getGPAdminDraft(picked, 'PRT')).toEqual({
    name: 'Example',
    country_code: 'PRT',
  });
});

it('uses the submitted step and its draft even if the user has navigated away', () => {
  const state = createGPAdminStepState(newOnboarding);
  const draft = reduceGPAdminStep(
    state,
    {
      type: 'pick-country',
      values: { name: 'Before submit', email: 'employee@example.test' },
    },
    newOnboarding,
  );
  const invitation = reduceGPAdminStep(
    draft,
    { type: 'jump', step: 'invite' },
    newOnboarding,
  );
  const submitted = reduceGPAdminStep(
    invitation,
    {
      type: 'submitted',
      step: 'select_country',
      values: { name: 'On submit' },
    },
    afterCreate,
  );

  expect(submitted.navigation.currentStep.name).toBe('contract_details');
  const back = reduceGPAdminStep(
    submitted,
    { type: 'back', values: { salary: '123.45' } },
    afterCreate,
  );
  expect(back.navigation.currentStep.name).toBe('select_country');
  expect(getGPAdminDraft(back, 'PRI')).toEqual({
    name: 'On submit',
    email: 'employee@example.test',
    country_code: 'PRI',
  });
  const next = reduceGPAdminStep(
    back,
    { type: 'next', values: {} },
    afterCreate,
  );
  expect(getGPAdminDraft(next, 'PRI')).toEqual({ salary: '123.45' });
});

it('skips country selection on resume when the partner supplies the country, even if it arrives later', () => {
  const state = createGPAdminStepState(resumed);
  expect(state.navigation.currentStep.name).toBe('contract_details');
  expect(
    reduceGPAdminStep(state, { type: 'jump', step: 'select_country' }, resumed),
  ).toBe(state);
  expect(reduceGPAdminStep(state, { type: 'back', values: {} }, resumed)).toBe(
    state,
  );

  const noCountry = { ...resumed, countryCode: undefined };
  expect(reduceGPAdminStep(state, { type: 'sync' }, noCountry)).toBe(state);
  const picker = createGPAdminStepState(noCountry);
  expect(picker.navigation.currentStep.name).toBe('select_country');
  const supplied = reduceGPAdminStep(
    picker,
    { type: 'sync', inputCountryCode: 'PRI' },
    resumed,
  );
  expect(supplied.navigation.currentStep.name).toBe('contract_details');
});

it('allows returning to a picked country on resume until basic information is saved', () => {
  const noCountry = { ...resumed, countryCode: undefined };
  const picker = createGPAdminStepState(noCountry);
  const picked = reduceGPAdminStep(
    picker,
    { type: 'pick-country', values: { country_code: 'PRI' } },
    noCountry,
  );
  const invitation = reduceGPAdminStep(
    picked,
    { type: 'jump', step: 'invite' },
    resumed,
  );
  const back = reduceGPAdminStep(
    invitation,
    { type: 'jump', step: 'select_country' },
    resumed,
  );
  expect(back.navigation.currentStep.name).toBe('select_country');
  const submitted = reduceGPAdminStep(
    back,
    { type: 'submitted', step: 'select_country', values: {} },
    resumed,
  );
  expect(submitted.navigation.currentStep.name).toBe('contract_details');
  expect(
    reduceGPAdminStep(submitted, { type: 'back', values: {} }, resumed),
  ).toBe(submitted);
});

it('keeps a successful save as a draft even when the following step is unavailable', () => {
  const created = reduceGPAdminStep(
    createGPAdminStepState(newOnboarding),
    { type: 'next', values: {} },
    afterCreate,
  );
  const submitted = reduceGPAdminStep(
    created,
    {
      type: 'submitted',
      step: 'contract_details',
      values: { salary: '123.45' },
    },
    { ...afterCreate, countryCode: undefined },
  );

  expect(submitted.navigation.currentStep.name).toBe('contract_details');
  expect(getGPAdminDraft(submitted, 'PRI')).toEqual({ salary: '123.45' });
});

it('builds schema request parameters for the picker, forms and invitation', () => {
  expect(getGPAdminSchemaRequest('select_country', {})).toEqual({
    kind: 'countries',
  });
  expect(getGPAdminSchemaRequest('select_country', newOnboarding)).toEqual({
    kind: 'form',
    countryCode: 'PRI',
    form: 'global_payroll_basic_information',
    employmentId: undefined,
  });
  expect(getGPAdminSchemaRequest('contract_details', newOnboarding)).toBeNull();
  expect(
    getGPAdminSchemaRequest('administrative_details', {
      employmentId: 'emp-1',
    }),
  ).toBeNull();
  expect(
    (
      ['select_country', 'contract_details', 'administrative_details'] as const
    ).map((step) => getGPAdminSchemaRequest(step, afterCreate)),
  ).toEqual([
    {
      kind: 'form',
      countryCode: 'PRI',
      form: 'global_payroll_basic_information',
      employmentId: undefined,
    },
    {
      kind: 'form',
      countryCode: 'PRI',
      form: 'global_payroll_contract_details',
      employmentId: 'emp-1',
    },
    {
      kind: 'form',
      countryCode: 'PRI',
      form: 'global_payroll_administrative_details',
      employmentId: 'emp-1',
    },
  ]);
  expect(getGPAdminSchemaRequest('invite', afterCreate)).toBeNull();
});
