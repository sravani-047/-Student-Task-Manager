interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'px-4 py-8' : 'px-6 py-14'
      }`}
    >
      <p className="font-display text-base font-semibold text-[#0F172A]">{title}</p>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-[#475569]">{description}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 min-h-[40px] rounded-lg bg-[#5B46D9] px-4 py-2 text-sm font-medium text-white whitespace-nowrap hover:bg-[#4C38C2]"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
