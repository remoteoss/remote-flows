import { snapshotFormValue } from './formValueSnapshot';

it('compares nested form values to a snapshot even after an in-place edit', () => {
  const value = [{ selection: ['one'] }];
  const matches = snapshotFormValue(value);

  value[0].selection.push('two');

  expect(matches([{ selection: ['one'] }])).toBe(true);
  expect(matches(value)).toBe(false);
});

it('distinguishes opaque values with identical metadata', () => {
  class Attachment {
    readonly name = 'document.txt';
  }

  const file = new Attachment();
  const matches = snapshotFormValue([file]);

  expect(matches([file])).toBe(true);
  expect(matches([new Attachment()])).toBe(false);
});
