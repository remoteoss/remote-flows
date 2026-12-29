import {
  createStepState,
  getStepValues,
  goToNextStep,
  goToStep,
  setStepFieldValues,
  type StepState,
  type StepValues,
} from '../../steps/stepState';
import {
  buildGPAdminSteps,
  GP_ADMIN_FORM_BY_STEP,
  type GPAdminStepName,
  shouldSkipGPCountrySelection,
} from './steps';

type GPAdminStepContext = {
  countryCode?: string;
  employmentId?: string | null;
  initialEmploymentId?: string | null;
};

type GPAdminStepAction =
  | { type: 'next'; values?: StepValues }
  | { type: 'back'; values: StepValues }
  | { type: 'jump'; step: GPAdminStepName; values?: StepValues }
  | { type: 'submitted'; step: GPAdminStepName; values: StepValues }
  | { type: 'pick-country'; values: StepValues }
  | { type: 'sync'; inputCountryCode?: string };

type GPAdminStepState = {
  navigation: StepState<GPAdminStepName>;
  countrySelection: 'open' | 'picked' | 'hidden';
};

function shouldHideCountry({
  countryCode,
  employmentId,
  initialEmploymentId,
}: GPAdminStepContext) {
  return shouldSkipGPCountrySelection({
    countryCode,
    initialEmploymentId: employmentId
      ? (initialEmploymentId ?? undefined)
      : undefined,
  });
}

export function createGPAdminStepState(
  context: GPAdminStepContext,
): GPAdminStepState {
  const skipCountry = shouldHideCountry(context);
  return {
    navigation: createStepState(buildGPAdminSteps(skipCountry)),
    countrySelection: skipCountry ? 'hidden' : 'open',
  };
}

export function getGPAdminSchemaRequest(
  step: GPAdminStepName,
  { countryCode, employmentId }: GPAdminStepContext,
) {
  if (step === 'select_country' && !countryCode) {
    return { kind: 'countries' } as const;
  }
  const form = GP_ADMIN_FORM_BY_STEP[step];
  if (!form || !countryCode || (step !== 'select_country' && !employmentId)) {
    return null;
  }
  return {
    kind: 'form',
    countryCode,
    form,
    employmentId:
      step === 'select_country' ? undefined : employmentId || undefined,
  } as const;
}

export function getGPAdminDraft(
  { navigation }: GPAdminStepState,
  countryCode?: string,
) {
  const draft = getStepValues(navigation);
  return navigation.currentStep.name === 'select_country'
    ? { ...draft, country_code: countryCode ?? '' }
    : draft;
}

export function reduceGPAdminStep(
  state: GPAdminStepState,
  action: GPAdminStepAction,
  context: GPAdminStepContext,
): GPAdminStepState {
  const { navigation, countrySelection } = state;
  const currentStep = navigation.currentStep.name;
  if (action.type === 'pick-country') {
    if (countrySelection === 'hidden' || currentStep !== 'select_country') {
      return state;
    }
    return {
      navigation: setStepFieldValues(navigation, {
        ...getStepValues(navigation),
        ...action.values,
      }),
      countrySelection: 'picked',
    };
  }
  if (action.type === 'sync') {
    if (
      countrySelection !== 'open' ||
      !shouldHideCountry({ ...context, countryCode: action.inputCountryCode })
    ) {
      return state;
    }
    return {
      navigation:
        currentStep === 'select_country'
          ? goToStep(navigation, buildGPAdminSteps(true), 'contract_details')
          : navigation,
      countrySelection: 'hidden',
    };
  }

  const submittingCountry =
    action.type === 'submitted' && action.step === 'select_country';
  const hideCountry =
    countrySelection === 'hidden' ||
    (submittingCountry && shouldHideCountry(context));
  const steps = buildGPAdminSteps(hideCountry);
  const canGo = (step: GPAdminStepName) =>
    Object.prototype.hasOwnProperty.call(steps, step) &&
    steps[step].visible !== false &&
    (step === 'invite' || getGPAdminSchemaRequest(step, context) !== null);

  const from = action.type === 'submitted' ? action.step : currentStep;
  const fromState =
    from === currentStep ? navigation : goToStep(navigation, steps, from);
  let to: GPAdminStepName;
  if (action.type === 'jump') {
    to = action.step;
  } else if (action.type === 'back') {
    to =
      Object.values(steps)
        .reverse()
        .find(
          (step) => step.index < steps[currentStep].index && canGo(step.name),
        )?.name ?? currentStep;
  } else {
    to = goToNextStep(fromState, steps).currentStep.name;
  }

  const canMove = to !== from && canGo(to);
  if (!canMove && action.type !== 'submitted') {
    return state;
  }

  const next = canMove ? goToStep(navigation, steps, to) : navigation;
  return {
    navigation: action.values
      ? setStepFieldValues(
          next,
          { ...getStepValues(navigation, from), ...action.values },
          from,
        )
      : next,
    countrySelection: hideCountry ? 'hidden' : countrySelection,
  };
}
