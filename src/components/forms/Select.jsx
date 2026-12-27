import { FormField } from './FormField';

export function Select({
  label,
  id,
  name,
  options = [],
  placeholder,
  error,
  hint,
  required,
  className = '',
  selectClassName = '',
  ...props
}) {
  const fieldId = id || name;
  return (
    <FormField
      label={label}
      htmlFor={fieldId}
      required={required}
      error={error}
      hint={hint}
      className={className}
    >
      <select
        id={fieldId}
        name={name}
        className={`w-full rounded-lg border bg-surface px-3 py-2 text-sm text-ink transition-colors focus:outline-none focus:ring-2 disabled:bg-[#F4F7FA] disabled:text-ink-muted ${
          error
            ? 'border-danger focus:border-danger focus:ring-danger/15'
            : 'border-line hover:border-[#cfd7e2] focus:border-teal-600 focus:ring-teal-600/15'
        } ${selectClassName}`}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => {
          const val = typeof opt === 'string' ? opt : opt.value;
          const lbl = typeof opt === 'string' ? opt : opt.label;
          return (
            <option key={val} value={val}>
              {lbl}
            </option>
          );
        })}
      </select>
    </FormField>
  );
}
