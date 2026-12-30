import type { Employment } from '../../client/types.gen';

export type GPEmployeeLocation = {
  countryCode?: string;
  jurisdiction?: string;
};

type EmploymentLocation = Partial<
  Pick<Employment, 'work_address_details' | 'address_details'>
> & {
  country?: Pick<NonNullable<Employment['country']>, 'code'> | null;
};

function getAddressState(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

export function resolveGPEmployeeLocation(
  { countryCode, jurisdiction }: GPEmployeeLocation,
  employment?: EmploymentLocation,
): GPEmployeeLocation {
  return {
    countryCode: countryCode ?? employment?.country?.code,
    jurisdiction:
      jurisdiction ??
      getAddressState(employment?.work_address_details?.state) ??
      getAddressState(employment?.address_details?.state),
  };
}
