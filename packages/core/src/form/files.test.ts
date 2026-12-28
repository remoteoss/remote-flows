import { createFileConverter } from './files';

class SelectedFile {
  readonly name = 'contract.txt';
}

const isSelectedFile = (value: unknown): value is SelectedFile =>
  value instanceof SelectedFile;

describe('createFileConverter', () => {
  it('accepts a single file or an iterable file list', async () => {
    const file = new SelectedFile();
    const convert = createFileConverter(isSelectedFile, async () => 'YWJj');
    const payload = [{ name: 'contract.txt', content: 'YWJj' }];

    expect(await convert(file)).toEqual(payload);
    expect(await convert(new Set([file]))).toEqual(payload);
    expect(await convert(new Set())).toEqual([]);
  });

  it('rejects a data URL missing its base64 prefix', async () => {
    const convert = createFileConverter(
      isSelectedFile,
      async () => 'data:text/plain,YWJj',
    );

    await expect(convert(new SelectedFile())).rejects.toThrow(
      'Could not read selected file.',
    );
  });
});
