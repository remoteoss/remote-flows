import { zendeskArticles } from '@/src/components/shared/zendesk-drawer/utils';
import { ZendeskTriggerButton } from '@/src/components/shared/zendesk-drawer/ZendeskTriggerButton';
import { ContractorOnboardingFlowProps } from '@/src/flows/ContractorOnboarding/types';
import { isNationalityCountryCode } from '@/src/flows/ContractorOnboarding/utils';
import { FILE_TYPES, MAX_FILE_SIZE } from '@/src/lib/uploadConfig';

export {
  buildContractDetailsJsfModify,
  buildContractPreviewJsfModify,
} from '@/src/common/contract-documents/jsfModify';

const ir35StatusDescription = () => (
  <>
    What's your contractor's employment status?{' '}
    <ZendeskTriggerButton zendeskId={zendeskArticles.ir35Status}>
      Learn more about IR35
    </ZendeskTriggerButton>
  </>
);

const calculateIr35SdsDynamicProperties = (
  fieldValues: Record<string, unknown>,
) => {
  const ir35Status = fieldValues.ir35;
  return {
    isVisible: ir35Status === 'inside' || ir35Status === 'outside',
  };
};

const appendIr35OrderRoot = (originalOrder: string[]) => {
  return [...originalOrder, 'ir35', 'ir35_sds_file'];
};

const appendNationalityOrderRoot = (originalOrder: string[]) => {
  return [...originalOrder, 'nationality_status'];
};

/**
 * Builds the basic information jsf modify for the contractor onboarding flow
 * @param countryCode - The country code to use for the onboarding.
 * @param countryName - The name of the country to use for the onboarding.
 * @param options - The options to use for the onboarding.
 * @returns The basic information jsf modify for the contractor onboarding flow
 */
export const buildBasicInformationJsfModify = (
  countryCode: string,
  countryName: string | undefined,
  options: ContractorOnboardingFlowProps['options'] | undefined,
) => {
  const isSaudiArabia = countryCode === 'SAU';
  const isUk = countryCode === 'GBR';
  const hasNationalityStatusField = isNationalityCountryCode(countryCode);

  if (!isSaudiArabia && !isUk && !hasNationalityStatusField) {
    return options?.jsfModify?.basic_information;
  }

  if (isUk) {
    return {
      ...options?.jsfModify?.basic_information,
      create: {
        ...options?.jsfModify?.basic_information?.create,
        ir35: {
          title: 'IR35 Status',
          description: ir35StatusDescription,
          oneOf: [
            {
              const: 'inside',
              title: 'Inside IR35 (deemed employee)',
            },
            {
              const: 'outside',
              title: 'Outside IR35',
            },
            {
              const: 'exempt',
              title: 'Exempt from IR35',
            },
          ],
          'x-jsf-presentation': {
            inputType: 'select',
          },
        },
        ir35_sds_file: {
          title: 'Upload SDS',
          description: 'Status determination statement',
          type: 'string',
          'x-jsf-presentation': {
            inputType: 'file',
            accept: FILE_TYPES.document,
            multiple: false,
            maxSize: MAX_FILE_SIZE,
            calculateDynamicProperties: calculateIr35SdsDynamicProperties,
          },
        },
      },
      allOf: [
        {
          if: {
            properties: {
              ir35: {
                enum: ['inside', 'outside'],
              },
            },
          },
          then: {
            required: ['ir35_sds_file'],
          },
          else: {
            properties: {
              ir35_sds_file: false,
            },
          },
        },
      ],
      required: ['ir35'],
      orderRoot: appendIr35OrderRoot,
    };
  }

  const label = isSaudiArabia
    ? 'Is your contractor a Saudi Arabia national, or a non-Saudi national contracting via a local business entity or under a Special Privilege Iqama visa?'
    : `Is the contractor a ${countryName ?? 'selected country'} national, or a non-${countryName ?? 'selected country'} national contracting through their local business entity?`;

  const descriptionNonNationalRadio = isSaudiArabia
    ? `Please be aware that contracting with non-Saudi Arabia nationals that are not operating as a company or under a Special Privilege Iqama visa can lead to fines for operating without proper work authorization. If you are concerned, please speak with the Contractor and/or local Saudi Arabia counsel to ensure compliance.`
    : `Be aware that the Contractor must be a ${countryName ?? 'selected country'} national, or a non-${countryName ?? 'selected country'} national operating through their company to comply with the legal requirements for performing services and deliverables as a contractor in ${countryName ?? 'selected country'}. If you are concerned, speak with the Contractor and/or local counsel to ensure compliance.`;

  return {
    ...options?.jsfModify?.basic_information,
    create: {
      ...options?.jsfModify?.basic_information?.create,
      nationality_status: {
        title: label,
        description: '',
        type: 'string',
        oneOf: [
          {
            const: 'national',
            description: '',
            title: 'Yes',
          },
          {
            const: 'non_national',
            description: descriptionNonNationalRadio,
            title: 'No',
          },
        ],
        'x-jsf-presentation': {
          inputType: 'radio',
        },
      },
    },
    required: ['nationality_status'],
    orderRoot: appendNationalityOrderRoot,
  };
};
