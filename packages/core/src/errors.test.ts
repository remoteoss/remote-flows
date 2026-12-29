import {
  extractFieldErrors,
  normalizeFieldErrors,
  readableErrorMessage,
  readableStepErrorMessage,
  RequestError,
  stepErrorMessage,
  toFieldPath,
  toStepError,
  toSubmitError,
  unwrapOrThrow,
  unwrapQueryOrThrow,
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
    expect(error.response).toBeUndefined();
  });

  it('preserves the optional Response instance when provided', () => {
    const body = { message: 'Unprocessable Entity' };
    const response = new Response(JSON.stringify(body), { status: 422 });
    const error = new RequestError(422, body, undefined, response);

    expect(error.message).toBe('Unprocessable Entity');
    expect(error.status).toBe(422);
    expect(error.body).toBe(body);
    expect(error.response).toBe(response);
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

  it('keeps the outer message ahead of a nested message', () => {
    expect(
      new RequestError(422, {
        message: 'Outer summary',
        error: { message: { message: 'Already exists' } },
      }).message,
    ).toBe('Outer summary');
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

describe('unwrapQueryOrThrow', () => {
  it.each([
    { data: { id: 'emp-1' }, response: { status: 503 } },
    { error: '', response: { status: 404 } },
    { data: null, response: { status: 200 } },
    { data: '', response: { status: 200 } },
    { data: {}, response: { status: 200 } },
    { data: { id: 'emp-1' }, response: { status: 204 } },
  ])(
    'rejects a failure or missing result regardless of the error body',
    async (result) => {
      const request = unwrapQueryOrThrow(Promise.resolve(result));
      await expect(request).rejects.toBeInstanceOf(RequestError);
      await expect(request).rejects.toHaveProperty(
        'status',
        result.response.status,
      );
    },
  );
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
      response: { status: 422 },
    });
  });

  it('attaches the Fetch Response to RequestError when present', async () => {
    const body = { errors: { name: ['is required'] } };
    const response = new Response(JSON.stringify(body), { status: 422 });

    const error = await unwrapOrThrow(
      Promise.resolve({ error: body, response }),
    ).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(RequestError);
    expect((error as RequestError).status).toBe(422);
    expect((error as RequestError).body).toBe(body);
    expect((error as RequestError).response).toBe(response);
  });

  it('preserves custom or cross-realm responses without an instanceof Response check', async () => {
    const body = { errors: { name: ['is required'] } };
    const customResponse = {
      status: 422,
      headers: {
        get: (name: string) => (name === 'x-request-id' ? 'req-1' : null),
      },
    };

    const error = await unwrapOrThrow(
      Promise.resolve({ error: body, response: customResponse }),
    ).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(RequestError);
    expect((error as RequestError).status).toBe(422);
    expect((error as RequestError).response).toBe(customResponse);
  });
});

describe('stepErrorMessage', () => {
  it.each([
    [{ message: 'Outer', error: { message: 'Inner' } }, 'Inner'],
    [{ error: 'Not allowed' }, 'Something went wrong. Please try again later.'],
  ])(
    'reads %j with React first and falls back to the generic sentence',
    (body, message) => {
      expect(stepErrorMessage(body)).toBe(message);
    },
  );
});

