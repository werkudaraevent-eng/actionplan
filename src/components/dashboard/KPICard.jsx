import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { TrendingUp, TrendingDown } from 'lucide-react';

// Cards are neutral surfaces. Colour is kept for meaning: the icon chip carries
// the status (achieved, in progress, not achieved), and brand blue marks the
// one featured metric on a row.
const TONES = {
  success: 'bg-emerald-50 text-emerald-700',
  warning: 'bg-amber-50 text-amber-700',
  danger: 'bg-red-50 text-red-700',
  brand: 'bg-blue-50 text-brand',
  neutral: 'bg-gray-100 text-gray-600',
};

// Older callers pass a Tailwind gradient; read its colour family as the tone.
const toneFromGradient = (gradient = '') => {
  if (/emerald|green/.test(gradient)) return 'success';
  if (/amber|orange|yellow/.test(gradient)) return 'warning';
  if (/red|rose/.test(gradient)) return 'danger';
  if (/blue|indigo|purple|violet/.test(gradient)) return 'brand';
  return 'neutral';
};

// Reusable KPI Card with Hover Tooltip
export default function KPICard({
  tone,
  gradient,
  icon: Icon,
  value,
  label,
  tooltipContent,
  size = 'default', // 'default' or 'compact'
  featured = false, // The one metric the row is about: larger value in brand blue
  onClick, // Optional click handler for drill-down navigation
  isActive = false, // Whether this card is currently selected/active
  badge, // Optional badge text for date context (e.g., "YTD", "Filtered", "Jan - Mar")
  topBlocker, // Optional top blocker badge text (DEPRECATED - use footerContent)
  progressBar, // Optional { value, target } for integrated progress bar
  statusBreakdown, // Optional { achieved, inProgress, pending, notAchieved } for mini breakdown (DEPRECATED)
  comparison, // Optional { prevValue, target } for YoY and target comparison (shows gaps)
  footerContent // Optional custom footer content (JSX) for micro-stats
}) {
  const isCompact = size === 'compact';
  const isClickable = !!onClick;
  const cardRef = useRef(null);
  const [showTooltip, setShowTooltip] = useState(false);
  const [tooltipPos, setTooltipPos] = useState({ top: 0, left: 0 });
  const toneClass = TONES[tone || toneFromGradient(gradient)] || TONES.neutral;

  // Calculate gaps if comparison data provided
  // Use parseFloat to preserve decimals from value string (e.g., "66.8%")
  const currentValue = value && typeof value === 'string' ? parseFloat(value) : null;
  const yoyGap = comparison?.prevValue != null && currentValue != null
    ? Number((currentValue - comparison.prevValue).toFixed(1))
    : null;
  const targetGap = comparison?.target != null && currentValue != null
    ? Number((currentValue - comparison.target).toFixed(1))
    : null;

  // Calculate tooltip position when showing
  useEffect(() => {
    if (showTooltip && cardRef.current && tooltipContent) {
      const rect = cardRef.current.getBoundingClientRect();
      setTooltipPos({
        top: rect.bottom + 8, // 8px below the card
        left: rect.left + rect.width / 2, // Center horizontally
      });
    }
  }, [showTooltip, tooltipContent]);

  const gapClass = (gap) => (gap >= 0 ? 'text-emerald-700' : 'text-red-700');

  return (
    <div
      ref={cardRef}
      data-kpi-card=""
      className={`group relative bg-white border rounded-xl ${isCompact ? 'p-4' : 'p-5'} text-gray-900 hover:z-30 flex flex-col transition-colors duration-150 ${
        isClickable
          ? 'cursor-pointer hover:border-gray-300 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand'
          : 'cursor-help'
      } ${isActive ? 'border-brand ring-1 ring-brand' : 'border-gray-200'}`}
      onClick={onClick}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
      onFocus={() => setShowTooltip(true)}
      onBlur={() => setShowTooltip(false)}
      role={isClickable ? 'button' : undefined}
      aria-pressed={isClickable ? isActive : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={isClickable ? (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      } : undefined}
    >
      {/* Header: icon and label get the full card width; the date badge sits beside the value */}
      <div className="flex items-start gap-2">
        <div className={`${isCompact ? 'w-8 h-8' : 'w-10 h-10'} ${toneClass} rounded-lg flex items-center justify-center shrink-0`}>
          {Icon && <Icon className={isCompact ? 'w-4 h-4' : 'w-5 h-5'} aria-hidden="true" />}
        </div>
        <p className={`flex-1 min-w-0 self-center text-gray-600 font-medium leading-snug line-clamp-3 ${isCompact ? 'text-xs' : 'text-sm'}`}>{label}</p>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className={`font-bold tabular-nums leading-none ${featured ? 'text-3xl text-brand' : isCompact ? 'text-2xl' : 'text-3xl'}`}>{value}</p>
        {badge && (
          <span data-kpi-badge="" className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
            {badge}
          </span>
        )}
      </div>

      {/* Integrated Progress Bar (for Completion Rate card) */}
      {progressBar && (
        <div className="mt-2">
          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden relative">
            {progressBar.target && (
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-gray-500 z-10"
                style={{ left: `${Math.min(progressBar.target, 100)}%` }}
              />
            )}
            <div
              className="h-full rounded-full bg-brand transition-all duration-500"
              style={{ width: `${Math.min(progressBar.value, 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Custom Footer Content (Micro-Stats) */}
      {footerContent && (
        <div className="mt-3 pt-2 border-t border-gray-100 text-gray-600">
          {footerContent}
        </div>
      )}

      {/* YoY & Target Gap Comparison Section - Compact Micro-Stats Grid */}
      {comparison && (yoyGap !== null || targetGap !== null) && !footerContent && (
        <div className="mt-3 pt-2 border-t border-gray-100 grid grid-cols-2 gap-1 relative">
          {/* Vertical Divider */}
          <div className="absolute left-1/2 top-2 bottom-0 w-px bg-gray-100 -translate-x-1/2"></div>

          {/* Left Column: YoY Gap */}
          {yoyGap !== null ? (
            <div className="flex flex-col items-center">
              <div className={`flex items-center gap-0.5 font-bold text-xs ${gapClass(yoyGap)}`}>
                {yoyGap >= 0 ? <TrendingUp className="w-3 h-3" aria-hidden="true" /> : <TrendingDown className="w-3 h-3" aria-hidden="true" />}
                <span>{yoyGap > 0 ? '+' : ''}{yoyGap}%</span>
              </div>
              <span className="text-xs text-gray-500 font-medium whitespace-nowrap">vs Last Year</span>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <span className="text-xs font-bold text-gray-500">n/a</span>
              <span className="text-xs text-gray-500 font-medium whitespace-nowrap">vs Last Year</span>
            </div>
          )}

          {/* Right Column: Target Gap */}
          {targetGap !== null ? (
            <div className="flex flex-col items-center">
              <div className={`flex items-center gap-0.5 font-bold text-xs ${gapClass(targetGap)}`}>
                {targetGap >= 0 ? <TrendingUp className="w-3 h-3" aria-hidden="true" /> : <TrendingDown className="w-3 h-3" aria-hidden="true" />}
                <span>{targetGap > 0 ? '+' : ''}{targetGap}%</span>
              </div>
              <span className="text-xs text-gray-500 font-medium whitespace-nowrap">vs Target</span>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <span className="text-xs font-bold text-gray-500">n/a</span>
              <span className="text-xs text-gray-500 font-medium whitespace-nowrap">vs Target</span>
            </div>
          )}
        </div>
      )}

      {/* Legacy: Mini Status Breakdown (DEPRECATED - use footerContent) */}
      {statusBreakdown && !footerContent && (
        <div className="mt-3 pt-2 border-t border-gray-100 flex gap-3 text-xs">
          <span className="text-emerald-700">✓{statusBreakdown.achieved}</span>
          <span className="text-amber-700">◐{statusBreakdown.inProgress}</span>
          <span className="text-gray-500">○{statusBreakdown.pending}</span>
          <span className="text-red-700">✗{statusBreakdown.notAchieved}</span>
        </div>
      )}

      {/* Legacy: Top Blocker Badge (DEPRECATED - use footerContent) */}
      {topBlocker && !footerContent && (
        <div className="mt-3 pt-2 border-t border-gray-100">
          <p className="text-xs font-medium text-gray-700 truncate">{topBlocker}</p>
        </div>
      )}

      {/* Tooltip - rendered via Portal to escape sidebar clipping */}
      {tooltipContent && showTooltip && createPortal(
        <div
          role="tooltip"
          className="fixed px-3 py-2 bg-gray-800 text-white text-sm rounded-lg shadow-xl z-[9999] min-w-[160px] whitespace-nowrap pointer-events-none transform -translate-x-1/2"
          style={{ top: tooltipPos.top, left: tooltipPos.left }}
        >
          {/* Arrow pointing UP */}
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 border-8 border-transparent border-b-gray-800" />
          {tooltipContent}
        </div>,
        document.body
      )}
    </div>
  );
}


// Helper to generate tooltip content for common patterns
export function TargetGapTooltip({ currentRate, target = 80 }) {
  const gap = currentRate - target;
  const isPositive = gap >= 0;
  
  return (
    <div className="space-y-1">
      <p className="font-medium border-b border-gray-600 pb-1 mb-1">Target Analysis</p>
      <p>Target: <span className="font-bold">{target}%</span></p>
      <p className={isPositive ? 'text-emerald-400' : 'text-red-400'}>
        Gap: <span className="font-bold">{isPositive ? '+' : ''}{gap.toFixed(1)}%</span> {isPositive ? '▲' : '▼'}
      </p>
      <p className="text-xs text-gray-400 pt-1">
        {isPositive ? 'Above target!' : 'Below target'}
      </p>
    </div>
  );
}

export function ContributionTooltip({ achieved, total, label = 'Contribution' }) {
  const rate = total > 0 ? ((achieved / total) * 100).toFixed(1) : 0;
  
  return (
    <div className="space-y-1">
      <p className="font-medium border-b border-gray-600 pb-1 mb-1">Success Rate</p>
      <p>{label}: <span className="font-bold text-emerald-400">{rate}%</span></p>
      <p className="text-xs text-gray-400">{achieved} of {total} completed</p>
    </div>
  );
}

export function FailureRateTooltip({ failed, total, breakdown }) {
  const rate = total > 0 ? ((failed / total) * 100).toFixed(1) : 0;
  
  return (
    <div className="space-y-1">
      <p className="font-medium border-b border-gray-600 pb-1 mb-1">Risk Analysis</p>
      <p>Failure Rate: <span className="font-bold text-red-400">{rate}%</span></p>
      <p className="text-xs text-gray-400">{failed} of {total} not achieved</p>
      {breakdown && (
        <>
          {breakdown.notAchieved !== undefined && (
            <p className="text-xs text-gray-400">Not Achieved: {breakdown.notAchieved}</p>
          )}
          {breakdown.overdue !== undefined && (
            <p className="text-xs text-gray-400">Overdue: {breakdown.overdue}</p>
          )}
        </>
      )}
    </div>
  );
}

export function BreakdownTooltip({ ongoing, finalized }) {
  return (
    <div className="space-y-1">
      <p className="font-medium border-b border-gray-600 pb-1 mb-1">Status Breakdown</p>
      <p>Ongoing (Open): <span className="font-bold">{ongoing}</span></p>
      <p>Finalized (Closed): <span className="font-bold">{finalized}</span></p>
      <p className="text-xs text-gray-400 pt-1 italic">Includes Achieved & Not Achieved</p>
    </div>
  );
}
