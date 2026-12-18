import { Check } from 'lucide-react';

interface TaskCheckboxProps {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: () => void;
}

export function TaskCheckbox({ checked, disabled = false, label, onChange }: TaskCheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className="group -m-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-md disabled:opacity-50"
    >
      <span
        className={`flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border transition-colors ${
          checked
            ? 'border-[#5B46D9] bg-[#5B46D9] text-white'
            : 'border-[#94A3B8] bg-white text-transparent group-hover:border-[#5B46D9]'
        }`}
      >
        <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
      </span>
    </button>
  );
}
