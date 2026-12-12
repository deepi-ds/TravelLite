import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { TripBudgetBreakdown } from '../utils/budgetCalculator';
import { formatINR } from '../utils/budgetCalculator';

interface BudgetCardProps {
  breakdown: TripBudgetBreakdown;
  travellers: number;
}

export const BudgetCard: React.FC<BudgetCardProps> = ({ breakdown, travellers }) => {
  const rows = [
    { label: 'Bus & train bookings', value: breakdown.busTrainTotal },
    { label: 'Flight bookings', value: breakdown.flightTotal },
    { label: 'Hotel stays', value: breakdown.hotelTotal },
    { label: 'Activity bookings', value: breakdown.activityBookingTotal },
    { label: 'Itinerary activities (unlinked)', value: breakdown.itineraryTotal },
    { label: 'Food budget', value: breakdown.foodBudget },
    { label: 'Local transport', value: breakdown.localTransport },
    { label: 'Other expenses', value: breakdown.otherExpenses },
  ];

  return (
    <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs text-[#5E7680]">Smart budget summary</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#18323B] tabular-nums">
            {formatINR(breakdown.grandTotal)}
          </p>
          <p className="text-xs text-[#5E7680] mt-0.5 tabular-nums">
            of {formatINR(breakdown.budget)} planned budget
          </p>
        </div>
        <span className="text-right text-xs text-[#5E7680] tabular-nums">
          <span className="block font-semibold text-[#18323B] text-sm">
            {formatINR(breakdown.perPersonTotal)}
          </span>
          per person ({travellers})
        </span>
      </div>

      <div className="mt-4 h-2.5 w-full rounded-full bg-[#FAF9F4] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            breakdown.isOverBudget ? 'bg-[#C4462E]' : 'bg-[#087F8C]'
          }`}
          style={{ width: `${breakdown.grandTotal > 0 ? Math.max(4, breakdown.percentUsed) : 0}%` }}
        />
      </div>

      <div
        className={`mt-3 flex items-center gap-2 text-sm font-medium tabular-nums ${
          breakdown.isOverBudget ? 'text-[#C4462E]' : 'text-emerald-800'
        }`}
      >
        {breakdown.isOverBudget ? (
          <>
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formatINR(Math.abs(breakdown.remaining))} over planned budget</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{formatINR(breakdown.remaining)} remaining to spend</span>
          </>
        )}
      </div>

      <dl className="mt-5 pt-4 border-t border-[#18323B]/8 space-y-2.5 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-3">
            <dt className="text-[#4A636C]">{row.label}</dt>
            <dd className="tabular-nums font-medium text-[#18323B]">{formatINR(row.value)}</dd>
          </div>
        ))}
        <div className="pt-2.5 border-t border-[#18323B]/8 flex items-center justify-between gap-3 text-xs text-[#5E7680]">
          <dt>Daily average ({breakdown.days} {breakdown.days === 1 ? 'day' : 'days'})</dt>
          <dd className="tabular-nums font-medium text-[#18323B]">{formatINR(breakdown.perDayTotal)}/day</dd>
        </div>
      </dl>
    </section>
  );
};
