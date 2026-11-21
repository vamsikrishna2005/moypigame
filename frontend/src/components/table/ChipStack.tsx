import React from 'react';

interface ChipStackProps {
  amount: number;
  className?: string;
  showAmount?: boolean;
}

export const ChipStack: React.FC<ChipStackProps> = ({
  amount,
  className = '',
  showAmount = true
}) => {
  if (amount <= 0) return null;

  // Choose color based on dominant denomination
  const getChipColor = (val: number) => {
    if (val >= 1000) return 'from-purple-600 to-indigo-900 border-purple-400 text-purple-100';
    if (val >= 500) return 'from-slate-800 to-black border-slate-400 text-slate-100';
    if (val >= 100) return 'from-emerald-600 to-teal-900 border-emerald-400 text-emerald-100';
    if (val >= 25) return 'from-blue-600 to-cyan-900 border-blue-400 text-blue-100';
    if (val >= 5) return 'from-rose-600 to-red-900 border-rose-400 text-rose-100';
    return 'from-amber-100 to-amber-300 border-amber-400 text-amber-950';
  };

  const chipColorClass = getChipColor(amount);

  // Render a visual stack of 1-4 mini stacked chip disks
  const diskCount = Math.min(4, Math.max(1, Math.ceil(amount / 50)));

  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      <div className="relative w-6 h-6 flex items-center justify-center">
        {Array.from({ length: diskCount }).map((_, i) => (
          <div
            key={i}
            style={{ bottom: `${i * 3}px` }}
            className={`absolute w-5 h-5 rounded-full bg-gradient-to-tr ${chipColorClass} border border-dashed shadow-chip flex items-center justify-center`}
          >
            <div className="w-2.5 h-2.5 rounded-full border border-white/40" />
          </div>
        ))}
      </div>
      {showAmount && (
        <span className="font-mono font-bold text-xs bg-slate-900/80 px-1.5 py-0.5 rounded border border-slate-700 text-yellow-300 shadow">
          ${amount.toLocaleString()}
        </span>
      )}
    </div>
  );
};
