import {
  getOnboardingInviteMode,
  getPreOnboardingRequirementsState,
  statusesWithReserveAlreadyHandled,
} from './completionRules';

describe('getOnboardingInviteMode', () => {
  it('triggers reserve creation when deposit is required, status has not handled reserve, and canInvite is true', () => {
    expect(
      getOnboardingInviteMode({
        creditRiskStatus: 'deposit_required',
        employmentStatus: 'created',
        canInvite: true,
      }),
    ).toEqual({
      isDepositRequired: true,
      isReserveFlow: true,
      shouldCreateReserve: true,
    });
  });

  it('also recognizes deposit_required from onboardingReservesStatus', () => {
    expect(
      getOnboardingInviteMode({
        onboardingReservesStatus: 'deposit_required',
        employmentStatus: 'created',
        canInvite: false,
      }),
    ).toEqual({
      isDepositRequired: true,
      isReserveFlow: true,
      shouldCreateReserve: false,
    });
  });

  it('skips reserve flow for statuses where reserve is already handled', () => {
    for (const status of statusesWithReserveAlreadyHandled) {
      expect(
        getOnboardingInviteMode({
          creditRiskStatus: 'deposit_required',
          employmentStatus: status,
          canInvite: true,
        }),
      ).toEqual({
        isDepositRequired: true,
        isReserveFlow: false,
        shouldCreateReserve: false,
      });
    }
  });

  it('returns false across the board when deposit is not required', () => {
    expect(
      getOnboardingInviteMode({
        creditRiskStatus: 'approved',
        onboardingReservesStatus: 'paid',
        employmentStatus: 'created',
        canInvite: true,
      }),
    ).toEqual({
      isDepositRequired: false,
      isReserveFlow: false,
      shouldCreateReserve: false,
    });
  });
});

describe('getPreOnboardingRequirementsState', () => {
  it('marks requirements unfulfilled while loading', () => {
    expect(
      getPreOnboardingRequirementsState(
        [{ status: 'finished', freeze_employment_data: false }],
        true,
      ),
    ).toEqual({
      shouldFreezeEmploymentData: false,
      areFulfilled: false,
    });
  });

  it('marks requirements fulfilled when absent or empty and not loading', () => {
    expect(getPreOnboardingRequirementsState(undefined, false)).toEqual({
      shouldFreezeEmploymentData: false,
      areFulfilled: true,
    });
    expect(getPreOnboardingRequirementsState([], false)).toEqual({
      shouldFreezeEmploymentData: false,
      areFulfilled: true,
    });
  });

  it('freezes employment data when any requirement requests it and requires every requirement to be finished', () => {
    expect(
      getPreOnboardingRequirementsState(
        [
          { status: 'finished', freeze_employment_data: false },
          { status: 'pending', freeze_employment_data: true },
        ],
        false,
      ),
    ).toEqual({
      shouldFreezeEmploymentData: true,
      areFulfilled: false,
    });

    expect(
      getPreOnboardingRequirementsState(
        [
          { status: 'finished', freeze_employment_data: true },
          { status: 'finished', freeze_employment_data: false },
        ],
        false,
      ),
    ).toEqual({
      shouldFreezeEmploymentData: true,
      areFulfilled: true,
    });
  });
});
