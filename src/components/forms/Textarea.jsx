import { FormField } from './FormField';

export function Textarea({
  label,
  id,
  name,
  error,
  hint,
  required,
  rows = 3,
  className = '',
  textareaClassName = '',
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
      <textarea
        id={fieldId}
        name={name}
        rows={rows}
        className={`w-full rounded-lg border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted/75 transition-colors resize-y focus:outline-none focus:ring-2 disabled:bg-[#F4F7FA] disabled:text-ink-muted ${
          error
            ? 'border-danger focus:border-danger focus:ring-danger/15'
            : 'border-line hover:border-[#cfd7e2] focus:border-teal-600 focus:ring-teal-600/15'
        } ${textareaClassName}`}
        {...props}
      />
    </FormField>
  );
}
