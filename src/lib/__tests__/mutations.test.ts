import { RequestError } from '@remoteoss/remote-flows-core';
import {
  ErrorResponse,
  extractFieldErrors,
  mutationToPromise,
  normalizeFieldErrors,
  FieldError,
  isMutationError,
} from '@/src/lib/mutations';
import { $TSFixMe, Meta, NestedMeta } from '@/src/types/remoteFlows';

describe('extractFieldErrors', () => {
  it('should extract messages from a plain array of strings', () => {
    expect(
      extractFieldErrors({
        errors: {
          name: ['is required', 'is too short'],
        },
      }),
    ).toEqual<FieldError[]>([
      { field: 'name', messages: ['is required', 'is too short'] },
    ]);
  });

  it('should extract messages from a nested object of arrays', () => {
    expect(
      extractFieldErrors({
        errors: {
          basic_information: {
            name: ['is required'],
          },
        },
      }),
    ).toEqual<FieldError[]>([{ field: 'name', messages: ['is required'] }]);
  });

  it('should skip array-wrapped structured objects (e.g. AI validation) instead of emitting inline field errors', () => {
    // The backend's normalize_errors wraps non-list values in an array, so the
    // AI validation error arrives as a single-element array of objects. These
    // are surfaced via the field statement/skip flow, not as inline errors, so
    // extractFieldErrors should not produce a field error for them.
    expect(
      extractFieldErrors({
        errors: {
          services_and_deliverables: [
            {
              error: ['Possible misclassification risk'],
              source: 'REMOTE_AI',
              skippable: true,
            },
          ],
        },
      }),
    ).toEqual<FieldError[]>([]);
  });

  it('should not produce "[object Object]" for array-wrapped object errors', () => {
    const result = extractFieldErrors({
      errors: {
        services_and_deliverables: [
          {
            error: ['Possible misclassification risk'],
            source: 'REMOTE_AI',
            skippable: false,
          },
        ],
      },
    });

    const allMessages = result.flatMap((fieldError) => fieldError.messages);
    expect(allMessages).not.toContain('[object Object]');
  });

  it('should keep primitive messages while skipping object entries in a mixed array', () => {
    expect(
      extractFieldErrors({
        errors: {
          name: ['is required', { source: 'REMOTE_AI', error: ['ignored'] }],
        },
      }),
    ).toEqual<FieldError[]>([{ field: 'name', messages: ['is required'] }]);
  });

  it('should handle the nested error.error wrapper structure', () => {
    expect(
      extractFieldErrors({
        error: {
          errors: {
            name: ['is required'],
          },
        },
      }),
    ).toEqual<FieldError[]>([{ field: 'name', messages: ['is required'] }]);
  });

  it('should turn a structured message with a param into a field error', () => {
    expect(
      extractFieldErrors({
        error: {
          message: {
            code: 'parameter_value_invalid',
            message: 'Your company name is mentioned in the role description',
            param: 'role_description',
          },
        },
      }),
    ).toEqual<FieldError[]>([
      {
        field: 'role_description',
        messages: ['Your company name is mentioned in the role description'],
      },
    ]);
  });

  it('should not emit a field error for a structured message without a param', () => {
    expect(
      extractFieldErrors({
        error: { message: { code: 'conflict', message: 'Already exists' } },
      }),
    ).toEqual([]);
  });

  it('should return an empty array when there are no errors', () => {
    expect(extractFieldErrors({})).toEqual([]);
    expect(extractFieldErrors({ errors: null })).toEqual([]);
  });
});

