import { createClient, type Client } from '../client/client';
import type { PreOnboardingRequirement } from '../client/types.gen';
import {
  acknowledgePreOnboardingRequirementMutation,
  createPreOnboardingDocumentMutation,
  preOnboardingDocumentOptions,
  preOnboardingRequirementsOptions,
  removeAcknowledgePreOnboardingRequirementMutation,
  selectPreOnboardingDocument,
  selectPreOnboardingRequirements,
  signPreOnboardingDocumentMutation,
} from './onboardingPreOnboarding';

function fakeClient(body: unknown, status = 200) {
  const requests: { method: string; url: string; body: string }[] = [];
  const client = createClient({
    baseUrl: 'https://gateway.test',
    fetch: async (input: RequestInfo | URL) => {
      const request = input as Request;
      requests.push({
        method: request.method,
        url: request.url,
        body: await request.text(),
      });
      return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });
  return { client, requests };
}

describe('preOnboardingRequirementsOptions', () => {
  it('keeps the query key, raw response and requirements selection', async () => {
    const data: PreOnboardingRequirement[] = [
      {
        depends_on_requirement: null,
        description: 'Confirm the onboarding terms',
        freeze_employment_data: false,
        name: 'Onboarding terms',
        redlining_help_email: null,
        slug: 'requirement-1',
        status: 'awaiting',
        sub_status: null,
        supports_redlining: null,
        type: 'acknowledgement',
      },
    ];
    const { client, requests } = fakeClient({ data });
    const options = preOnboardingRequirementsOptions(client, 'employment-1');

    const response = await options.queryFn();

    expect(options).toEqual({
      queryKey: ['pre-onboarding-requirements', 'employment-1'],
      queryFn: expect.any(Function),
    });
    expect(requests).toEqual([
      {
        method: 'GET',
        url: 'https://gateway.test/v1/onboarding/employments/employment-1/pre-onboarding-requirements',
        body: '',
      },
    ]);
    expect(response.data).toEqual({ data });
    expect(selectPreOnboardingRequirements(response)).toBe(response.data.data);
  });
});

describe('preOnboardingDocumentOptions', () => {
  it('keeps the query key, raw response and document selection', async () => {
    const data = {
      pre_onboarding_document: {
        name: 'agreement.pdf',
        content: 'data:application/pdf;base64,JVBERi0=',
        signatories: [],
        status: 'awaiting_signature',
      },
    };
    const { client, requests } = fakeClient({ data });
    const options = preOnboardingDocumentOptions(
      client,
      'employment-1',
      'document-1',
    );

    const response = await options.queryFn();

    expect(options).toEqual({
      queryKey: ['pre-onboarding-document', 'employment-1', 'document-1'],
      queryFn: expect.any(Function),
    });
    expect(requests).toEqual([
      {
        method: 'GET',
        url: 'https://gateway.test/v1/onboarding/employments/employment-1/pre-onboarding-documents/document-1',
        body: '',
      },
    ]);
    expect(response.data).toEqual({ data });
    expect(selectPreOnboardingDocument(response)).toBe(response.data.data);
  });

  it('retains an undefined document id in the key without making a request', () => {
    const { client, requests } = fakeClient({ data: {} });

    expect(
      preOnboardingDocumentOptions(client, 'employment-1', undefined).queryKey,
    ).toEqual(['pre-onboarding-document', 'employment-1', undefined]);
    expect(requests).toEqual([]);
  });
});

describe.each([
  {
    name: 'requirements',
    options: (client: Client) =>
      preOnboardingRequirementsOptions(client, 'employment-1'),
    message: 'Failed to fetch pre-onboarding requirements',
  },
  {
    name: 'document',
    options: (client: Client) =>
      preOnboardingDocumentOptions(client, 'employment-1', 'document-1'),
    message: 'Failed to fetch pre-onboarding document',
  },
])('pre-onboarding $name query errors', ({ options, message }) => {
  it('throws the existing message on an API error', async () => {
    const { client } = fakeClient({ error: { message: 'Not found' } }, 404);

    await expect(options(client).queryFn()).rejects.toThrow(message);
  });

  it('throws the existing message when the response has no data', async () => {
    const { client } = fakeClient(null);

    await expect(options(client).queryFn()).rejects.toThrow(message);
  });
});

describe('pre-onboarding selectors', () => {
  it('keeps missing response data undefined', () => {
    expect(
      selectPreOnboardingRequirements(
        {} as Parameters<typeof selectPreOnboardingRequirements>[0],
      ),
    ).toBeUndefined();
    expect(
      selectPreOnboardingDocument(
        {} as Parameters<typeof selectPreOnboardingDocument>[0],
      ),
    ).toBeUndefined();
  });
});

describe.each([
  {
    name: 'createPreOnboardingDocumentMutation',
    run: (client: Client) =>
      createPreOnboardingDocumentMutation(client).mutationFn({
        employmentId: 'employment-1',
        body: {
          employment_id: 'ignored-employment',
          requirement_slug: 'requirement-1',
        },
      }),
    request: {
      method: 'POST',
      url: 'https://gateway.test/v1/onboarding/employments/employment-1/pre-onboarding-requirements/requirement-1/documents?skip_initial_signature_email=true',
      body: '',
    },
    data: { pre_onboarding_document: { id: 'document-1' } },
  },
  {
    name: 'signPreOnboardingDocumentMutation',
    run: (client: Client) =>
      signPreOnboardingDocumentMutation(client).mutationFn({
        employmentId: 'employment-1',
        documentId: 'document-1',
        signature: 'data:image/png;base64,c2lnbmF0dXJl',
      }),
    request: {
      method: 'POST',
      url: 'https://gateway.test/v1/onboarding/employments/employment-1/pre-onboarding-documents/document-1/sign',
      body: JSON.stringify({
        signature: 'data:image/png;base64,c2lnbmF0dXJl',
      }),
    },
    data: { status: 'signed' },
  },
  {
    name: 'acknowledgePreOnboardingRequirementMutation',
    run: (client: Client) =>
      acknowledgePreOnboardingRequirementMutation(client).mutationFn({
        employmentId: 'employment-1',
        requirementSlug: 'requirement-1',
      }),
    request: {
      method: 'POST',
      url: 'https://gateway.test/v1/onboarding/employments/employment-1/pre-onboarding-requirements/requirement-1/acknowledge',
      body: '',
    },
    data: { status: 'finished' },
  },
  {
    name: 'removeAcknowledgePreOnboardingRequirementMutation',
    run: (client: Client) =>
      removeAcknowledgePreOnboardingRequirementMutation(client).mutationFn({
        employmentId: 'employment-1',
        requirementSlug: 'requirement-1',
      }),
    request: {
      method: 'DELETE',
      url: 'https://gateway.test/v1/onboarding/employments/employment-1/pre-onboarding-requirements/requirement-1/acknowledge',
      body: '',
    },
    data: { status: 'awaiting' },
  },
])('$name', ({ run, request, data }) => {
  it('serializes the existing request and returns the raw success response', async () => {
    const { client, requests } = fakeClient({ data });

    const response = await run(client);

    expect(requests).toEqual([request]);
    expect(response).toEqual({
      data: { data },
      request: expect.any(Request),
      response: expect.any(Response),
    });
  });

  it('returns API errors without throwing or changing their shape', async () => {
    const error = { error: { message: 'Requirement is blocked' } };
    const { client } = fakeClient(error, 422);

    const response = await run(client);

    expect(response).toEqual({
      error,
      request: expect.any(Request),
      response: expect.any(Response),
    });
    expect(response.response?.status).toBe(422);
  });
});
