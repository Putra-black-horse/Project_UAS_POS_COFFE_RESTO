import React from 'react';
import { IconAlertCircle, IconInbox, IconLoader2 } from '@tabler/icons-react';

interface ViewStateProps {
  variant: 'empty' | 'loading' | 'error';
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const ViewState: React.FC<ViewStateProps> = ({
  variant,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <div
      className="sketch-card-flat flex flex-col items-center justify-center bg-[#F3EDE2] px-6 py-10 text-center"
      role={variant === 'error' ? 'alert' : 'status'}
    >
      <div className="mb-3 text-[#292524]">
        {variant === 'loading' && (
          <IconLoader2 size={32} stroke={1.85} className="animate-spin text-[#C2410C]" />
        )}
        {variant === 'error' && (
          <IconAlertCircle size={32} stroke={1.85} className="text-[#B91C1C]" />
        )}
        {variant === 'empty' && <IconInbox size={32} stroke={1.85} className="text-[#57534E]" />}
      </div>
      <h3 className="text-xl text-[#292524]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[#57534E]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="sketch-btn mt-4 min-h-11 bg-[#C2410C] px-4 py-2 text-sm font-semibold text-white"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
