import React from 'react';

interface ResumeFromChunkInputProps {
  value: number;
  max: number;
  onChange: (value: number) => void;
  disabled: boolean;
}

export const ResumeFromChunkInput: React.FC<ResumeFromChunkInputProps> = ({ value, max, onChange, disabled }) => {
  
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let num = parseInt(e.target.value, 10);
    if (isNaN(num) || num < 1) {
      num = 1;
    }
    if (num > max) {
      num = max;
    }
    onChange(num);
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="start-chunk-input" className="font-semibold text-slate-300">3. Recomeçar do Chunk (Opcional)</label>
      <div className="relative">
        <input
          id="start-chunk-input"
          type="number"
          value={value}
          onChange={handleChange}
          min="1"
          max={max}
          disabled={disabled}
          className="w-full p-3 bg-slate-700 border border-slate-600 rounded-lg text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors disabled:bg-slate-800 disabled:cursor-not-allowed"
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
          de {max}
        </span>
      </div>
    </div>
  );
};