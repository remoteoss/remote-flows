import { useMemo } from 'react';
import { FieldValues } from 'react-hook-form';
import { AnnualGrossSalary } from '@/src/flows/Onboarding/components/AnnualGrossSalary';
import { DailySchedule } from '@/src/flows/Onboarding/components/DailySchedule/DailySchedule';
import { DailyScheduleContainer } from '@/src/flows/Onboarding/components/DailySchedule/DailyScheduleContainer';
import { EquityPriceDetails } from '@/src/flows/Onboarding/components/EquityPriceDetails';
import { OnboardingFlowProps } from '@/src/flows/Onboarding/types';
import {
  getJobTitleEligibilityStatement,
  JOB_TITLE_ELIGIBILITY_RESULT_FIELD,
} from '@/src/flows/Onboarding/utils';
import { JSFModify } from '@/src/flows/types';
import { $TSFixMe, JSFField } from '@/src/types/remoteFlows';

type UseContractDetailsJsfModifyParams = {
  options?: OnboardingFlowProps['options'];
  desiredCurrency?: string;
  countryName?: string;
  isJobTitleEligibilityEnabled: boolean;
  useSplitSalaryDescription: boolean;
};

export const useContractDetailsJsfModify = ({
  options,
  desiredCurrency,
  countryName,
  isJobTitleEligibilityEnabled,
  useSplitSalaryDescription,
}: UseContractDetailsJsfModifyParams): JSFModify => {
  const annualGrossSalaryField =
    options?.jsfModify?.contract_details?.fields?.annual_gross_salary;
  const annualSalaryFieldPresentation =
    annualGrossSalaryField &&
    typeof annualGrossSalaryField === 'object' &&
    'presentation' in annualGrossSalaryField
      ? (
          annualGrossSalaryField as {
            presentation?: {
              annual_gross_salary_conversion_properties?: {
                label?: string;
                description?: string;
              };
            };
          }
        ).presentation
      : undefined;

  const equityCompensationField =
    options?.jsfModify?.contract_details?.fields?.equity_compensation;

  const dailyScheduleField =
    options?.jsfModify?.contract_details?.fields?.daily_schedule;
  const isDailyScheduleEnabled = Boolean(
    options?.features?.includes('daily_schedule'),
  );

  const roleDescriptionField =
    options?.jsfModify?.contract_details?.fields?.role_description;

  const contractDetailsCustomFields = useMemo(
    () => ({
      fields: {
        annual_gross_salary: {
          ...annualGrossSalaryField,
          presentation: {
            annual_gross_salary_conversion_properties: {
              label:
                annualSalaryFieldPresentation
                  ?.annual_gross_salary_conversion_properties?.label,
              description:
                annualSalaryFieldPresentation
                  ?.annual_gross_salary_conversion_properties?.description,
            },
            desiredCurrency,
            Component: (props: JSFField & { currency: string }) => {
              return (
                <AnnualGrossSalary
                  desiredCurrency={desiredCurrency || ''}
                  splitDescription={useSplitSalaryDescription}
                  {...props}
                />
              );
            },
          },
        },
        equity_compensation: {
          ...equityCompensationField,
          presentation: {
            calculateDynamicProperties: (
              values: FieldValues,
              field: JSFField,
            ) => {
              const offerEquity =
                values.equity_compensation?.offer_equity_compensation;
              const equityCost = field?.meta?.cost;

              return {
                extra: (
                  <EquityPriceDetails
                    offerEquity={offerEquity}
                    equityCost={equityCost as $TSFixMe}
                  />
                ),
              };
            },
          },
        },
        ...(isJobTitleEligibilityEnabled
          ? {
              role_description: {
                ...(roleDescriptionField as $TSFixMe),
                presentation: {
                  ...(roleDescriptionField as $TSFixMe)?.presentation,
                  calculateDynamicProperties: (
                    values: FieldValues,
                    field: JSFField,
                  ) => {
                    const partnerFn = (roleDescriptionField as $TSFixMe)
                      ?.presentation?.calculateDynamicProperties;
                    const partnerProps = partnerFn
                      ? partnerFn(values, field)
                      : {};

                    const ourProps = getJobTitleEligibilityStatement(
                      values[JOB_TITLE_ELIGIBILITY_RESULT_FIELD],
                      countryName,
                    );

                    return { ...partnerProps, ...ourProps };
                  },
                },
              },
            }
          : {}),
        ...(isDailyScheduleEnabled
          ? {
              daily_schedule: {
                ...(dailyScheduleField as $TSFixMe),
                presentation: {
                  ...(dailyScheduleField as $TSFixMe)?.['x-jsf-presentation'],
                  ...(dailyScheduleField as $TSFixMe)?.presentation,
                  Component: (props: $TSFixMe) => {
                    const CustomComponent =
                      (dailyScheduleField as $TSFixMe)?.['x-jsf-presentation']
                        ?.Component ??
                      (dailyScheduleField as $TSFixMe)?.presentation?.Component;

                    return (
                      <DailyScheduleContainer
                        {...props}
                        render={(renderProps) =>
                          CustomComponent ? (
                            <CustomComponent {...renderProps} />
                          ) : (
                            <DailySchedule {...renderProps} />
                          )
                        }
                      />
                    );
                  },
                },
              },
            }
          : {}),
      },
    }),
    [
      annualGrossSalaryField,
      annualSalaryFieldPresentation,
      desiredCurrency,
      equityCompensationField,
      useSplitSalaryDescription,
      isDailyScheduleEnabled,
      dailyScheduleField,
      isJobTitleEligibilityEnabled,
      roleDescriptionField,
      countryName,
    ],
  );

  return useMemo(
    () => ({
      ...options?.jsfModify?.contract_details,
      fields: {
        ...options?.jsfModify?.contract_details?.fields,
        ...contractDetailsCustomFields.fields,
      },
    }),
    [options?.jsfModify?.contract_details, contractDetailsCustomFields.fields],
  );
};