describe('readableStepErrorMessage', () => {
  it.each([
    [{ error: 'Not allowed' }, 'Not allowed'],
    [
      { errors: { code: 'not_found', message: 'Company not found' } },
      'Company not found',
    ],
    [{ message: 'Outer', error: { message: 'Inner' } }, 'Inner'],
    [
      {
        message: 'Outer summary',
        error: { message: { message: 'Already exists' } },
      },
      'Already exists',
    ],
    [
      {
        message: 'Outer summary',
        error: {
          message: {
            code: 'parameter_value_invalid',
            message: 'Bad role',
            param: 'role_description',
          },
        },
      },
      undefined,
    ],
    [{ error: { message: { code: 'boom' } } }, undefined],
  ])(
    'reads %j with React first and the wider API reading second',
    (body, message) => {
      expect(readableStepErrorMessage(body)).toBe(message);
    },
  );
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

describe('nested API messages', () => {
  const withParam = {
    error: {
      message: {
        code: 'parameter_value_invalid',
        message: 'Your company name is mentioned in the role description',
        param: 'role_description',
      },
    },
  };
  const roleDescriptionError = {
    field: 'role_description',
    messages: ['Your company name is mentioned in the role description'],
  };
  const withoutParam = {
    error: { message: { code: 'conflict', message: 'Already exists' } },
  };

  it('turns a param into a field error, with or without the error envelope', () => {
    expect(extractFieldErrors(withParam)).toEqual([roleDescriptionError]);
    expect(extractFieldErrors(withParam.error)).toEqual([roleDescriptionError]);
  });

  it('keeps the field error of a param in a RequestError and its .errors', () => {
    const error = new RequestError(422, withParam);

    expect(error.errors).toEqual({
      role_description: [
        'Your company name is mentioned in the role description',
      ],
    });
    expect(extractFieldErrors(error)).toEqual([roleDescriptionError]);
  });

  it('leaves the message of a param to its field', () => {
    const error = new RequestError(422, withParam);

    expect(error.message).toBe('Request failed with status 422');
    expect(readableErrorMessage(withParam)).toBeUndefined();
    expect(toSubmitError(error)).toEqual({
      message:
        'role_description: Your company name is mentioned in the role description',
      fieldErrors: [
        { ...roleDescriptionError, userFriendlyLabel: 'role_description' },
      ],
    });
  });

  it('uses the message without a param as the readable message, with no field error', () => {
    const error = new RequestError(409, withoutParam);

    expect(error.message).toBe('Already exists');
    expect(new RequestError(409, withoutParam.error).message).toBe(
      'Already exists',
    );
    expect(error.errors).toEqual({});
    expect(readableErrorMessage(withoutParam)).toBe('Already exists');
    expect(toSubmitError(error)).toEqual({
      message: 'Already exists',
      fieldErrors: [],
    });
  });

  it('falls back to the generic sentence when the nested message has no text', () => {
    const error = new RequestError(500, {
      error: { message: { code: 'boom' } },
    });

    expect(error.message).toBe('Request failed with status 500');
    expect(toSubmitError(error)).toEqual({
      message: 'Something went wrong. Please try again later.',
      fieldErrors: [],
    });
  });

  it('reads the field errors from an errors map, even an empty one, rather than from a param', () => {
    const withErrors = {
      error: { ...withParam.error, errors: { name: ['is required'] } },
    };

    expect(extractFieldErrors(withErrors)).toEqual([
      { field: 'name', messages: ['is required'] },
    ]);
    expect(
      extractFieldErrors({ error: { ...withParam.error, errors: {} } }),
    ).toEqual([]);
  });

  it('uses a nested message without a param next to an errors map as the message, like React', () => {
    const error = new RequestError(422, {
      error: { ...withoutParam.error, errors: { name: ['is required'] } },
    });

    expect(error.message).toBe('Already exists');
    expect(toSubmitError(error)).toEqual({
      message: 'Already exists; name: is required',
      fieldErrors: [
        { field: 'name', messages: ['is required'], userFriendlyLabel: 'name' },
      ],
    });
    expect(
      new RequestError(422, {
        error: { ...withoutParam.error, errors: {} },
      }).message,
    ).toBe('Already exists');
  });

  it('reads only inside the error envelope when there is one, like React', () => {
    const outsideMap = { ...withParam, errors: { name: ['is required'] } };

    expect(extractFieldErrors(outsideMap)).toEqual([roleDescriptionError]);
    expect(new RequestError(422, outsideMap).errors).toEqual({
      role_description: [
        'Your company name is mentioned in the role description',
      ],
    });
    expect(
      extractFieldErrors({
        errors: { name: ['is required'] },
        error: { errors: { email: ['is invalid'] } },
      }),
    ).toEqual([{ field: 'email', messages: ['is invalid'] }]);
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
      'Something went wrong. Please try again later.',
    );
    expect(toSubmitError({ message: '[object Object]' }).message).toBe(
      'Something went wrong. Please try again later.',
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
      message: 'Something went wrong. Please try again later.',
      fieldErrors: [],
    });
    expect(
      toSubmitError(new RequestError(503, 'Service Unavailable')).message,
    ).toBe('Something went wrong. Please try again later.');
  });

  it('prefers the nested error envelope over an outer summary message', () => {
    expect(
      toSubmitError(
        new RequestError(422, {
          message: 'Outer summary',
          error: { message: { message: 'Already exists' } },
        }),
      ),
    ).toEqual({
      message: 'Already exists',
      fieldErrors: [],
    });
    expect(
      toSubmitError(
        new RequestError(422, {
          message: 'Outer summary',
          error: {
            message: {
              code: 'parameter_value_invalid',
              message: 'Start date must be in the future',
              param: 'start_date',
            },
          },
        }),
      ),
    ).toEqual({
      message: 'start_date: Start date must be in the future',
      fieldErrors: [
        {
          field: 'start_date',
          messages: ['Start date must be in the future'],
          userFriendlyLabel: 'start_date',
        },
      ],
    });
  });
});

