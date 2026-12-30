import type {
  EmployeeFederalTaxesResponse,
  EmployeeStateTaxesResponse,
  EmploymentDetailsOnlyResponse,
} from '../../client/types.gen';
import { getInitialValues } from '../../form/form';
import type { JSFFields } from '../../types';
import { GP_EMPLOYEE_STEP_METADATA } from './steps';
import type { GPEmployeeStepName } from './steps';

type Values = Record<string, unknown>;
export type GPEmployeeValuesByStep = Partial<
  Record<GPEmployeeStepName, Values>
>;

type SavedEmployment = NonNullable<
  EmploymentDetailsOnlyResponse['data']['employment']
>;
type BankAccounts = SavedEmployment['bank_account_details'] | null;
type EmploymentValues = Pick<
  SavedEmployment,
  'personal_details' | 'address_details'
> & { bank_account_details?: BankAccounts };
type EmploymentValuesResponse = {
  data?: { employment?: EmploymentValues | null } | null;
};

type SavedTaxResponse<T> = { data?: Partial<T> | null } | null;

const {
  personal_details,
  home_address,
  bank_account,
  federal_taxes,
  state_taxes,
} = GP_EMPLOYEE_STEP_METADATA;

const isRecord = (value: unknown): value is Values =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function flattenGPEmployeeBankAccount(account: Values): Values {
  const { local_details: local, international_details: international } =
    account;
  const {
    is_default: _isDefault,
    local_details: _localDetails,
    international_details: _internationalDetails,
    ...values
  } = {
    ...account,
    ...(isRecord(international) ? international : {}),
    ...(isRecord(local) ? local : {}),
  };
  return values;
}

export function selectGPEmployeePersonalDetails(
  response?: EmploymentValuesResponse | null,
): Values {
  return response?.data?.employment?.[personal_details.putKey] ?? {};
}

export function selectGPEmployeeHomeAddress(
  response?: EmploymentValuesResponse | null,
): Values {
  return response?.data?.employment?.[home_address.putKey] ?? {};
}

export function selectGPEmployeeBankAccount(
  response?: EmploymentValuesResponse | null,
): Values {
  const accounts = response?.data?.employment?.[bank_account.putKey];
  const account =
    accounts?.find((entry) => entry.is_default === true) ?? accounts?.[0];
  return account ? flattenGPEmployeeBankAccount(account) : {};
}

export function selectGPEmployeeFederalTaxes(
  response: SavedTaxResponse<EmployeeFederalTaxesResponse['data']> | undefined,
): Values {
  return response?.data?.[federal_taxes.putKey] ?? {};
}

export function selectGPEmployeeStateTaxes(
  response: SavedTaxResponse<EmployeeStateTaxesResponse['data']> | undefined,
): Values {
  return response?.data?.[state_taxes.putKey] ?? {};
}

export function toGPEmployeeTaxFormValues(
  savedApiValues: Values,
  fields: JSFFields,
): Values {
  const formValues = getInitialValues(fields, savedApiValues);
  return Object.fromEntries(
    Object.keys(savedApiValues)
      .filter((name) => Object.prototype.hasOwnProperty.call(formValues, name))
      .map((name) => {
        const savedValue = savedApiValues[name];
        return [
          name,
          savedValue === null || savedValue === ''
            ? savedValue
            : formValues[name],
        ];
      }),
  );
}

export function mergeGPEmployeeStepFormValues(
  step: GPEmployeeStepName,
  {
    initialValues,
    savedFormValues,
    sessionDraftValues,
  }: {
    initialValues?: GPEmployeeValuesByStep;
    savedFormValues?: GPEmployeeValuesByStep;
    sessionDraftValues?: GPEmployeeValuesByStep | null;
  },
): Values {
  return {
    ...initialValues?.[step],
    ...savedFormValues?.[step],
    ...sessionDraftValues?.[step],
  };
}
