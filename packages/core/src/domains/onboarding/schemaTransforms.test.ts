import {
  JOB_TITLE_ELIGIBILITY_RESULT_FIELD,
  JOB_TITLE_ELIGIBILITY_SLUG_FIELD,
  PROHIBITED_TAX_SERVICING_COUNTRIES,
  withJobTitleEligibilityRiskAcknowledgement,
  withoutProhibitedTaxServicingCountries,
} from './schemaTransforms';

describe('withoutProhibitedTaxServicingCountries', () => {
  const buildSchema = () => ({
    type: 'object',
    properties: {
      full_name: { type: 'string' },
      tax_servicing_countries: {
        type: 'array',
        items: {
          enum: ['Portugal', ...PROHIBITED_TAX_SERVICING_COUNTRIES, 'Spain'],
        },
        'x-jsf-presentation': {
          options: [
            { value: 'Portugal', label: 'Portugal' },
            { value: 'Cuba', label: 'Cuba' },
            { value: 'Russia', label: 'Russia' },
            { value: 'Spain', label: 'Spain' },
          ],
          $meta: {
            regions: {
              Europe: ['Portugal', 'Belarus', 'Russia', 'Spain'],
              Antarctica: ['Antarctica'],
            },
            subregions: {
              'Eastern Europe': ['Belarus', 'Russia'],
              'Southern Europe': ['Portugal', 'Spain'],
              Antarctica: ['Antarctica'],
            },
          },
        },
      },
    },
  });

  it('removes prohibited countries from enum, options, regions, and subregions and drops Antarctica', () => {
    expect(withoutProhibitedTaxServicingCountries(buildSchema())).toEqual({
      type: 'object',
      properties: {
        full_name: { type: 'string' },
        tax_servicing_countries: {
          type: 'array',
          items: { enum: ['Portugal', 'Spain'] },
          'x-jsf-presentation': {
            options: [
              { value: 'Portugal', label: 'Portugal' },
              { value: 'Spain', label: 'Spain' },
            ],
            $meta: {
              regions: {
                Europe: ['Portugal', 'Spain'],
              },
              subregions: {
                'Eastern Europe': [],
                'Southern Europe': ['Portugal', 'Spain'],
              },
            },
          },
        },
      },
    });
  });

  it('returns the same schema reference when tax_servicing_countries is absent', () => {
    const schema = {
      type: 'object',
      properties: { full_name: { type: 'string' } },
    };

    expect(withoutProhibitedTaxServicingCountries(schema)).toBe(schema);
  });
});

describe('withJobTitleEligibilityRiskAcknowledgement', () => {
  it('adds the hidden result field, conditional allOf rule, and x-jsf-order entry', () => {
    const schema = {
      type: 'object',
      properties: {
        [JOB_TITLE_ELIGIBILITY_SLUG_FIELD]: { type: ['string', 'null'] },
        employer_acknowledges_risk: { type: 'boolean' },
      },
      allOf: [{ if: { properties: { a: { const: 1 } } } }],
      'x-jsf-order': [
        JOB_TITLE_ELIGIBILITY_SLUG_FIELD,
        'employer_acknowledges_risk',
      ],
    };

    expect(withJobTitleEligibilityRiskAcknowledgement(schema)).toEqual({
      type: 'object',
      properties: {
        [JOB_TITLE_ELIGIBILITY_SLUG_FIELD]: { type: ['string', 'null'] },
        employer_acknowledges_risk: { type: 'boolean' },
        [JOB_TITLE_ELIGIBILITY_RESULT_FIELD]: {
          type: ['string', 'null'],
          'x-jsf-presentation': { inputType: 'hidden' },
        },
      },
      allOf: [
        { if: { properties: { a: { const: 1 } } } },
        {
          if: {
            properties: {
              [JOB_TITLE_ELIGIBILITY_RESULT_FIELD]: { const: 'yes_with_ack' },
            },
            required: [JOB_TITLE_ELIGIBILITY_RESULT_FIELD],
          },
          then: { required: ['employer_acknowledges_risk'] },
          else: { properties: { employer_acknowledges_risk: false } },
        },
      ],
      'x-jsf-order': [
        JOB_TITLE_ELIGIBILITY_SLUG_FIELD,
        'employer_acknowledges_risk',
        JOB_TITLE_ELIGIBILITY_RESULT_FIELD,
      ],
    });
  });

  it('returns the same schema reference when required fields are missing or result field already exists', () => {
    const missingRisk = {
      properties: { [JOB_TITLE_ELIGIBILITY_SLUG_FIELD]: { type: 'string' } },
    };
    const alreadyTransformed = {
      properties: {
        [JOB_TITLE_ELIGIBILITY_SLUG_FIELD]: { type: 'string' },
        employer_acknowledges_risk: { type: 'boolean' },
        [JOB_TITLE_ELIGIBILITY_RESULT_FIELD]: { type: 'string' },
      },
    };

    expect(withJobTitleEligibilityRiskAcknowledgement(missingRisk)).toBe(
      missingRisk,
    );
    expect(withJobTitleEligibilityRiskAcknowledgement(alreadyTransformed)).toBe(
      alreadyTransformed,
    );
  });
});
