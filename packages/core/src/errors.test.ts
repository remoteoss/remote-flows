import {
  extractFieldErrors,
  normalizeFieldErrors,
  RequestError,
  toFieldPath,
  toSubmitError,
  unwrapOrThrow,
} from './errors';

describe('RequestError', () => {
  it('keeps the status, the body and the keyed field errors in .errors', () => {
    const body = {
      message: 'Unprocessable Entity',
      errors: { basic_information: { name: ['is required'] } },
    };
    const error = new RequestError(422, body);

    expect(error.message).toBe('Unprocessable Entity');
    expect(error.status).toBe(422);
    expect(error.body).toBe(body);
    expect(error.errors).toBe(body.errors);
  });

  it('reads the message of a generic error and falls back to the status', () => {
    expect(
      new RequestError(404, {
        errors: { code: 'not_found', message: 'Company not found' },
      }).message,
    ).toBe('Company not found');
    expect(new RequestError(500, { errors: '[object Object]' }).message).toBe(
      'Request failed with status 500',
    );
  });

  it('never takes its message from a body that is not JSON', () => {
    expect(
      new RequestError(
        502,
        '<html><body><h1>502 Bad Gateway</h1></body></html>',
      ).message,
    ).toBe('Request failed with status 502');
    expect(new RequestError(503, 'Service Unavailable').message).toBe(
      'Request failed with status 503',
    );
  });
});

describe('unwrapOrThrow', () => {
  it('returns a successful result and throws a RequestError for a failed one', async () => {
    const success = { data: { id: 'emp-1' }, response: { status: 200 } };
    await expect(unwrapOrThrow(Promise.resolve(success))).resolves.toBe(
      success,
    );

    const failure = unwrapOrThrow(
      Promise.resolve({
        error: { errors: { name: ['is required'] } },
        response: { status: 422 },
      }),
    );
    await expect(failure).rejects.toBeInstanceOf(RequestError);
    await expect(failure).rejects.toMatchObject({
      status: 422,
      errors: { name: ['is required'] },
    });
  });
});

describe('toFieldPath', () => {
  it.each([
    ['address/city', 'address.city'],
    ['dependents[0]/name', 'dependents.0.name'],
    ['address["city"]', 'address.city'],
    ['dependents.0.name', 'dependents.0.name'],
  ])('turns %s into %s', (field, path) => {
    expect(toFieldPath(field)).toBe(path);
  });
});

describe('extractFieldErrors', () => {
  it('keeps nested and indexed paths', () => {
    expect(
      extractFieldErrors(
        new RequestError(422, {
          errors: {
            name: ['is required'],
            address: { city: ['is too long'] },
            dependents: [{ name: ['is too short'] }],
            'contract/start_date': ['is invalid'],
          },
        }),
      ),
    ).toEqual([
      { field: 'name', messages: ['is required'] },
      { field: 'address.city', messages: ['is too long'] },
      { field: 'dependents.0.name', messages: ['is too short'] },
      { field: 'contract.start_date', messages: ['is invalid'] },
    ]);
  });

  it('ignores [object Object], JSON strings and structured entries', () => {
    expect(
      extractFieldErrors({
        errors: {
          name: ['[object Object]', '{"code":"invalid"}', 'is required'],
          email: [{ error: 'needs a review', source: 'ai', skippable: true }],
          phone: ['["is invalid"]'],
        },
      }),
    ).toEqual([{ field: 'name', messages: ['is required'] }]);
  });

  it('reads errors wrapped in an error envelope and skips a generic error', () => {
    expect(
      extractFieldErrors({ error: { errors: { name: ['is required'] } } }),
    ).toEqual([{ field: 'name', messages: ['is required'] }]);
    expect(
      extractFieldErrors({
        errors: { code: 'invalid_request', message: 'Invite rejected' },
      }),
    ).toEqual([]);
  });
});

describe('normalizeFieldErrors', () => {
  it('uses the canonical path as the field and its label', () => {
    expect(
      normalizeFieldErrors([
        { field: 'address/city', messages: ['is too long'] },
        { field: 'dependents[0].name', messages: ['is required'] },
      ]),
    ).toEqual([
      {
        field: 'address.city',
        messages: ['is too long'],
        userFriendlyLabel: 'address.city',
      },
      {
        field: 'dependents.0.name',
        messages: ['is required'],
        userFriendlyLabel: 'dependents.0.name',
      },
    ]);
  });
});

describe('toSubmitError', () => {
  it('puts the API message first, then each field with its messages', () => {
    expect(
      toSubmitError(
        new RequestError(422, {
          message: 'The schedule is invalid',
          errors: {
            amount: ['is required', 'must be positive'],
            currency: ['is not supported'],
          },
        }),
      ),
    ).toEqual({
      message:
        'The schedule is invalid; amount: is required, must be positive; currency: is not supported',
      fieldErrors: [
        {
          field: 'amount',
          messages: ['is required', 'must be positive'],
          userFriendlyLabel: 'amount',
        },
        {
          field: 'currency',
          messages: ['is not supported'],
          userFriendlyLabel: 'currency',
        },
      ],
    });
  });

  it('lists the field errors without a status prefix when the API gives no message', () => {
    expect(
      toSubmitError(
        new RequestError(422, { errors: { amount: ['is required'] } }),
      ).message,
    ).toBe('amount: is required');
  });

  it('keeps the message of a plain error', () => {
    expect(toSubmitError(new Error('No legal entity found.')).message).toBe(
      'No legal entity found.',
    );
  });

  it('uses the fallback, or a generic sentence, when nothing is readable', () => {
    const unreadable = new RequestError(500, { message: '{"code":500}' });

    expect(
      toSubmitError(unreadable, 'Failed to create invoice schedule'),
    ).toEqual({
      message: 'Failed to create invoice schedule',
      fieldErrors: [],
    });
    expect(toSubmitError(unreadable).message).toBe(
      'Something went wrong. Please try again.',
    );
    expect(toSubmitError({ message: '[object Object]' }).message).toBe(
      'Something went wrong. Please try again.',
    );
  });

  it('uses the generic sentence for an HTML or plain-text body', () => {
    expect(
      toSubmitError(
        new RequestError(
          502,
          '<html><body><h1>502 Bad Gateway</h1></body></html>',
        ),
      ),
    ).toEqual({
      message: 'Something went wrong. Please try again.',
      fieldErrors: [],
    });
    expect(
      toSubmitError(new RequestError(503, 'Service Unavailable')).message,
    ).toBe('Something went wrong. Please try again.');
  });
});
