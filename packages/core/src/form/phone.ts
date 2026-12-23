import type { FieldOption } from './fieldTree';

export type PhoneCountry = {
  name: string;
  dialCode: string;
  pattern: string;
  areaCodes?: string[];
};

function getAreaCodesFromPattern(pattern = '') {
  const groups = pattern.match(/\(([^)]+)\)/g);

  if (groups?.length === 2) {
    return groups[1].replace(/\(|\)/g, '').split('|');
  }

  return undefined;
}

export function buildPhoneCountries(
  options: readonly Pick<FieldOption, 'label' | 'pattern' | 'meta'>[],
): PhoneCountry[] {
  return options.map((option) => ({
    name: option.label,
    dialCode: option.meta?.countryCode ?? '',
    pattern: option.pattern ?? '',
    areaCodes: getAreaCodesFromPattern(option.pattern),
  }));
}

export function getCountryDataByCountryCode(
  countries: readonly PhoneCountry[],
) {
  const dialCodes: Record<string, PhoneCountry> = {};
  let dialCodeMaxLength = 0;

  for (const country of countries) {
    const codes = country.areaCodes
      ? country.areaCodes.map((areaCode) => country.dialCode + areaCode)
      : [country.dialCode];
    for (const code of codes) {
      dialCodes[code] = country;
      dialCodeMaxLength = Math.max(dialCodeMaxLength, code.length);
    }
  }

  return { dialCodes, dialCodeMaxLength };
}

export function splitInternationalPhoneNumber(
  value: string,
  country?: PhoneCountry,
) {
  const pattern = new RegExp(
    `^(\\+|00)(\\d{${country?.dialCode.length ?? 0}})(.*)$`,
  );
  const match = value.match(pattern);

  if (!match) {
    return { prefix: '', dialCode: '', phoneNumber: value };
  }

  const [, prefix, dialCode, phoneNumber] = match;
  return { prefix, dialCode, phoneNumber };
}

export function hasIncompatibleDialCode(value: string, country: PhoneCountry) {
  const { prefix, phoneNumber } = splitInternationalPhoneNumber(value);
  return Boolean(prefix) && !phoneNumber.startsWith(country.dialCode);
}

export function getCountryFromPhoneNumber(
  {
    dialCodes,
    dialCodeMaxLength,
  }: ReturnType<typeof getCountryDataByCountryCode>,
  value: string,
): PhoneCountry | undefined {
  const { prefix } = splitInternationalPhoneNumber(value);
  if (!prefix) {
    return undefined;
  }

  for (let i = dialCodeMaxLength + prefix.length; i > prefix.length; i--) {
    const dialCode = value.slice(prefix.length, i);
    if (dialCodes[dialCode]) {
      return dialCodes[dialCode];
    }
  }

  return undefined;
}

export function phoneNumberFromInput(
  value: string,
  prefix: string,
  country?: PhoneCountry,
) {
  return `${prefix}${country?.dialCode ?? ''}${value.replace(/\s/g, '')}`;
}

export function phoneNumberFromSelection(
  phoneNumber: string,
  country: PhoneCountry,
) {
  return `+${country.dialCode}${phoneNumber}`;
}
