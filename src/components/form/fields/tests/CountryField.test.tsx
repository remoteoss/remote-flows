import { useFormFields } from '@/src/context';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { FormProvider, useForm } from 'react-hook-form';
import { array, string } from 'yup';
import { CountryField } from '../CountryField';
import { JSFField, $TSFixMe } from '@/src/types/remoteFlows';
import { CountryFieldDefault } from '@/src/components/form/fields/default/CountryFieldDefault';

// Mock dependencies
vi.mock('@/src/context', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/src/context')>();
  return {
    ...actual,
    useFormFields: vi.fn(),
  };
});

type CountryFieldProps = JSFField & {
  placeholder?: string;
  options: Array<{ value: string; label: string }>;
  className?: string;
  onChange?: (value: $TSFixMe) => void;
  $meta: {
    regions: Record<string, string[]>;
    subregions: Record<string, string[]>;
  };
};

describe('CountryField Component', () => {
  const mockOnChange = vi.fn();
  const defaultProps: CountryFieldProps = {
    name: 'testField',
    label: 'Test Field',
    description: 'This is a test field',
    type: 'countries',
    computedAttributes: {},
    errorMessage: {
      required: 'This field is required',
    },
    inputType: 'countries' as const,
    isVisible: true,
    jsonType: 'array',
    multiple: true,
    required: true,
    schema: array(),
    scopedJsonSchema: {},
    options: [
      { value: 'US', label: 'United States' },
      { value: 'CA', label: 'Canada' },
    ],
    $meta: {
      regions: {
        'North America': ['US', 'CA'],
      },
      subregions: {
        'Northern America': ['US', 'CA'],
      },
    },
  };

  // Helper function to render the component with a form context
  const renderWithFormContext = (
    props: CountryFieldProps,
    defaultValues?: Record<string, unknown>,
  ) => {
    const TestComponent = () => {
      const methods = useForm({ defaultValues });
      return (
        <FormProvider {...methods}>
          <CountryField {...props} />
        </FormProvider>
      );
    };

    return render(<TestComponent />);
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (useFormFields as $TSFixMe).mockImplementation(() => ({
      components: {
        countries: CountryFieldDefault,
      },
    }));
  });

  it('disables the field when it is disabled', () => {
    renderWithFormContext({ ...defaultProps, disabled: true });

    expect(screen.getByRole('combobox')).toBeDisabled();
  });

  it('renders the default implementation correctly', () => {
    renderWithFormContext(defaultProps);

    expect(screen.getByText('Test Field')).toBeInTheDocument();
    expect(screen.getByText('This is a test field')).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('handles country selection change correctly', () => {
    renderWithFormContext({ ...defaultProps, onChange: mockOnChange });

    const select = screen.getByRole('combobox');
    fireEvent.click(select);

    // Now options should be visible
    const option = screen.getByText('United States');
    fireEvent.click(option);

    expect(mockOnChange).toHaveBeenCalledTimes(1);
  });

  it('renders custom select component when provided', () => {
    const CustomSelectField = vi
      .fn()
      .mockImplementation(() => (
        <div data-testid='custom-select-field'>Custom Select Field</div>
      ));

    (useFormFields as $TSFixMe).mockReturnValue({
      components: { countries: CustomSelectField },
    });

    renderWithFormContext({ ...defaultProps, onChange: mockOnChange });

    expect(CustomSelectField).toHaveBeenCalled();
    expect(screen.getByTestId('custom-select-field')).toBeInTheDocument();
  });

  it('passes field props to custom component correctly', () => {
    const CustomSelectField = vi
      .fn()
      .mockImplementation(() => (
        <div data-testid='custom-select-field'>Custom Select Field</div>
      ));

    (useFormFields as $TSFixMe).mockReturnValue({
      components: { countries: CustomSelectField },
    });

    renderWithFormContext({ ...defaultProps, onChange: mockOnChange });

    const call = CustomSelectField.mock.calls[0][0];
    expect(call.fieldData).toMatchObject(defaultProps);
    expect(call.field).toBeDefined();
    expect(call.fieldState).toBeDefined();
  });

  it('handles onChange in custom select component', () => {
    const CustomSelectField = vi.fn().mockImplementation(({ field }) => {
      const handleChange = (value: string) => {
        field.onChange(value);
      };

      return (
        <select
          data-testid='custom-select'
          onChange={(e) => handleChange(e.target.value)}
        >
          <option value='US'>United States</option>
          <option value='CA'>Canada</option>
        </select>
      );
    });

    (useFormFields as $TSFixMe).mockReturnValue({
      components: { countries: CustomSelectField },
    });

    renderWithFormContext({ ...defaultProps, onChange: mockOnChange });

    const customSelect = screen.getByTestId('custom-select');
    fireEvent.change(customSelect, { target: { value: 'US' } });

    expect(mockOnChange).toHaveBeenCalledTimes(1);
  });

  it('displays regions and subregions in the options list', () => {
    renderWithFormContext(defaultProps);

    const select = screen.getByRole('combobox');
    fireEvent.click(select);

    // Check if regions and subregions are displayed
    expect(screen.getByText('North America')).toBeInTheDocument();
    expect(screen.getByText('Northern America')).toBeInTheDocument();
    expect(screen.getByText('United States')).toBeInTheDocument();
    expect(screen.getByText('Canada')).toBeInTheDocument();
  });

  it('handles selecting and removing a country', async () => {
    renderWithFormContext({ ...defaultProps, onChange: mockOnChange });

    // Open the select
    const select = screen.getByRole('combobox');
    await act(async () => {
      fireEvent.click(select);
    });

    // Wait for the popover to open and options to be visible
    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    // Select a country
    const option = screen.getByRole('option', { name: 'United States' });
    await act(async () => {
      fireEvent.click(option);
    });

    // Wait for the selection to be processed
    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith(['US']);
    });

    // Find and click the remove button
    const removeButton = screen.getByRole('button', {
      name: /remove United States/i,
    });
    await act(async () => {
      fireEvent.click(removeButton);
    });

    // Wait for the removal to be processed
    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith([]);
      expect(screen.queryByText('United States')).not.toBeInTheDocument();
    });
  });

  it('component prop takes precedence over useFormFields().components', () => {
    const CustomCountryFieldFromContext = vi
      .fn()
      .mockImplementation(() => (
        <div data-testid='context-country-field'>Context Country Field</div>
      ));
    const CustomCountryFieldProp = vi
      .fn()
      .mockImplementation(() => (
        <div data-testid='prop-country-field'>Prop Country Field</div>
      ));

    (useFormFields as $TSFixMe).mockReturnValue({
      components: { countries: CustomCountryFieldFromContext },
    });

    renderWithFormContext({
      ...(defaultProps as $TSFixMe),
      onChange: mockOnChange,
      component: CustomCountryFieldProp,
    });

    expect(CustomCountryFieldProp).toHaveBeenCalled();
    expect(screen.getByTestId('prop-country-field')).toBeInTheDocument();
    expect(
      screen.queryByTestId('context-country-field'),
    ).not.toBeInTheDocument();
  });

  it('selecting a region group selects every country inside the group', async () => {
    renderWithFormContext({
      ...defaultProps,
      onChange: mockOnChange,
      options: [
        { value: 'US', label: 'United States' },
        { value: 'CA', label: 'Canada' },
        { value: 'FR', label: 'France' },
      ],
      $meta: {
        regions: {
          'North America': ['US', 'CA'],
        },
        subregions: {},
      },
    });

    const select = screen.getByRole('combobox');
    fireEvent.click(select);

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    const option = screen.getByRole('option', { name: 'North America' });
    fireEvent.click(option);

    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith(['US', 'CA']);
    });

    expect(
      screen.getByRole('button', { name: /remove United States/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /remove Canada/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /remove France/i }),
    ).not.toBeInTheDocument();
  });

  it('clicking the same region group three times does not duplicate values', async () => {
    renderWithFormContext({
      ...defaultProps,
      onChange: mockOnChange,
      options: [
        { value: 'US', label: 'United States' },
        { value: 'CA', label: 'Canada' },
      ],
      $meta: {
        regions: {
          'North America': ['US', 'CA'],
        },
        subregions: {},
      },
    });

    const select = screen.getByRole('combobox');
    fireEvent.click(select);

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    const option = screen.getByRole('option', { name: 'North America' });

    fireEvent.click(option);
    fireEvent.click(option);
    fireEvent.click(option);
    fireEvent.click(option);

    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith(['US', 'CA']);
    });

    expect(
      screen.getAllByRole('button', { name: /remove United States/i }),
    ).toHaveLength(1);
    expect(
      screen.getAllByRole('button', { name: /remove Canada/i }),
    ).toHaveLength(1);
  });

  it('treats a nullable array field as multi-valued even without the multiple flag', async () => {
    renderWithFormContext({
      ...defaultProps,
      onChange: mockOnChange,
      jsonType: ['array', 'null'] as $TSFixMe,
      multiple: undefined,
    });

    fireEvent.click(screen.getByRole('combobox'));
    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });
    expect(
      screen.getByRole('option', { name: 'North America' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: 'United States' }));

    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith(['US']);
    });
  });

  describe('single-valued country field', () => {
    const singleProps: CountryFieldProps = {
      ...defaultProps,
      jsonType: 'string',
      multiple: undefined,
      schema: string(),
    };

    const openAndPick = (label: string) => {
      fireEvent.click(screen.getByRole('combobox'));
      fireEvent.click(screen.getByRole('option', { name: label }));
    };

    it('emits the selected country as a string', () => {
      renderWithFormContext({ ...singleProps, onChange: mockOnChange });

      openAndPick('United States');

      expect(mockOnChange).toHaveBeenCalledWith('US');
    });

    it('replaces the previous selection and shows it as plain text', () => {
      renderWithFormContext({ ...singleProps, onChange: mockOnChange });

      openAndPick('United States');
      openAndPick('Canada');

      expect(mockOnChange).toHaveBeenLastCalledWith('CA');
      expect(screen.getByRole('combobox')).toHaveTextContent('Canada');
      expect(screen.getByRole('combobox')).not.toHaveTextContent(
        'United States',
      );
      expect(screen.queryByRole('button', { name: /remove/i })).toBeNull();
    });

    it('does not offer region shortcuts', () => {
      renderWithFormContext(singleProps);

      fireEvent.click(screen.getByRole('combobox'));

      expect(
        screen.queryByRole('option', { name: 'North America' }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole('option', { name: 'Northern America' }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole('option', { name: 'United States' }),
      ).toBeInTheDocument();
    });

    it('clears an optional country back to an empty string', () => {
      renderWithFormContext(
        { ...singleProps, required: false, onChange: mockOnChange },
        { testField: 'CA' },
      );

      expect(screen.getByRole('combobox')).toHaveTextContent('Canada');

      fireEvent.click(screen.getByLabelText('Clear Test Field'));

      expect(mockOnChange).toHaveBeenCalledWith('');
      expect(screen.getByRole('combobox')).toHaveFocus();
    });

    it('ties the label to the select trigger', () => {
      renderWithFormContext(singleProps);

      const trigger = screen.getByRole('combobox');

      expect(
        screen.getByText('Test Field', { selector: 'label' }),
      ).toHaveAttribute('for', trigger.id);
    });

    it('does not offer to clear a required country', () => {
      renderWithFormContext(singleProps, { testField: 'CA' });

      expect(
        screen.queryByLabelText('Clear Test Field'),
      ).not.toBeInTheDocument();
    });
  });
});