describe('normalizeFieldErrors', () => {
  it('should return empty array when no errors', () => {
    expect(normalizeFieldErrors([])).toEqual([]);
  });

  it('should use field name when no meta provided', () => {
    const fieldErrors: FieldError[] = [
      { field: 'email', messages: ['Email is required'] },
    ];

    const result = normalizeFieldErrors(fieldErrors);

    expect(result).toEqual([
      {
        field: 'email',
        messages: ['Email is required'],
        userFriendlyLabel: 'email',
      },
    ]);
  });

  it('should use label from meta when available', () => {
    const fieldErrors: FieldError[] = [
      { field: 'email', messages: ['Email is required'] },
    ];
    // oxlint-disable-next-line typescript/no-deprecated
    const meta: Meta = { email: { label: 'Email Address' } };

    const result = normalizeFieldErrors(fieldErrors, meta);

    expect(result).toEqual([
      {
        field: 'email',
        messages: ['Email is required'],
        userFriendlyLabel: 'Email Address',
      },
    ]);
  });

  it('should handle one level nested field with slash notation', () => {
    const fieldErrors: FieldError[] = [
      {
        field: 'service_duration/expiration_date',
        messages: ['date must be after start date'],
      },
    ];
    const meta: NestedMeta = {
      service_duration: {
        expiration_date: { label: 'Service end date' },
      },
    };

    const result = normalizeFieldErrors(fieldErrors, meta);

    expect(result).toEqual([
      {
        field: 'service_duration/expiration_date',
        messages: ['date must be after start date'],
        userFriendlyLabel: 'Service end date',
      },
    ]);
  });

  it('should handle multiple level nested fields', () => {
    const fieldErrors: FieldError[] = [
      {
        field: 'contact/address/street',
        messages: ['Street is required'],
      },
    ];
    const meta: NestedMeta = {
      contact: {
        address: {
          street: { label: 'Street Address' },
        },
      },
    };

    const result = normalizeFieldErrors(fieldErrors, meta);

    expect(result).toEqual([
      {
        field: 'contact/address/street',
        messages: ['Street is required'],
        userFriendlyLabel: 'Street Address',
      },
    ]);
  });
});

