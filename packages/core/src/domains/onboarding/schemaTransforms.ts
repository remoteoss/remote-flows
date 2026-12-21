export const JOB_TITLE_ELIGIBILITY_SLUG_FIELD =
  'additional_job_title_eligibility_check_slug';

export const JOB_TITLE_ELIGIBILITY_RESULT_FIELD =
  'additional_job_title_eligibility_check_result';

const EMPLOYER_ACKNOWLEDGES_RISK_FIELD = 'employer_acknowledges_risk';

export type ContractDetailsJsonSchema = {
  properties?: Record<string, unknown>;
  allOf?: unknown[];
  'x-jsf-order'?: string[];
};

export const withJobTitleEligibilityRiskAcknowledgement = <
  T extends ContractDetailsJsonSchema,
>(
  schema: T,
): T => {
  const properties = schema.properties ?? {};
  if (
    !properties[JOB_TITLE_ELIGIBILITY_SLUG_FIELD] ||
    !properties[EMPLOYER_ACKNOWLEDGES_RISK_FIELD] ||
    properties[JOB_TITLE_ELIGIBILITY_RESULT_FIELD]
  ) {
    return schema;
  }

  return {
    ...schema,
    properties: {
      ...properties,
      [JOB_TITLE_ELIGIBILITY_RESULT_FIELD]: {
        type: ['string', 'null'],
        'x-jsf-presentation': { inputType: 'hidden' },
      },
    },
    allOf: [
      ...(schema.allOf ?? []),
      {
        if: {
          properties: {
            [JOB_TITLE_ELIGIBILITY_RESULT_FIELD]: { const: 'yes_with_ack' },
          },
          required: [JOB_TITLE_ELIGIBILITY_RESULT_FIELD],
        },
        then: { required: [EMPLOYER_ACKNOWLEDGES_RISK_FIELD] },
        else: { properties: { [EMPLOYER_ACKNOWLEDGES_RISK_FIELD]: false } },
      },
    ],
    ...(schema['x-jsf-order']
      ? {
          'x-jsf-order': [
            ...schema['x-jsf-order'],
            JOB_TITLE_ELIGIBILITY_RESULT_FIELD,
          ],
        }
      : {}),
  };
};

export const PROHIBITED_TAX_SERVICING_COUNTRIES = [
  'Afghanistan',
  'Belarus',
  'Cuba',
  'Iran',
  'Iraq',
  'Myanmar (Burma)',
  'North Korea',
  'Russia',
  'Syria',
  'Venezuela',
];

export type TaxServicingCountriesJsonSchema = {
  properties?: Record<string, unknown>;
};

type TaxServicingCountriesField = {
  items?: { enum?: string[] };
  'x-jsf-presentation'?: {
    options?: Array<{ value: string }>;
    $meta?: {
      regions?: Record<string, string[]>;
      subregions?: Record<string, string[]>;
    };
  };
};

const isAllowedTaxServicingCountry = (country: string) =>
  !PROHIBITED_TAX_SERVICING_COUNTRIES.includes(country);

const HIDDEN_TAX_SERVICING_AREAS = ['Antarctica'];

const filterAreas = (areas?: Record<string, string[]>) =>
  areas &&
  Object.fromEntries(
    Object.entries(areas)
      .filter(([area]) => !HIDDEN_TAX_SERVICING_AREAS.includes(area))
      .map(([area, countries]) => [
        area,
        countries.filter(isAllowedTaxServicingCountry),
      ]),
  );

export const withoutProhibitedTaxServicingCountries = <
  T extends TaxServicingCountriesJsonSchema,
>(
  schema: T,
): T => {
  const field = schema.properties?.tax_servicing_countries as
    | TaxServicingCountriesField
    | undefined;
  if (!field) {
    return schema;
  }

  const presentation = field['x-jsf-presentation'];
  const meta = presentation?.$meta;

  return {
    ...schema,
    properties: {
      ...schema.properties,
      tax_servicing_countries: {
        ...field,
        ...(field.items?.enum && {
          items: {
            ...field.items,
            enum: field.items.enum.filter(isAllowedTaxServicingCountry),
          },
        }),
        ...(presentation && {
          'x-jsf-presentation': {
            ...presentation,
            ...(presentation.options && {
              options: presentation.options.filter((option) =>
                isAllowedTaxServicingCountry(option.value),
              ),
            }),
            ...(meta && {
              $meta: {
                ...meta,
                ...(meta.regions && { regions: filterAreas(meta.regions) }),
                ...(meta.subregions && {
                  subregions: filterAreas(meta.subregions),
                }),
              },
            }),
          },
        }),
      },
    },
  };
};
