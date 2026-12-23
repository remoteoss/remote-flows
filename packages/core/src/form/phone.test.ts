import {
  buildPhoneCountries,
  getCountryDataByCountryCode,
  getCountryFromPhoneNumber,
  hasIncompatibleDialCode,
  phoneNumberFromInput,
  phoneNumberFromSelection,
  splitInternationalPhoneNumber,
} from './phone';

const countries = buildPhoneCountries([
  { label: 'United States', meta: { countryCode: '1' } },
  {
    label: 'Canada',
    pattern: '^(\\+1)(204|226)[0-9]{7}$',
    meta: { countryCode: '1' },
  },
  {
    label: 'Jamaica',
    pattern: '^(\\+1)(876)[0-9]{7}$',
    meta: { countryCode: '1' },
  },
  { label: 'Australia', meta: { countryCode: '61' } },
]);
const countryData = getCountryDataByCountryCode(countries);

describe('phone field helpers', () => {
  it.each([
    ['+12025551234', 'United States', '+', '1', '2025551234'],
    ['+12041234567', 'Canada', '+', '1', '2041234567'],
    ['+18761234567', 'Jamaica', '+', '1', '8761234567'],
    ['0061412345678', 'Australia', '00', '61', '412345678'],
  ])(
    'displays %s with the matching country and national number',
    (value, name, prefix, dialCode, phoneNumber) => {
      const country = getCountryFromPhoneNumber(countryData, value);
      expect(country?.name).toBe(name);
      expect(splitInternationalPhoneNumber(value, country)).toEqual({
        prefix,
        dialCode,
        phoneNumber,
      });
      expect(phoneNumberFromInput(phoneNumber, prefix, country)).toBe(value);
    },
  );

  it('does not index the bare dial code for a country with area codes', () => {
    expect(getCountryDataByCountryCode([countries[1]]).dialCodes).toEqual({
      '1204': countries[1],
      '1226': countries[1],
    });
  });

  it('checks the dial code only for international values', () => {
    const [unitedStates, , , australia] = countries;
    expect(hasIncompatibleDialCode('+12041234567', australia)).toBe(true);
    expect(hasIncompatibleDialCode('0012041234567', unitedStates)).toBe(false);
    expect(hasIncompatibleDialCode('2041234567', australia)).toBe(false);
  });

  it('strips whitespace only on edits and builds the value after choosing a country', () => {
    const australia = countries[3];
    expect(phoneNumberFromInput('+61 412\t345 678', '')).toBe('+61412345678');
    expect(phoneNumberFromSelection('', australia)).toBe('+61');
    expect(phoneNumberFromSelection('412 345 678', australia)).toBe(
      '+61412 345 678',
    );
    expect(phoneNumberFromInput('412 345 678', '+', australia)).toBe(
      '+61412345678',
    );
  });
});
