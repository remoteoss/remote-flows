import { RequestError } from '../../errors';
import {
  classifyGPEmployeeTaxSchemaError,
  isGPEmployeeTaxSubmitPendingEnrollment,
  type GPEmployeeTaxStep,
} from './taxErrors';

const taxTaskNotFound = 'Tax task not found for this employment';
const jurisdictionNotFound = 'Jurisdiction not found for this employment';
const stateSubmissionUnavailable =
  'State tax submission is not available for this employment';

describe('isGPEmployeeTaxSubmitPendingEnrollment', () => {
  it.each<{ step: GPEmployeeTaxStep; status: number; message: string }>([
    { step: 'federal_taxes', status: 404, message: taxTaskNotFound },
    { step: 'state_taxes', status: 404, message: jurisdictionNotFound },
    { step: 'state_taxes', status: 422, message: stateSubmissionUnavailable },
  ])('recognizes $step $status: $message', ({ step, status, message }) => {
    const root = { message };
    const proxy = { error: root };

    for (const body of [root, proxy]) {
      expect(
        isGPEmployeeTaxSubmitPendingEnrollment(
          step,
          new RequestError(status, body),
        ),
      ).toBe(true);
      expect(
        isGPEmployeeTaxSubmitPendingEnrollment(step, {
          rawError: body,
          response: { status },
        }),
      ).toBe(true);
    }
  });

  it('checks the proxy message even when the root has a generic message', () => {
    expect(
      isGPEmployeeTaxSubmitPendingEnrollment('federal_taxes', {
        status: 404,
        rawError: {
          message: 'Not Found',
          error: { message: 'TAX TASK NOT FOUND' },
        },
      }),
    ).toBe(true);
  });

  it.each<{
    step: GPEmployeeTaxStep;
    status: number | undefined;
    message: string;
  }>([
    { step: 'federal_taxes', status: 404, message: 'Employment not found' },
    { step: 'federal_taxes', status: 422, message: taxTaskNotFound },
    { step: 'federal_taxes', status: 500, message: taxTaskNotFound },
    { step: 'federal_taxes', status: 404, message: jurisdictionNotFound },
    { step: 'federal_taxes', status: 422, message: stateSubmissionUnavailable },
    { step: 'state_taxes', status: 404, message: taxTaskNotFound },
    { step: 'state_taxes', status: 500, message: jurisdictionNotFound },
    { step: 'state_taxes', status: 500, message: stateSubmissionUnavailable },
    { step: 'federal_taxes', status: undefined, message: taxTaskNotFound },
  ])('rejects $step $status: $message', ({ step, status, message }) => {
    expect(
      isGPEmployeeTaxSubmitPendingEnrollment(step, {
        status,
        rawError: { error: { message } },
      }),
    ).toBe(false);
  });
});

describe('classifyGPEmployeeTaxSchemaError', () => {
  it.each([400, 404, 422])(
    'classifies HTTP %i as schema_unavailable',
    (status) => {
      const root = { message: 'No tax schema' };
      const proxy = { error: root };

      for (const body of [root, proxy]) {
        expect(
          classifyGPEmployeeTaxSchemaError(new RequestError(status, body)),
        ).toBe('schema_unavailable');
        expect(
          classifyGPEmployeeTaxSchemaError({ ...body, response: { status } }),
        ).toBe('schema_unavailable');
      }
    },
  );

  it.each([401, 403, 500, 503])(
    'classifies HTTP %i as load_error',
    (status) => {
      const body = { error: { message: 'No tax schema' } };

      expect(
        classifyGPEmployeeTaxSchemaError(new RequestError(status, body)),
      ).toBe('load_error');
      expect(classifyGPEmployeeTaxSchemaError({ ...body, status })).toBe(
        'load_error',
      );
    },
  );

  it('classifies network errors and missing HTTP statuses as load_error', () => {
    expect(classifyGPEmployeeTaxSchemaError(new Error('Network timeout'))).toBe(
      'load_error',
    );
    expect(
      classifyGPEmployeeTaxSchemaError(new RequestError(undefined, undefined)),
    ).toBe('load_error');
  });
});
