import type { Booking, Trip } from '../types';
import { calculateDays } from './dateUtils';

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function estimateDestinationTripCost(
  costPerPersonPerDay: number,
  days: number,
  travellers: number,
  includeBaseTransit = true
): {
  stay: number;
  food: number;
  activities: number;
  transit: number;
  total: number;
} {
  const safeDays = Math.max(1, days);
  const safeTravellers = Math.max(1, travellers);
  const dailyTotal = costPerPersonPerDay * safeDays * safeTravellers;
  const stay = Math.round(dailyTotal * 0.44);
  const food = Math.round(dailyTotal * 0.28);
  const activities = Math.round(dailyTotal * 0.28);
  const transit = includeBaseTransit ? Math.round(950 * safeTravellers) : 0;
  return {
    stay,
    food,
    activities,
    transit,
    total: stay + food + activities + transit,
  };
}

export interface TripBudgetBreakdown {
  days: number;
  budget: number;
  itineraryTotal: number;
  busTrainTotal: number;
  flightTotal: number;
  hotelTotal: number;
  activityBookingTotal: number;
  bookingsTotal: number;
  foodBudget: number;
  localTransport: number;
  otherExpenses: number;
  extrasTotal: number;
  grandTotal: number;
  remaining: number;
  isOverBudget: boolean;
  percentUsed: number;
  perPersonTotal: number;
  perDayTotal: number;
  suggestedQuickEstimate: number;
}

export function calculateTripBudget(trip: Trip, allBookings: Booking[] = []): TripBudgetBreakdown {
  const days = calculateDays(trip.startDate, trip.endDate);
  const travellers = Math.max(1, trip.travellers || 1);

  const linkedBookings = allBookings.filter(
    (b) => b.tripId === trip.id && b.reservationStatus !== 'cancelled'
  );

  // Avoid double-counting itinerary activities explicitly mirrored from a linked booking
  const linkedBookingIds = new Set(linkedBookings.map((b) => b.id));
  const itineraryTotal = trip.itinerary.reduce((daySum, day) => {
    return (
      daySum +
      day.activities.reduce((actSum, act) => {
        if (act.linkedBookingId && linkedBookingIds.has(act.linkedBookingId)) {
          return actSum;
        }
        return actSum + Math.max(0, Number(act.estimatedCost) || 0);
      }, 0)
    );
  }, 0);

  let busTrainTotal = 0;
  let flightTotal = 0;
  let hotelTotal = 0;
  let activityBookingTotal = 0;

  for (const booking of linkedBookings) {
    const amt = Math.max(0, Number(booking.estimatedAmount) || 0);
    if (booking.type === 'bus' || booking.type === 'train') busTrainTotal += amt;
    else if (booking.type === 'flight') flightTotal += amt;
    else if (booking.type === 'hotel') hotelTotal += amt;
    else if (booking.type === 'activity') activityBookingTotal += amt;
  }

  const bookingsTotal = busTrainTotal + flightTotal + hotelTotal + activityBookingTotal;
  const foodBudget = Math.max(0, Number(trip.bundleExpenses?.foodBudget) || 0);
  const localTransport = Math.max(0, Number(trip.bundleExpenses?.localTransport) || 0);
  const otherExpenses = Math.max(0, Number(trip.bundleExpenses?.otherExpenses) || 0);
  const extrasTotal = foodBudget + localTransport + otherExpenses;

  const grandTotal = itineraryTotal + bookingsTotal + extrasTotal;
  const budget = Math.max(0, Number(trip.budget) || 0);
  const remaining = budget - grandTotal;
  const isOverBudget = remaining < 0;
  const percentUsed = budget > 0 ? Math.min(100, Math.round((grandTotal / budget) * 100)) : 0;

  const suggestedQuickEstimate = days * travellers * 2600;

  return {
    days,
    budget,
    itineraryTotal,
    busTrainTotal,
    flightTotal,
    hotelTotal,
    activityBookingTotal,
    bookingsTotal,
    foodBudget,
    localTransport,
    otherExpenses,
    extrasTotal,
    grandTotal,
    remaining,
    isOverBudget,
    percentUsed,
    perPersonTotal: Math.round(grandTotal / travellers),
    perDayTotal: Math.round(grandTotal / days),
    suggestedQuickEstimate,
  };
}

export function parseDepartureHour(timeStr: string): number {
  const match = /^(\d{1,2}):(\d{2})/.exec(timeStr.trim());
  if (!match) return 12;
  return Number(match[1]);
}
