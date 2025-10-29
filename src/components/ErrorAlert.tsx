import React from 'react';
import { ExclamationCircleIcon, CloseIcon } from './icons';

interface ErrorAlertProps {
  message: string;
  onDismiss: () => void;
}

export const ErrorAlert: React.FC<ErrorAlertProps> = ({ message, onDismiss }) => {
  if (!message) return null;

  return (
    <div 
      className="mt-6 w-full bg-[#2c3148] border border-rose-500/50 px-4 py-3 rounded-xl relative flex items-center gap-3 shadow-[0_0_15px_rgba(244,63,94,0.15)]"
      role="alert"
    >
      <div className="flex-shrink-0">
        <ExclamationCircleIcon />
      </div>
      <div className="flex-1">
        <span className="block sm:inline text-slate-200">{message}</span>
      </div>
      <button 
        onClick={onDismiss} 
        className="p-1 rounded-full hover:bg-slate-600/50 transition-colors"
        aria-label="Dismiss"
      >
        <CloseIcon />
      </button>
    </div>
  );
};