describe('mutationToPromise', () => {
  describe('mutateAsync', () => {
    it('should handle nested error structure (error.error exists)', async () => {
      const mockMutation = {
        mutate: vi.fn((_, { onSuccess }) => {
          onSuccess({
            data: null,
            error: {
              error: { message: 'Nested error message' },
            },
          });
        }),
      };

      const result = await mutationToPromise(
        mockMutation as $TSFixMe,
        // oxlint-disable-next-line typescript/no-deprecated
      ).mutateAsync({});
      expect((result as ErrorResponse<{ message: string }>).error.message).toBe(
        'Nested error message',
      );
    });

    it('should keep the generic message and surface the field error for a structured message with a param', async () => {
      const structured = {
        error: {
          message: {
            code: 'parameter_value_invalid',
            message: 'Your company name is mentioned in the role description',
            param: 'role_description',
          },
        },
      };
      const mockMutation = {
        mutate: vi.fn((_, { onSuccess }) => {
          onSuccess({ data: null, error: structured });
        }),
      };

      const result = await mutationToPromise(
        mockMutation as $TSFixMe,
        // oxlint-disable-next-line typescript/no-deprecated
      ).mutateAsync({});
      expect(result).toEqual({
        data: null,
        error: new Error('Something went wrong. Please try again later.'),
        rawError: structured,
        fieldErrors: [
          {
            field: 'role_description',
            messages: [
              'Your company name is mentioned in the role description',
            ],
          },
        ],
      });
    });

    it('should handle flat error structure (only error exists)', async () => {
      const mockMutation = {
        mutate: vi.fn((_, { onSuccess }) => {
          onSuccess({
            data: null,
            error: { message: 'Flat error message' },
          });
        }),
      };

      const result = await mutationToPromise(
        mockMutation as $TSFixMe,
        // oxlint-disable-next-line typescript/no-deprecated
      ).mutateAsync({});
      expect((result as ErrorResponse<{ message: string }>).error.message).toBe(
        'Flat error message',
      );
    });
  });

  describe('mutateAsyncOrThrow', () => {
    it('should resolve with data on success', async () => {
      const mockMutation = {
        mutate: vi.fn((_, { onSuccess }) => {
          onSuccess({
            data: { id: 1, name: 'Test' },
            error: null,
          });
        }),
      };

      const result = await mutationToPromise(
        mockMutation as $TSFixMe,
      ).mutateAsyncOrThrow({});
      expect(result).toEqual({ id: 1, name: 'Test' });
    });

    it('should reject with nested error structure', async () => {
      const mockMutation = {
        mutate: vi.fn((_, { onSuccess }) => {
          onSuccess({
            data: null,
            error: {
              error: { message: 'Nested error message' },
            },
            response: undefined,
          });
        }),
      };

      await expect(
        mutationToPromise(mockMutation as $TSFixMe).mutateAsyncOrThrow({}),
      ).rejects.toEqual({
        error: new Error('Nested error message'),
        rawError: { error: { message: 'Nested error message' } },
        normalizedErrors: {},
        fieldErrors: [],
        response: undefined,
      });
    });

    it('should keep the generic message and surface the field error for a structured message with a param', async () => {
      const structured = {
        error: {
          message: {
            code: 'parameter_value_invalid',
            message: 'Your company name is mentioned in the role description',
            param: 'role_description',
          },
        },
      };
      const mockMutation = {
        mutate: vi.fn((_, { onSuccess }) => {
          onSuccess({ data: null, error: structured, response: undefined });
        }),
      };

      await expect(
        mutationToPromise(mockMutation as $TSFixMe).mutateAsyncOrThrow({}),
      ).rejects.toEqual({
        error: new Error('Something went wrong. Please try again later.'),
        rawError: structured,
        normalizedErrors: {},
        fieldErrors: [
          {
            field: 'role_description',
            messages: [
              'Your company name is mentioned in the role description',
            ],
          },
        ],
        response: undefined,
      });
    });

    it('should use a structured message without a param as the error message', async () => {
      const mockMutation = {
        mutate: vi.fn((_, { onSuccess }) => {
          onSuccess({
            data: null,
            error: {
              error: {
                message: { code: 'conflict', message: 'Already exists' },
              },
            },
            response: undefined,
          });
        }),
      };

      await expect(
        mutationToPromise(mockMutation as $TSFixMe).mutateAsyncOrThrow({}),
      ).rejects.toMatchObject({
        error: new Error('Already exists'),
        fieldErrors: [],
      });
    });

    it('should fall back to the generic message when the structured message has no text', async () => {
      const mockMutation = {
        mutate: vi.fn((_, { onSuccess }) => {
          onSuccess({
            data: null,
            error: { error: { message: { code: 'boom' } } },
            response: undefined,
          });
        }),
      };

      await expect(
        mutationToPromise(mockMutation as $TSFixMe).mutateAsyncOrThrow({}),
      ).rejects.toMatchObject({
        error: new Error('Something went wrong. Please try again later.'),
        fieldErrors: [],
      });
    });

    it('should reject with flat error structure', async () => {
      const mockMutation = {
        mutate: vi.fn((_, { onSuccess }) => {
          onSuccess({
            data: null,
            error: { message: 'Flat error message' },
            response: undefined,
          });
        }),
      };

      await expect(
        mutationToPromise(mockMutation as $TSFixMe).mutateAsyncOrThrow({}),
      ).rejects.toEqual({
        error: new Error('Flat error message'),
        rawError: { message: 'Flat error message' },
        normalizedErrors: {},
        fieldErrors: [],
        response: undefined,
      });
    });

    it('should populate normalizedErrors from nested error.error.errors structure', async () => {
      const mockMutation = {
        mutate: vi.fn((_, { onSuccess }) => {
          onSuccess({
            data: null,
            error: {
              error: {
                message: 'Validation error',
                errors: {
                  services_and_deliverables: {
                    error: ['AI validation failed'],
                    source: 'remote_ai',
                    skippable: true,
                  },
                  email: ['Email is invalid'],
                },
              },
            },
            response: undefined,
          });
        }),
      };

      await expect(
        mutationToPromise(mockMutation as $TSFixMe).mutateAsyncOrThrow({}),
      ).rejects.toEqual({
        error: new Error('Validation error'),
        rawError: {
          error: {
            message: 'Validation error',
            errors: {
              services_and_deliverables: {
                error: ['AI validation failed'],
                source: 'remote_ai',
                skippable: true,
              },
              email: ['Email is invalid'],
            },
          },
        },
        normalizedErrors: {
          services_and_deliverables: {
            error: ['AI validation failed'],
            source: 'remote_ai',
            skippable: true,
          },
          email: ['Email is invalid'],
        },
        fieldErrors: [
          { field: 'error', messages: ['AI validation failed'] },
          { field: 'email', messages: ['Email is invalid'] },
        ],
        response: undefined,
      });
    });

    it('should populate normalizedErrors from flat error.errors structure', async () => {
      const mockMutation = {
        mutate: vi.fn((_, { onSuccess }) => {
          onSuccess({
            data: null,
            error: {
              message: 'Validation error',
              errors: {
                name: ['Name is required'],
                age: ['Age must be positive'],
              },
            },
            response: undefined,
          });
        }),
      };

      await expect(
        mutationToPromise(mockMutation as $TSFixMe).mutateAsyncOrThrow({}),
      ).rejects.toEqual({
        error: new Error('Validation error'),
        rawError: {
          message: 'Validation error',
          errors: {
            name: ['Name is required'],
            age: ['Age must be positive'],
          },
        },
        normalizedErrors: {
          name: ['Name is required'],
          age: ['Age must be positive'],
        },
        fieldErrors: [
          { field: 'name', messages: ['Name is required'] },
          { field: 'age', messages: ['Age must be positive'] },
        ],
        response: undefined,
      });
    });

    describe('when a RequestError is thrown', () => {
      const rejectWithRequestError = (error: RequestError) => {
        const mockMutation = {
          mutate: vi.fn((_, { onError }) => {
            onError(error);
          }),
        };
        return mutationToPromise(mockMutation as $TSFixMe).mutateAsyncOrThrow(
          {},
        );
      };

      it('unwraps rawError, normalizedErrors, fieldErrors, and response identically to onSuccess errors', async () => {
        const body = {
          errors: {
            basic_information: { name: ['is invalid'] },
          },
        };
        const response = new Response(JSON.stringify(body), { status: 422 });
        const thrown = new RequestError(422, body, undefined, response);

        const rejection = await rejectWithRequestError(thrown).catch(
          (err: unknown) => err,
        );

        expect(rejection).toEqual({
          error: new Error('Something went wrong. Please try again later.'),
          rawError: body,
          normalizedErrors: body.errors,
          fieldErrors: [{ field: 'name', messages: ['is invalid'] }],
          response,
        });
        expect(
          (rejection as { rawError: unknown }).rawError,
        ).not.toBeInstanceOf(RequestError);
        expect((rejection as { response: unknown }).response).toBe(response);
      });

      it('preserves a custom or cross-realm response object on MutationErrorStructure.response', async () => {
        const body = { errors: { name: ['is required'] } };
        const customResponse = {
          status: 422,
          headers: {
            get: (name: string) => (name === 'x-request-id' ? 'req-1' : null),
          },
        };
        const thrown = new RequestError(422, body, undefined, customResponse);

        const rejection = await rejectWithRequestError(thrown).catch(
          (err: unknown) => err,
        );

        expect((rejection as { response: unknown }).response).toBe(
          customResponse,
        );
      });

      it.each([
        {
          label: 'messageless 422',
          status: 422,
          body: { errors: { name: ['is required'] } },
          expectedMessage: 'Something went wrong. Please try again later.',
          expectedNormalizedErrors: { name: ['is required'] },
          expectedFieldErrors: [{ field: 'name', messages: ['is required'] }],
        },
        {
          label: 'nested structured message with param',
          status: 422,
          body: {
            error: {
              message: {
                code: 'parameter_value_invalid',
                message: 'Your company name is mentioned',
                param: 'role_description',
              },
            },
          },
          expectedMessage: 'Something went wrong. Please try again later.',
          expectedNormalizedErrors: {},
          expectedFieldErrors: [
            {
              field: 'role_description',
              messages: ['Your company name is mentioned'],
            },
          ],
        },
        {
          label: 'nested structured message without param',
          status: 409,
          body: {
            error: {
              message: { code: 'conflict', message: 'Already exists' },
            },
          },
          expectedMessage: 'Already exists',
          expectedNormalizedErrors: {},
          expectedFieldErrors: [],
        },
        {
          label: 'string error field',
          status: 403,
          body: { error: 'Not allowed' },
          expectedMessage: 'Something went wrong. Please try again later.',
          expectedNormalizedErrors: {},
          expectedFieldErrors: [],
        },
        {
          label: 'generic errors.message object',
          status: 422,
          body: { errors: { message: 'Company not found' } },
          expectedMessage: 'Something went wrong. Please try again later.',
          expectedNormalizedErrors: { message: 'Company not found' },
          expectedFieldErrors: [],
        },
        {
          label: 'outer and inner messages',
          status: 400,
          body: { message: 'Outer', error: { message: 'Inner' } },
          expectedMessage: 'Inner',
          expectedNormalizedErrors: {},
          expectedFieldErrors: [],
        },
        {
          label: 'wrapped error.error with AI object entries',
          status: 422,
          body: {
            error: {
              message: 'Validation failed',
              errors: {
                services_and_deliverables: [
                  {
                    error: ['Possible misclassification risk'],
                    source: 'REMOTE_AI',
                    skippable: true,
                  },
                ],
                email: ['Email is invalid'],
              },
            },
          },
          expectedMessage: 'Validation failed',
          expectedNormalizedErrors: {
            services_and_deliverables: [
              {
                error: ['Possible misclassification risk'],
                source: 'REMOTE_AI',
                skippable: true,
              },
            ],
            email: ['Email is invalid'],
          },
          expectedFieldErrors: [
            { field: 'email', messages: ['Email is invalid'] },
          ],
        },
        {
          label: 'non-JSON 502 HTML body',
          status: 502,
          body: '<html><body><h1>502 Bad Gateway</h1></body></html>',
          expectedMessage: 'Something went wrong. Please try again later.',
          expectedNormalizedErrors: {},
          expectedFieldErrors: [],
        },
        {
          label: 'null body',
          status: 500,
          body: null,
          expectedMessage: 'Something went wrong. Please try again later.',
          expectedNormalizedErrors: {},
          expectedFieldErrors: [],
        },
        {
          label: 'undefined body',
          status: 500,
          body: undefined,
          expectedMessage: 'Something went wrong. Please try again later.',
          expectedNormalizedErrors: {},
          expectedFieldErrors: [],
        },
      ])(
        'matches onSuccess error mapping for $label',
        async ({
          status,
          body,
          expectedMessage,
          expectedNormalizedErrors,
          expectedFieldErrors,
        }) => {
          const response = new Response(null, { status });
          const thrown = new RequestError(status, body, undefined, response);

          await expect(rejectWithRequestError(thrown)).rejects.toEqual({
            error: new Error(expectedMessage),
            rawError: body,
            normalizedErrors: expectedNormalizedErrors,
            fieldErrors: expectedFieldErrors,
            response,
          });
        },
      );

      it('leaves non-RequestError rejections unchanged', async () => {
        const networkError = new Error('Network failure');
        const mockMutation = {
          mutate: vi.fn((_, { onError }) => {
            onError(networkError);
          }),
        };

        await expect(
          mutationToPromise(mockMutation as $TSFixMe).mutateAsyncOrThrow({}),
        ).rejects.toEqual({
          error: networkError,
          rawError: networkError,
          normalizedErrors: {},
          fieldErrors: [],
          response: undefined,
        });
      });
    });
  });

  describe('isMutationError', () => {
    it('should return true for valid MutationErrorStructure', () => {
      const error = {
        error: new Error('test'),
        rawError: {},
        normalizedErrors: {},
        fieldErrors: [],
      };

      expect(isMutationError(error)).toBe(true);
    });

    it('should return false for non-mutation errors', () => {
      expect(isMutationError(new Error('test'))).toBe(false);
      expect(isMutationError(null)).toBe(false);
      expect(isMutationError(undefined)).toBe(false);
      expect(isMutationError('error string')).toBe(false);
      expect(isMutationError({ message: 'error' })).toBe(false);
    });
  });
});
