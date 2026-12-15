# Schema Changes

## Overview

This documentation tracks JSON schema version changes across the Remote Flows SDK. Use this guide to understand what changed between versions and which SDK version supports each schema.

**For new integrations:** Always use the latest version for each flow unless you have specific legacy requirements.

## Basic Information (EOR)

Schema versions for the Basic Information step in employee onboarding flows.

- **[v7](./eor/basic-information/v7/v7.md)** - **Latest, recommended for all new integrations**
  - Germany adds a required `nationality` and an optional `second_nationality`
- [v6](./eor/basic-information/v6/v6.md) - Earlier version
  - `seniority_date` can be at most 5 years before `provisional_start_date`, and its date picker's `minDate` follows that limit
- [v5](./eor/basic-information/v5/v5.md) - Earlier version
  - `tax_servicing_countries` accepts region, subregion and "Global" values; the default field lists regions, subregions and countries as plain options
- [v4](./eor/basic-information/v4/v4.md) - Earlier version
  - Adds a login email fieldset which determines how users can log in
- [v3](./eor/basic-information/v3/v3.md) (SDK 1.23.0+) - Earlier version
  - Removes unused manager/department fields
  - Adds Argentina acknowledgement field
  - Better seniority field coverage (KOR, BRA, JPN)
- [v1](./basic-information/v1.md) (SDK 1.0.0+) - Legacy version, maintained for backward compatibility

**Quick Start (v7):**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersion: {
      employment_basic_information: 7,
    },
  }}
/>
```

## Contract Details (EOR)

Schema versions for the Contract Details step in employee onboarding flows.

**Important:** Contract details schemas vary by country. Version 2 introduces notice_period handling, but the specific implementation differs per country.

**See country-specific documentation:** [View all countries →](./eor/contract-details/countries/README.md)

**Hiring models:** some countries serve a separate schema, with its own version numbers, per hiring model. A country's version can then be an object, such as `{ cze_consulting: 7, cze_tea: 1 }`. See [Czech Republic](./eor/contract-details/countries/CZE.md#hiring-models) and the [Onboarding docs](../../src/flows/Onboarding/README.md#hiring-models).

### Version Availability

- **v2** - Available for 18 countries (SDK 1.23.0+)
  - China, Switzerland, Czech Republic, Hong Kong, Iceland, Jamaica, Kenya, Lebanon, Mauritius, Malaysia, Nigeria, Norway, New Zealand, Saudi Arabia, Singapore, Serbia, Sweden
- **v1** - Default for all other countries (SDK 1.0.0+)

**Quick Start (v2 example for Switzerland):**

```tsx
<OnboardingFlow
  options={{
    jsonSchemaVersionByCountry: {
      CHE: { contract_details: 2 },
    },
  }}
/>
```

## Version Support Matrix

Track which schema versions are supported by each SDK version.

| SDK Version | Basic Information | Contract Details  |
| ----------- | ----------------- | ----------------- |
| 1.23.0+     | v3 (recommended)  | v2 (18 countries) |
| 1.0.0+      | v1 (legacy)       | v1 (default)      |

**Legend:**

- **Recommended** - Use this version for new integrations
- **Legacy** - Maintained for backward compatibility only
- **TBD** - Coming soon
