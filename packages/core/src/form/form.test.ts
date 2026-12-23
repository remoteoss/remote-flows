import { arePlainValuesEqual, parseJSFToValidate } from './form';

describe('parseJSFToValidate file conversion', () => {
  const fileField = {
    name: 'contract',
    type: 'file',
    isVisible: true,
  };

  it('hands the selected files to the converter it is given', async () => {
    const files = [{ name: 'contract.pdf', id: 'file-1' }];
    const convertFiles = vi.fn().mockResolvedValue([{ name: 'converted.pdf' }]);

    const result = await parseJSFToValidate({ contract: files }, [fileField], {
      convertFiles,
    });

    expect(convertFiles).toHaveBeenCalledTimes(1);
    expect(convertFiles).toHaveBeenCalledWith(files);
    expect(result).toEqual({ contract: [{ name: 'converted.pdf' }] });
  });

  it('does not call the converter when no file is selected', async () => {
    const convertFiles = vi.fn();

    await parseJSFToValidate({ contract: undefined }, [fileField], {
      convertFiles,
    });

    expect(convertFiles).not.toHaveBeenCalled();
  });
});

describe('arePlainValuesEqual', () => {
  it('detects differences involving sparse arrays in either argument order', () => {
    const sparse = Array(1);

    expect(arePlainValuesEqual(sparse, ['old'])).toBe(false);
    expect(arePlainValuesEqual(['old'], sparse)).toBe(false);
    expect(arePlainValuesEqual(sparse, [undefined])).toBe(false);
    expect(arePlainValuesEqual([undefined], sparse)).toBe(false);
    expect(arePlainValuesEqual(Array(1), Array(1))).toBe(true);
  });
});
