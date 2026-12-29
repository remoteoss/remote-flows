export function createGPInvitationTracker(
  onAccepted: (employmentIds: ReadonlySet<string>) => void,
) {
  const pending = new Set<string>();
  let accepted = new Set<string>();

  function start(employmentId: string) {
    if (pending.has(employmentId)) {
      return { status: 'busy' } as const;
    }
    if (accepted.has(employmentId)) {
      return { status: 'already-invited' } as const;
    }

    pending.add(employmentId);
    return {
      status: 'started',
      finish(wasAccepted: boolean) {
        pending.delete(employmentId);
        if (wasAccepted) {
          accepted = new Set(accepted).add(employmentId);
          onAccepted(accepted);
        }
      },
    } as const;
  }

  return { start };
}
