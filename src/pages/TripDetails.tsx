import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Edit3,
  Plus,
  Save,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import { BudgetCard } from '../components/BudgetCard';
import type {
  Booking,
  BookingCategory,
  ItineraryActivity,
  Trip,
  TripBundleExpenses,
} from '../types';
import { calculateTripBudget, formatINR } from '../utils/budgetCalculator';
import {
  formatDateRange,
  formatShortDate,
  getDayDateLabel,
  isTripCompleted,
} from '../utils/dateUtils';

interface TripDetailsProps {
  trip: Trip;
  bookings: Booking[];
  onBack: () => void;
  onUpdateTrip: (trip: Trip) => Promise<Trip>;
  onAddActivity: (
    tripId: string,
    dayNumber: number,
    activity: Omit<ItineraryActivity, 'id'>
  ) => Promise<void>;
  onUpdateActivity: (
    tripId: string,
    dayNumber: number,
    activity: ItineraryActivity
  ) => Promise<void>;
  onDeleteActivity: (tripId: string, dayNumber: number, activityId: string) => Promise<void>;
  onReorderActivity: (
    tripId: string,
    dayNumber: number,
    index: number,
    direction: 'up' | 'down'
  ) => Promise<void>;
  onAddDay: (tripId: string, title?: string) => Promise<void>;
  onUpdateBundleExpenses: (tripId: string, expenses: TripBundleExpenses) => Promise<void>;
  onOpenBookingsForTrip: (category: BookingCategory, destination: string, tripId: string) => void;
  onAddBookingToItinerary: (booking: Booking, tripId: string, dayNumber: number) => Promise<void>;
  onUnlinkBooking: (bookingId: string) => Promise<void>;
  onNotify: (message: string) => void;
}

const ACTIVITY_CATEGORIES: ItineraryActivity['category'][] = [
  'Sightseeing',
  'Food',
  'Transit',
  'Stay',
  'Activity',
  'Relax',
];

