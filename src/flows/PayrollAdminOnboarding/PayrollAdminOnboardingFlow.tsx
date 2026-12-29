import { useId } from 'react';
import { usePayrollAdminOnboardingSession } from '@/src/flows/PayrollAdminOnboarding/hooks';
import { PayrollAdminOnboardingContext } from '@/src/flows/PayrollAdminOnboarding/context';
import type { PayrollAdminOnboardingFlowProps } from '@/src/flows/PayrollAdminOnboarding/types';
import { SelectCountryStep } from '@/src/flows/PayrollAdminOnboarding/components/SelectCountryStep';
import { ContractDetailsStep } from '@/src/flows/PayrollAdminOnboarding/components/ContractDetailsStep';
import { AdministrativeDetailsStep } from '@/src/flows/PayrollAdminOnboarding/components/AdministrativeDetailsStep';
import { InvitationStep } from '@/src/flows/PayrollAdminOnboarding/components/InvitationStep';
import { SubmitButton } from '@/src/flows/PayrollAdminOnboarding/components/SubmitButton';
import { BackButton } from '@/src/flows/PayrollAdminOnboarding/components/BackButton';

export const PayrollAdminOnboardingFlow = ({
  companyId,
  legalEntityId,
  countryCode,
  employmentId,
  initialValues,
  options,
  render,
}: PayrollAdminOnboardingFlowProps) => {
  const formId = useId();
  const { adminBag, isCurrentSession } = usePayrollAdminOnboardingSession({
    companyId,
    legalEntityId,
    countryCode,
    employmentId,
    initialValues,
    options,
  });

  return (
    <PayrollAdminOnboardingContext.Provider
      key={companyId}
      value={{ formId, adminBag, isCurrentSession }}
    >
      {render({
        adminBag,
        components: {
          SelectCountryStep,
          ContractDetailsStep,
          AdministrativeDetailsStep,
          InvitationStep,
          SubmitButton,
          BackButton,
        },
      })}
    </PayrollAdminOnboardingContext.Provider>
  );
};