describe('toStepError', () => {
  it('returns the API message, rawError and normalized fieldErrors for a plain errors map', () => {
    const withoutMessage = { errors: { currency: ['is invalid'] } };
    const response = new Response(JSON.stringify(withoutMessage), {
      status: 422,
    });
    const resultWithoutMessage = toStepError(
      new RequestError(422, withoutMessage, undefined, response),
    );

    expect(resultWithoutMessage.error).toBeInstanceOf(RequestError);
    expect(resultWithoutMessage.error.message).toBe(
      'Something went wrong. Please try again later.',
    );
    expect((resultWithoutMessage.error as RequestError).response).toBe(
      response,
    );
    expect(resultWithoutMessage.rawError).toBe(withoutMessage);
    expect(resultWithoutMessage.fieldErrors).toEqual([
      {
        field: 'currency',
        messages: ['is invalid'],
        userFriendlyLabel: 'currency',
      },
    ]);

    const withMessage = {
      message: 'Schedule rejected',
      errors: { currency: ['is invalid'] },
    };
    const resultWithMessage = toStepError(new RequestError(422, withMessage));

    expect(resultWithMessage.error.message).toBe('Schedule rejected');
    expect(resultWithMessage.rawError).toBe(withMessage);
    expect(resultWithMessage.fieldErrors).toEqual([
      {
        field: 'currency',
        messages: ['is invalid'],
        userFriendlyLabel: 'currency',
      },
    ]);
  });

  it('handles nested API messages with and without param and unreadable bodies', () => {
    const withParam = {
      error: {
        message: {
          code: 'parameter_value_invalid',
          message: 'Start date must be in the future',
          param: 'start_date',
        },
      },
    };
    expect(toStepError(new RequestError(422, withParam))).toEqual({
      error: expect.objectContaining({
        message: 'Something went wrong. Please try again later.',
      }),
      rawError: withParam,
      fieldErrors: [
        {
          field: 'start_date',
          messages: ['Start date must be in the future'],
          userFriendlyLabel: 'start_date',
        },
      ],
    });

    const withoutParam = {
      error: { message: { code: 'conflict', message: 'Already exists' } },
    };
    expect(toStepError(new RequestError(409, withoutParam))).toEqual({
      error: expect.objectContaining({ message: 'Already exists' }),
      rawError: withoutParam,
      fieldErrors: [],
    });

    const unreadable = { error: { message: { code: 'boom' } } };
    expect(toStepError(new RequestError(500, unreadable))).toEqual({
      error: expect.objectContaining({
        message: 'Something went wrong. Please try again later.',
      }),
      rawError: unreadable,
      fieldErrors: [],
    });
  });

  it('handles non-JSON responses, plain Errors, raw objects and non-errors', () => {
    expect(
      toStepError(
        new RequestError(
          502,
          '<html><body><h1>502 Bad Gateway</h1></body></html>',
        ),
      ),
    ).toEqual({
      error: expect.objectContaining({
        message: 'Something went wrong. Please try again later.',
      }),
      rawError: { message: 'Something went wrong. Please try again later.' },
      fieldErrors: [],
    });

    const plain = new Error('Failed to create invoice schedule');
    expect(toStepError(plain)).toEqual({
      error: plain,
      rawError: { message: 'Failed to create invoice schedule' },
      fieldErrors: [],
    });

    const rawBody = { errors: { currency: ['is invalid'] } };
    expect(toStepError(rawBody)).toEqual({
      error: expect.objectContaining({
        message: 'Something went wrong. Please try again later.',
      }),
      rawError: rawBody,
      fieldErrors: [
        {
          field: 'currency',
          messages: ['is invalid'],
          userFriendlyLabel: 'currency',
        },
      ],
    });

    expect(toStepError(null)).toEqual({
      error: expect.objectContaining({
        message: 'Something went wrong. Please try again later.',
      }),
      rawError: { message: 'Something went wrong. Please try again later.' },
      fieldErrors: [],
    });
  });
});
