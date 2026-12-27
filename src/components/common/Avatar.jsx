import { getInitials } from '../../utils/formatters';

const PALETTES = [
  'bg-navy-50 text-navy-900 border-navy-200',
  'bg-teal-50 text-teal-600 border-teal-100',
  'bg-[#EFF3F7] text-navy-800 border-line',
  'bg-success-soft text-success border-success-border',
  'bg-warning-soft text-warning border-warning-border',
];

function pickColor(name = '') {
  let sum = 0;
  for (let i = 0; i < name.length; i += 1) {
    sum += name.charCodeAt(i);
  }
  return PALETTES[sum % PALETTES.length];
}

export function Avatar({ name = '', size = 'md', shape = 'circle', className = '' }) {
  const sizes = {
    sm: 'h-8 w-8 text-[11px]',
    md: 'h-9 w-9 text-xs',
    lg: 'h-11 w-11 text-sm',
    xl: 'h-14 w-14 text-base',
  };

  return (
    <div
      className={`border font-medium flex items-center justify-center shrink-0 select-none ${
        shape === 'square' ? 'rounded-lg' : 'rounded-full'
      } ${pickColor(name)} ${sizes[size] || sizes.md} ${className}`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  );
}
