import type { FieldMeta } from '../fieldTree';
import { EMPLOYEE_ONBOARDING_SCENARIOS } from './employeeOnboardingScenarios';
import {
  flatFieldsetExpectedPayload,
  flatFieldsetInitialValues,
  flatFieldsetSchema,
} from './flatFieldsetScenario';

export type FormScenario = {
  name: string;
  schema: Record<string, unknown>;
  initialValues?: Record<string, unknown>;
  /** What the person types or picks, in order. */
  changes: { field: string; value: unknown }[];
  expected: {
    initialFormValues?: Record<string, unknown>;
    fieldPresentation?: Record<
      string,
      Partial<Pick<FieldMeta, 'type' | 'description'>>
    >;
    /** Names of the fields shown after the changes, in order. */
    visibleFields: string[];
    /** Names of the fields with a validation error after the changes. */
    errorFields: string[];
    /**
     * Controls that stay hidden, mapped to their expected forced lockedDefault.
     * An undefined value asserts that the control exists without a forced default.
     */
    hiddenFields?: Record<string, unknown>;
    /** The values after parsing (what `form.parse` returns, what React and Angular read), not what is sent to the API. */
    parsed: Record<string, unknown>;
  };
};

const money = (title: string) => ({
  title,
  type: ['integer', 'null'],
  'x-jsf-presentation': { inputType: 'money', currency: 'EUR' },
});

const yesNo = (title: string) => ({
  title,
  type: 'string',
  oneOf: [
    { const: 'yes', title: 'Yes' },
    { const: 'no', title: 'No' },
  ],
  'x-jsf-presentation': { inputType: 'radio', direction: 'row' },
});

const signingBonusSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  properties: {
    annual_gross_salary: money('Annual gross salary'),
    has_signing_bonus: yesNo('Offer a signing bonus?'),
    signing_bonus_amount: money('Signing bonus amount'),
  },
  required: ['annual_gross_salary', 'has_signing_bonus'],
  allOf: [
    {
      if: {
        properties: { has_signing_bonus: { const: 'yes' } },
        required: ['has_signing_bonus'],
      },
      then: { required: ['signing_bonus_amount'] },
      else: { properties: { signing_bonus_amount: false } },
    },
  ],
  'x-jsf-order': [
    'annual_gross_salary',
    'has_signing_bonus',
    'signing_bonus_amount',
  ],
};

const hiddenEmploymentTypeSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  properties: {
    work_schedule: {
      title: 'Employment type',
      type: 'string',
      const: 'full_time',
      default: 'full_time',
      oneOf: [
        { const: 'full_time', title: 'Full time' },
        { const: 'part_time', title: 'Part time' },
      ],
      'x-jsf-presentation': { inputType: 'hidden' },
    },
    add_note: yesNo('Add a work note?'),
    work_note: {
      title: 'Work note',
      type: 'string',
      'x-jsf-presentation': { inputType: 'hidden' },
      'x-jsf-logic-computedAttrs': {
        'x-jsf-presentation': {
          inputType: 'work_note_input_type',
          // The legacy engine only updates type when it is computed explicitly.
          type: 'work_note_input_type',
        },
      },
    },
  },
  required: ['work_schedule', 'add_note'],
  'x-jsf-order': ['work_schedule', 'add_note', 'work_note'],
  'x-jsf-logic': {
    computedValues: {
      work_note_input_type: {
        rule: {
          if: [{ '===': [{ var: 'add_note' }, 'yes'] }, 'text', 'hidden'],
        },
      },
    },
  },
};

export type FormScenarioEngine = {
  engine: string;
  meta: Record<string, unknown> | undefined;
};

export const FORM_SCENARIO_ENGINES: FormScenarioEngine[] = [
  { engine: 'jsf v0', meta: { jsfOldVersion: true } },
  { engine: 'jsf v1', meta: { jsfVersion: '1' } },
  { engine: 'no meta', meta: undefined },
];

export const FORM_SCENARIOS: FormScenario[] = [
  {
    name: 'flat fieldsets reveal conditional fields and keep forced values at flat paths',
    schema: flatFieldsetSchema,
    initialValues: flatFieldsetInitialValues,
    changes: [
      { field: 'details', value: 'ABC' },
      { field: 'fieldset-flat:details', value: 'XYZ' },
      { field: 'show_note', value: 'yes' },
      { field: 'note', value: 'Approved' },
      { field: 'other', value: 'Other' },
      { field: 'extra_note', value: 'Extra' },
    ],
    expected: {
      visibleFields: [
        'show_note',
        'details',
        'fieldset-flat:details',
        'note',
        'currency',
        'other',
        'extra_note',
      ],
      errorFields: [],
      hiddenFields: { locale: 'en' },
      parsed: {
        ...flatFieldsetExpectedPayload,
        other: 'Other',
        extra_note: 'Extra',
      },
    },
  },
  {
    name: 'hidden fields keep forced values and can become visible inputs',
    schema: hiddenEmploymentTypeSchema,
    initialValues: { work_schedule: 'part_time' },
    changes: [
      { field: 'add_note', value: 'yes' },
      { field: 'work_note', value: 'Morning shift' },
    ],
    expected: {
      visibleFields: ['add_note', 'work_note'],
      errorFields: [],
      hiddenFields: { work_schedule: 'full_time' },
      parsed: {
        work_schedule: 'full_time',
        add_note: 'yes',
        work_note: 'Morning shift',
      },
    },
  },
  {
    name: 'hidden fields get their forced value without an initial value',
    schema: hiddenEmploymentTypeSchema,
    initialValues: {},
    changes: [{ field: 'add_note', value: 'no' }],
    expected: {
      visibleFields: ['add_note'],
      errorFields: [],
      hiddenFields: { work_schedule: 'full_time', work_note: undefined },
      parsed: { work_schedule: 'full_time', add_note: 'no' },
    },
  },
  {
    name: 'required fields are reported before any change',
    schema: signingBonusSchema,
    changes: [],
    expected: {
      visibleFields: ['annual_gross_salary', 'has_signing_bonus'],
      errorFields: ['annual_gross_salary', 'has_signing_bonus'],
      parsed: {},
    },
  },
  {
    name: 'radio reveals a conditional money field',
    schema: signingBonusSchema,
    changes: [
      { field: 'has_signing_bonus', value: 'yes' },
      { field: 'signing_bonus_amount', value: '1000.50' },
    ],
    expected: {
      visibleFields: [
        'annual_gross_salary',
        'has_signing_bonus',
        'signing_bonus_amount',
      ],
      errorFields: ['annual_gross_salary'],
      parsed: { has_signing_bonus: 'yes', signing_bonus_amount: 100050 },
    },
  },
  {
    name: 'value of a field hidden again is left out',
    schema: signingBonusSchema,
    changes: [
      { field: 'has_signing_bonus', value: 'yes' },
      { field: 'signing_bonus_amount', value: '1000' },
      { field: 'has_signing_bonus', value: 'no' },
    ],
    expected: {
      visibleFields: ['annual_gross_salary', 'has_signing_bonus'],
      errorFields: ['annual_gross_salary'],
      parsed: { has_signing_bonus: 'no' },
    },
  },
  ...EMPLOYEE_ONBOARDING_SCENARIOS,
];
