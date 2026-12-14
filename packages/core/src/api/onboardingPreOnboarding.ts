import type { Client } from '../client/client';
import {
  deleteV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugAcknowledge,
  getV1OnboardingEmploymentsEmploymentIdPreOnboardingDocumentsId,
  getV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirements,
  postV1OnboardingEmploymentsEmploymentIdPreOnboardingDocumentsIdSign,
  postV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugAcknowledge,
  postV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugDocuments,
} from '../client/sdk.gen';
import type { PostV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugDocumentsData } from '../client/types.gen';

export const preOnboardingRequirementsOptions = (
  client: Client,
  employmentId: string,
) => ({
  queryKey: ['pre-onboarding-requirements', employmentId] as const,
  queryFn: async () => {
    const response =
      await getV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirements({
        client,
        path: { employment_id: employmentId },
      });

    if (response.error || !response.data) {
      throw new Error('Failed to fetch pre-onboarding requirements');
    }

    return response;
  },
});

type PreOnboardingRequirementsResponse = Awaited<
  ReturnType<ReturnType<typeof preOnboardingRequirementsOptions>['queryFn']>
>;

export const selectPreOnboardingRequirements = (
  response: PreOnboardingRequirementsResponse,
) => response.data?.data;

export const createPreOnboardingDocumentMutation = (client: Client) => ({
  mutationFn: ({
    employmentId,
    body,
  }: {
    employmentId: string;
    body: PostV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugDocumentsData['path'];
  }) =>
    postV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugDocuments(
      {
        client,
        path: {
          employment_id: employmentId,
          requirement_slug: body.requirement_slug,
        },
        query: { skip_initial_signature_email: true },
      },
    ),
});

export const preOnboardingDocumentOptions = (
  client: Client,
  employmentId: string,
  documentId: string | undefined,
) => ({
  queryKey: ['pre-onboarding-document', employmentId, documentId] as const,
  queryFn: async () => {
    const response =
      await getV1OnboardingEmploymentsEmploymentIdPreOnboardingDocumentsId({
        client,
        path: { employment_id: employmentId, id: documentId! },
      });

    if (response.error || !response.data) {
      throw new Error('Failed to fetch pre-onboarding document');
    }

    return response;
  },
});

type PreOnboardingDocumentResponse = Awaited<
  ReturnType<ReturnType<typeof preOnboardingDocumentOptions>['queryFn']>
>;

export const selectPreOnboardingDocument = (
  response: PreOnboardingDocumentResponse,
) => response.data?.data;

export const signPreOnboardingDocumentMutation = (client: Client) => ({
  mutationFn: ({
    employmentId,
    documentId,
    signature,
  }: {
    employmentId: string;
    documentId: string;
    signature: string;
  }) =>
    postV1OnboardingEmploymentsEmploymentIdPreOnboardingDocumentsIdSign({
      client,
      path: { employment_id: employmentId, id: documentId },
      body: { signature },
    }),
});

export const acknowledgePreOnboardingRequirementMutation = (
  client: Client,
) => ({
  mutationFn: ({
    employmentId,
    requirementSlug,
  }: {
    employmentId: string;
    requirementSlug: string;
  }) =>
    postV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugAcknowledge(
      {
        client,
        path: {
          employment_id: employmentId,
          requirement_slug: requirementSlug,
        },
      },
    ),
});

export const removeAcknowledgePreOnboardingRequirementMutation = (
  client: Client,
) => ({
  mutationFn: ({
    employmentId,
    requirementSlug,
  }: {
    employmentId: string;
    requirementSlug: string;
  }) =>
    deleteV1OnboardingEmploymentsEmploymentIdPreOnboardingRequirementsRequirementSlugAcknowledge(
      {
        client,
        path: {
          employment_id: employmentId,
          requirement_slug: requirementSlug,
        },
      },
    ),
});
