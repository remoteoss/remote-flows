import { createGPInvitationTracker } from './invitations';

it('blocks another invite for the same employment while pending and after acceptance', () => {
  const onAccepted = vi.fn();
  const tracker = createGPInvitationTracker(onAccepted);
  const first = tracker.start('employment-a');
  expect(tracker.start('employment-a')).toEqual({ status: 'busy' });
  expect(tracker.start('employment-b').status).toBe('started');

  if (first.status !== 'started') {
    throw new Error('Expected the invitation to start');
  }
  first.finish(true);

  expect(onAccepted).toHaveBeenCalledExactlyOnceWith(new Set(['employment-a']));
  expect(tracker.start('employment-a')).toEqual({ status: 'already-invited' });
});

it('lets a rejected invitation be retried', () => {
  const onAccepted = vi.fn();
  const tracker = createGPInvitationTracker(onAccepted);
  const first = tracker.start('employment-a');

  if (first.status !== 'started') {
    throw new Error('Expected the invitation to start');
  }
  first.finish(false);

  expect(onAccepted).not.toHaveBeenCalled();
  expect(tracker.start('employment-a').status).toBe('started');
});