export const TripDetails: React.FC<TripDetailsProps> = ({
  trip,
  bookings,
  onBack,
  onUpdateTrip,
  onAddActivity,
  onUpdateActivity,
  onDeleteActivity,
  onReorderActivity,
  onAddDay,
  onUpdateBundleExpenses,
  onOpenBookingsForTrip,
  onAddBookingToItinerary,
  onUnlinkBooking,
  onNotify,
}) => {
  const [expandedDays, setExpandedDays] = useState<number[]>(() =>
    trip.itinerary.map((d) => d.dayNumber)
  );
  const [activityModal, setActivityModal] = useState<{
    dayNumber: number;
    editing?: ItineraryActivity;
  } | null>(null);
  const [actForm, setActForm] = useState({
    time: '09:00',
    title: '',
    location: '',
    category: 'Sightseeing' as ItineraryActivity['category'],
    estimatedCost: '0',
    notes: '',
  });
  const [actError, setActError] = useState('');

  const [foodBudget, setFoodBudget] = useState(String(trip.bundleExpenses?.foodBudget ?? 0));
  const [localTransport, setLocalTransport] = useState(
    String(trip.bundleExpenses?.localTransport ?? 0)
  );
  const [otherExpenses, setOtherExpenses] = useState(
    String(trip.bundleExpenses?.otherExpenses ?? 0)
  );
  const [bundleSavedFlash, setBundleSavedFlash] = useState(false);

  useEffect(() => {
    setFoodBudget(String(trip.bundleExpenses?.foodBudget ?? 0));
    setLocalTransport(String(trip.bundleExpenses?.localTransport ?? 0));
    setOtherExpenses(String(trip.bundleExpenses?.otherExpenses ?? 0));
  }, [trip.id, trip.bundleExpenses]);

  const linkedBookings = bookings.filter(
    (b) => b.tripId === trip.id && b.reservationStatus !== 'cancelled'
  );
  const alreadyInItinerary = new Set(
    trip.itinerary.flatMap((d) => d.activities.map((a) => a.linkedBookingId).filter(Boolean))
  );
  const breakdown = calculateTripBudget(trip, bookings);
  const completed = isTripCompleted(trip.endDate, trip.status);

  const toggleDay = (dayNumber: number) => {
    setExpandedDays((prev) =>
      prev.includes(dayNumber) ? prev.filter((n) => n !== dayNumber) : [...prev, dayNumber]
    );
  };

  const openAddActivity = (dayNumber: number) => {
    setActForm({
      time: '10:00',
      title: '',
      location: trip.destination,
      category: 'Sightseeing',
      estimatedCost: '0',
      notes: '',
    });
    setActError('');
    setActivityModal({ dayNumber });
  };

  const openEditActivity = (dayNumber: number, activity: ItineraryActivity) => {
    setActForm({
      time: activity.time || '10:00',
      title: activity.title,
      location: activity.location,
      category: activity.category,
      estimatedCost: String(activity.estimatedCost ?? 0),
      notes: activity.notes || '',
    });
    setActError('');
    setActivityModal({ dayNumber, editing: activity });
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activityModal) return;
    if (!actForm.title.trim()) {
      setActError('Enter an activity title.');
      return;
    }
    const cost = Math.max(0, Number(actForm.estimatedCost) || 0);
    if (activityModal.editing) {
      await onUpdateActivity(trip.id, activityModal.dayNumber, {
        ...activityModal.editing,
        time: actForm.time,
        title: actForm.title.trim(),
        location: actForm.location.trim() || trip.destination,
        category: actForm.category,
        estimatedCost: Math.round(cost),
        notes: actForm.notes.trim(),
      });
      onNotify('Activity updated and saved offline.');
    } else {
      await onAddActivity(trip.id, activityModal.dayNumber, {
        time: actForm.time,
        title: actForm.title.trim(),
        location: actForm.location.trim() || trip.destination,
        category: actForm.category,
        estimatedCost: Math.round(cost),
        notes: actForm.notes.trim(),
        completed: false,
      });
      setExpandedDays((prev) =>
        prev.includes(activityModal.dayNumber) ? prev : [...prev, activityModal.dayNumber]
      );
      onNotify(`Added activity to Day ${activityModal.dayNumber}.`);
    }
    setActivityModal(null);
  };

  const handleSaveBundle = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateBundleExpenses(trip.id, {
      foodBudget: Math.max(0, Math.round(Number(foodBudget) || 0)),
      localTransport: Math.max(0, Math.round(Number(localTransport) || 0)),
      otherExpenses: Math.max(0, Math.round(Number(otherExpenses) || 0)),
    });
    setBundleSavedFlash(true);
    setTimeout(() => setBundleSavedFlash(false), 1800);
    onNotify('Trip bundle budget updated.');
  };

  const handleExplicitSave = async () => {
    await onUpdateTrip({ ...trip, updatedAt: new Date().toISOString() });
    onNotify('Itinerary saved to IndexedDB for offline access.');
  };

  const handleToggleCompleted = async () => {
    const nextStatus = completed ? 'upcoming' : 'completed';
    await onUpdateTrip({ ...trip, status: nextStatus });
    onNotify(nextStatus === 'completed' ? 'Trip marked as completed.' : 'Trip moved to upcoming.');
  };

  return (
    <div className="space-y-6 animate-view-in">
      <div className="hidden md:block">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4A636C] hover:text-[#18323B] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All trips</span>
        </button>
      </div>

      {/* Trip Header */}
      <div className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-[#5E7680]">
            <span className={completed ? 'text-[#4A636C] font-medium' : 'text-[#087F8C] font-medium'}>
              {completed ? 'Completed trip' : 'Upcoming trip'}
            </span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{formatDateRange(trip.startDate, trip.endDate)}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="tabular-nums">
              {breakdown.days} {breakdown.days === 1 ? 'day' : 'days'}
            </span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="tabular-nums">
              {trip.travellers} {trip.travellers === 1 ? 'traveller' : 'travellers'}
            </span>
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-[#18323B]">
            {trip.title}
          </h1>
          <p className="mt-1 text-sm text-[#4A636C]">
            {trip.startLocation} to {trip.destination}
            {trip.mood ? ` · ${trip.mood} pace` : ''}
          </p>
          {trip.notes && <p className="mt-2 text-sm text-[#5E7680] max-w-2xl">{trip.notes}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleToggleCompleted()}
            className="min-h-[42px] px-4 rounded-xl border border-[#18323B]/15 text-sm font-medium text-[#18323B] hover:bg-[#FAF9F4] whitespace-nowrap cursor-pointer"
          >
            {completed ? 'Move to upcoming' : 'Mark completed'}
          </button>
          <button
            type="button"
            onClick={() => void handleExplicitSave()}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] whitespace-nowrap cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save itinerary</span>
          </button>
        </div>
      </div>

      {/* Main Responsive Split: Itinerary + Budget & Booking Bundle */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-[#18323B]">Daily itinerary</h2>
            <button
              type="button"
              onClick={async () => {
                const nextNum =
                  trip.itinerary.length > 0
                    ? Math.max(...trip.itinerary.map((d) => d.dayNumber)) + 1
                    : 1;
                await onAddDay(trip.id);
                setExpandedDays((prev) => [...prev, nextNum]);
                onNotify(`Added Day ${nextNum} to itinerary.`);
              }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#087F8C] hover:text-[#06636E] min-h-[40px] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add day</span>
            </button>
          </div>

          {trip.itinerary.map((day) => {
            const isOpen = expandedDays.includes(day.dayNumber);
            const dayLabel = getDayDateLabel(trip.startDate, day.dayNumber - 1);
            const daySubtotal = day.activities.reduce(
              (sum, act) => sum + (Number(act.estimatedCost) || 0),
              0
            );

            return (
              <section
                key={day.dayNumber}
                className="bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden"
              >
                <div className="flex items-center justify-between gap-3 px-5 py-4">
                  <button
                    type="button"
                    onClick={() => toggleDay(day.dayNumber)}
                    aria-expanded={isOpen}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer min-h-[40px]"
                  >
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#5E7680] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#5E7680] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs text-[#5E7680]">
                        Day {day.dayNumber}
                        {dayLabel ? ` · ${dayLabel}` : ''}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {day.activities.length}{' '}
                          {day.activities.length === 1 ? 'stop' : 'stops'}
                        </span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatINR(daySubtotal)}</span>
                      </p>
                      <h3 className="font-display text-base font-semibold text-[#18323B] truncate">
                        {day.title}
                      </h3>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openAddActivity(day.dayNumber)}
                    className="inline-flex items-center gap-1 px-3 py-2 min-h-[38px] rounded-xl bg-[#DDF3ED] text-[#06636E] text-xs font-semibold hover:bg-[#087F8C] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add stop</span>
                  </button>
                </div>

                {isOpen && (
                  <div className="border-t border-[#18323B]/8 px-5 py-2">
                    {day.activities.length === 0 ? (
                      <div className="py-6 text-center text-sm text-[#5E7680]">
                        No activities scheduled for Day {day.dayNumber}. Add a stop or attach a booking from the bundle panel.
                      </div>
                    ) : (
                      <ol className="divide-y divide-[#18323B]/8">
                        {day.activities.map((activity, idx) => (
                          <li key={activity.id} className="py-3.5 flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateActivity(trip.id, day.dayNumber, {
                                  ...activity,
                                  completed: !activity.completed,
                                })
                              }
                              aria-label={
                                activity.completed
                                  ? `Mark ${activity.title} incomplete`
                                  : `Mark ${activity.title} complete`
                              }
                              className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                                activity.completed
                                  ? 'bg-[#087F8C] border-[#087F8C] text-white'
                                  : 'border-[#18323B]/25 bg-white'
                              }`}
                            >
                              {activity.completed && <Check className="w-3.5 h-3.5" />}
                            </button>

                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <p
                                  className={`text-sm font-semibold ${
                                    activity.completed
                                      ? 'line-through text-[#5E7680]'
                                      : 'text-[#18323B]'
                                  }`}
                                >
                                  <span className="tabular-nums text-[#087F8C] mr-2">
                                    {activity.time}
                                  </span>
                                  {activity.title}
                                </p>
                                <span className="text-xs font-semibold text-[#18323B] tabular-nums whitespace-nowrap">
                                  {activity.estimatedCost > 0
                                    ? formatINR(activity.estimatedCost)
                                    : 'Free'}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-[#5E7680]">
                                {activity.location} · {activity.category}
                                {activity.linkedBookingId ? ' · Included via linked booking' : ''}
                              </p>
                              {activity.notes && (
                                <p className="mt-1 text-xs text-[#4A636C] leading-relaxed">
                                  {activity.notes}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  void onReorderActivity(trip.id, day.dayNumber, idx, 'up')
                                }
                                aria-label="Move activity up"
                                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#5E7680] hover:bg-[#FAF9F4] hover:text-[#18323B] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === day.activities.length - 1}
                                onClick={() =>
                                  void onReorderActivity(trip.id, day.dayNumber, idx, 'down')
                                }
                                aria-label="Move activity down"
                                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#5E7680] hover:bg-[#FAF9F4] hover:text-[#18323B] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditActivity(day.dayNumber, activity)}
                                aria-label={`Edit ${activity.title}`}
                                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#5E7680] hover:bg-[#FAF9F4] hover:text-[#18323B] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteActivity(trip.id, day.dayNumber, activity.id);
                                  onNotify('Activity removed.');
                                }}
                                aria-label={`Delete ${activity.title}`}
                                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#5E7680] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Side-by-side Budget & Smart Trip Booking Bundle */}
        <aside className="lg:col-span-5 xl:col-span-4 space-y-5">
          <BudgetCard breakdown={breakdown} travellers={trip.travellers} />

          <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#18323B]">
                  Smart booking bundle
                </h2>
                <p className="text-xs text-[#5E7680] mt-0.5">
                  Organize transport, stays, activities, and daily food/extra allocations together.
                </p>
              </div>
              <Ticket className="w-5 h-5 text-[#087F8C] shrink-0 mt-0.5" />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'bus', label: '+ Bus' },
                  { id: 'train', label: '+ Train' },
                  { id: 'flight', label: '+ Flight' },
                  { id: 'hotel', label: '+ Hotel' },
                  { id: 'activity', label: '+ Activity' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenBookingsForTrip(item.id, trip.destination, trip.id)}
                  className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#FAF9F4] text-xs font-medium text-[#18323B] hover:bg-[#DDF3ED] hover:text-[#06636E] transition-colors whitespace-nowrap cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {linkedBookings.length === 0 ? (
              <p className="text-xs text-[#5E7680] py-2">
                No bookings linked to this trip yet. Pick any category above to attach a sample draft or external booking reference.
              </p>
            ) : (
              <ul className="divide-y divide-[#18323B]/8">
                {linkedBookings.map((booking) => {
                  const inPlan = alreadyInItinerary.has(booking.id);
                  return (
                    <li key={booking.id} className="py-3 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs text-[#5E7680] capitalize">
                            {booking.type} · {booking.recordKind === 'demo-draft' ? 'Demo draft' : 'Manual record'} ·{' '}
                            {formatShortDate(booking.travelDate)}
                          </p>
                          <p className="text-sm font-semibold text-[#18323B] truncate">
                            {booking.title}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-[#18323B] tabular-nums shrink-0">
                          {formatINR(booking.estimatedAmount)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        {!inPlan ? (
                          <button
                            type="button"
                            onClick={() => void onAddBookingToItinerary(booking, trip.id, 1)}
                            className="inline-flex items-center gap-1 font-medium text-[#087F8C] hover:underline cursor-pointer"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            <span>Add to Day 1</span>
                          </button>
                        ) : (
                          <span className="text-emerald-800">In itinerary</span>
                        )}
                        <button
                          type="button"
                          onClick={() => void onUnlinkBooking(booking.id)}
                          className="text-[#5E7680] hover:text-[#C4462E] cursor-pointer"
                        >
                          Unlink
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <form
              onSubmit={handleSaveBundle}
              className="pt-4 border-t border-[#18323B]/8 space-y-3"
            >
              <p className="text-xs font-semibold text-[#18323B]">Food & extra trip allowances</p>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label htmlFor="bundle-food" className="block text-[11px] text-[#5E7680] mb-1">
                    Food (₹)
                  </label>
                  <input
                    id="bundle-food"
                    type="number"
                    min={0}
                    value={foodBudget}
                    onChange={(e) => setFoodBudget(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-2.5 text-sm tabular-nums text-[#18323B]"
                  />
                </div>
                <div>
                  <label htmlFor="bundle-local" className="block text-[11px] text-[#5E7680] mb-1">
                    Local cab (₹)
                  </label>
                  <input
                    id="bundle-local"
                    type="number"
                    min={0}
                    value={localTransport}
                    onChange={(e) => setLocalTransport(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-2.5 text-sm tabular-nums text-[#18323B]"
                  />
                </div>
                <div>
                  <label htmlFor="bundle-other" className="block text-[11px] text-[#5E7680] mb-1">
                    Other (₹)
                  </label>
                  <input
                    id="bundle-other"
                    type="number"
                    min={0}
                    value={otherExpenses}
                    onChange={(e) => setOtherExpenses(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-2.5 text-sm tabular-nums text-[#18323B]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full min-h-[40px] rounded-xl bg-[#DDF3ED] text-[#06636E] text-xs font-semibold hover:bg-[#087F8C] hover:text-white transition-colors cursor-pointer"
              >
                {bundleSavedFlash ? 'Updated!' : 'Update bundle allowances'}
              </button>
            </form>
          </section>
        </aside>
      </div>

      {/* Add / Edit Activity Modal */}
      {activityModal && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#18323B]/45 backdrop-blur-xs md:p-6"
          onClick={() => setActivityModal(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="activity-modal-title"
        >
          <div
            className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 id="activity-modal-title" className="font-display text-lg font-semibold text-[#18323B]">
                {activityModal.editing
                  ? `Edit Day ${activityModal.dayNumber} activity`
                  : `Add stop to Day ${activityModal.dayNumber}`}
              </h2>
              <button
                type="button"
                onClick={() => setActivityModal(null)}
                aria-label="Close activity modal"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#4A636C] hover:bg-[#FAF9F4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveActivity} className="space-y-3.5" noValidate>
              <div>
                <label htmlFor="act-title" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Activity name
                </label>
                <input
                  id="act-title"
                  type="text"
                  required
                  value={actForm.title}
                  onChange={(e) => setActForm({ ...actForm, title: e.target.value })}
                  placeholder="e.g., Sunrise walk at Coaker’s Walk"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="act-time" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Time
                  </label>
                  <input
                    id="act-time"
                    type="time"
                    value={actForm.time}
                    onChange={(e) => setActForm({ ...actForm, time: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                  />
                </div>
                <div>
                  <label htmlFor="act-cost" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Est. cost (INR)
                  </label>
                  <input
                    id="act-cost"
                    type="number"
                    min={0}
                    value={actForm.estimatedCost}
                    onChange={(e) => setActForm({ ...actForm, estimatedCost: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B] tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="act-loc" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Location
                  </label>
                  <input
                    id="act-loc"
                    type="text"
                    value={actForm.location}
                    onChange={(e) => setActForm({ ...actForm, location: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                  />
                </div>
                <div>
                  <label htmlFor="act-cat" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Category
                  </label>
                  <select
                    id="act-cat"
                    value={actForm.category}
                    onChange={(e) =>
                      setActForm({
                        ...actForm,
                        category: e.target.value as ItineraryActivity['category'],
                      })
                    }
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                  >
                    {ACTIVITY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="act-notes" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Notes (optional)
                </label>
                <textarea
                  id="act-notes"
                  rows={2}
                  value={actForm.notes}
                  onChange={(e) => setActForm({ ...actForm, notes: e.target.value })}
                  className="w-full rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] p-3 text-sm text-[#18323B]"
                />
              </div>

              {actError && <p className="text-xs text-[#C4462E]">{actError}</p>}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setActivityModal(null)}
                  className="min-h-[42px] px-4 rounded-xl text-sm font-medium text-[#4A636C] hover:bg-[#FAF9F4] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] cursor-pointer"
                >
                  {activityModal.editing ? 'Update stop' : 'Add stop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
