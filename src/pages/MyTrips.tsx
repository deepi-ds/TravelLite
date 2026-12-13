import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { TripCard } from '../components/TripCard';
import { TRAVEL_MOODS } from '../services/destinationService';
import type { Booking, Destination, TravelMood, Trip } from '../types';
import { estimateDestinationTripCost, formatINR } from '../utils/budgetCalculator';
import { addDaysISO, calculateDays, isTripCompleted } from '../utils/dateUtils';

interface MyTripsProps {
  trips: Trip[];
  bookings: Booking[];
  isOffline?: boolean;
  defaultCity: string;
  prefillDestination: Destination | null;
  onClearPrefill: () => void;
  onCreateTrip: (data: Omit<Trip, 'id' | 'itinerary' | 'updatedAt'>) => Promise<Trip>;
  onUpdateTrip: (trip: Trip) => Promise<Trip>;
  onDeleteTrip: (tripId: string) => Promise<void>;
  onOpenTrip: (tripId: string) => void;
}

interface TripFormState {
  title: string;
  destination: string;
  startLocation: string;
  startDate: string;
  endDate: string;
  travellers: string;
  budget: string;
  mood: TravelMood;
  notes: string;
}

const emptyForm = (defaultCity: string): TripFormState => ({
  title: '',
  destination: '',
  startLocation: defaultCity || '',
  startDate: addDaysISO(14),
  endDate: addDaysISO(15),
  travellers: '2',
  budget: '12000',
  mood: 'Peaceful',
  notes: '',
});

export const MyTrips: React.FC<MyTripsProps> = ({
  trips,
  bookings,
  isOffline = false,
  defaultCity,
  prefillDestination,
  onClearPrefill,
  onCreateTrip,
  onUpdateTrip,
  onDeleteTrip,
  onOpenTrip,
}) => {
  const [tab, setTab] = useState<'upcoming' | 'completed' | 'all'>('upcoming');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);
  const [deletingTrip, setDeletingTrip] = useState<Trip | null>(null);
  const [form, setForm] = useState<TripFormState>(() => emptyForm(defaultCity));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!prefillDestination) return;
    const shortName = prefillDestination.name.split('&')[0].split(',')[0].trim();
    const days = Math.max(1, prefillDestination.idealDays);
    const est = estimateDestinationTripCost(prefillDestination.estimatedCost, days, 2);
    setEditingTrip(null);
    setForm({
      title: `${shortName} Getaway`,
      destination: shortName,
      startLocation: defaultCity || '',
      startDate: addDaysISO(12),
      endDate: addDaysISO(12 + days - 1),
      travellers: '2',
      budget: String(est.total),
      mood: prefillDestination.moods[0] || 'Peaceful',
      notes: prefillDestination.description,
    });
    setError('');
    setModalOpen(true);
    onClearPrefill();
  }, [prefillDestination, defaultCity, onClearPrefill]);

  const upcoming = trips.filter((t) => !isTripCompleted(t.endDate, t.status));
  const completed = trips.filter((t) => isTripCompleted(t.endDate, t.status));
  const visible = tab === 'upcoming' ? upcoming : tab === 'completed' ? completed : trips;

  const previewDays = calculateDays(form.startDate, form.endDate);
  const previewTravellers = Math.max(1, Number(form.travellers) || 1);
  const previewEstimate = estimateDestinationTripCost(2400, previewDays, previewTravellers);

  const openCreate = () => {
    setEditingTrip(null);
    setForm(emptyForm(defaultCity));
    setError('');
    setModalOpen(true);
  };

  const openEdit = (trip: Trip) => {
    setEditingTrip(trip);
    setForm({
      title: trip.title,
      destination: trip.destination,
      startLocation: trip.startLocation,
      startDate: trip.startDate,
      endDate: trip.endDate,
      travellers: String(trip.travellers),
      budget: String(trip.budget),
      mood: trip.mood || 'Peaceful',
      notes: trip.notes || '',
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = form.title.trim();
    const destination = form.destination.trim();
    const startLocation = form.startLocation.trim();
    const travellers = Number(form.travellers);
    const budget = Number(form.budget);

    if (!title) return setError('Enter a trip name.');
    if (!destination) return setError('Enter a destination.');
    if (!startLocation) return setError('Enter a starting location.');
    if (!form.startDate || !form.endDate) return setError('Select both departure and return dates.');
    if (form.endDate < form.startDate) return setError('Return date must be on or after the departure date.');
    if (!Number.isFinite(travellers) || travellers < 1 || travellers > 30) {
      return setError('Enter between 1 and 30 travellers.');
    }
    if (!Number.isFinite(budget) || budget < 0) {
      return setError('Enter a valid total budget.');
    }

    setError('');
    setSubmitting(true);
    try {
      if (editingTrip) {
        await onUpdateTrip({
          ...editingTrip,
          title,
          destination,
          startLocation,
          startDate: form.startDate,
          endDate: form.endDate,
          travellers: Math.round(travellers),
          budget: Math.round(budget),
          mood: form.mood,
          notes: form.notes.trim(),
        });
        setModalOpen(false);
      } else {
        const created = await onCreateTrip({
          title,
          destination,
          startLocation,
          startDate: form.startDate,
          endDate: form.endDate,
          travellers: Math.round(travellers),
          budget: Math.round(budget),
          mood: form.mood,
          notes: form.notes.trim(),
          status: 'upcoming',
        });
        setModalOpen(false);
        onOpenTrip(created.id);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-view-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18323B]">
            My trips
          </h1>
          <p className="mt-1 text-sm text-[#4A636C]">
            Build day-by-day itineraries, attach bookings, and monitor expenses — all stored locally for offline use.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New trip</span>
        </button>
      </div>

      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#18323B]/8" role="tablist">
        {(
          [
            { id: 'upcoming', label: `Upcoming (${upcoming.length})` },
            { id: 'completed', label: `Completed (${completed.length})` },
            { id: 'all', label: `All (${trips.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
              tab === item.id
                ? 'bg-[#DDF3ED] text-[#06636E]'
                : 'text-[#5E7680] hover:text-[#18323B]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#18323B]/8 p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-[#18323B]">
            No {tab === 'all' ? '' : tab} trips yet
          </h2>
          <p className="mt-1 text-sm text-[#4A636C]">
            Create a trip with departure dates, budget, and traveller count to unlock your smart itinerary and booking bundle.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-medium hover:bg-[#06636E] cursor-pointer"
          >
            Create a trip
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visible.map((trip) => (
            <TripCard
              key={trip.id}
              trip={trip}
              bookings={bookings}
              isOffline={isOffline}
              onOpen={onOpenTrip}
              onEdit={openEdit}
              onDelete={setDeletingTrip}
            />
          ))}
        </div>
      )}

      {/* Create / Edit Trip Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#18323B]/45 backdrop-blur-xs md:p-6"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="trip-form-heading"
        >
          <div
            className="w-full md:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl md:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 id="trip-form-heading" className="font-display text-xl font-semibold text-[#18323B]">
                {editingTrip ? 'Edit trip' : 'Create new trip'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close trip form"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#4A636C] hover:bg-[#FAF9F4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="trip-title" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Trip name
                </label>
                <input
                  id="trip-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Monsoon Valparai Retreat"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="trip-origin" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Starting location
                  </label>
                  <input
                    id="trip-origin"
                    type="text"
                    required
                    value={form.startLocation}
                    onChange={(e) => setForm({ ...form, startLocation: e.target.value })}
                    placeholder="e.g., Bengaluru, Chennai"
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                  />
                </div>
                <div>
                  <label htmlFor="trip-dest" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Destination
                  </label>
                  <input
                    id="trip-dest"
                    type="text"
                    required
                    value={form.destination}
                    onChange={(e) => setForm({ ...form, destination: e.target.value })}
                    placeholder="Kodaikanal"
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="trip-start" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Departure date
                  </label>
                  <input
                    id="trip-start"
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        startDate: e.target.value,
                        endDate: prev.endDate < e.target.value ? e.target.value : prev.endDate,
                      }))
                    }
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                  />
                </div>
                <div>
                  <label htmlFor="trip-end" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Return date
                  </label>
                  <input
                    id="trip-end"
                    type="date"
                    required
                    min={form.startDate}
                    value={form.endDate}
                    onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label htmlFor="trip-travellers" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Travellers
                  </label>
                  <input
                    id="trip-travellers"
                    type="number"
                    min={1}
                    max={30}
                    value={form.travellers}
                    onChange={(e) => setForm({ ...form, travellers: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="trip-budget" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Total budget (INR)
                  </label>
                  <input
                    id="trip-budget"
                    type="number"
                    min={0}
                    step={500}
                    value={form.budget}
                    onChange={(e) => setForm({ ...form, budget: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B] tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="trip-mood" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Travel mood
                  </label>
                  <select
                    id="trip-mood"
                    value={form.mood}
                    onChange={(e) => setForm({ ...form, mood: e.target.value as TravelMood })}
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                  >
                    {TRAVEL_MOODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl bg-[#DDF3ED]/55 px-4 py-3 text-xs text-[#18323B] flex flex-wrap items-center justify-between gap-2">
                <span className="tabular-nums">
                  Auto duration: <strong>{previewDays} {previewDays === 1 ? 'day' : 'days'}</strong> · Typical est.{' '}
                  <strong>{formatINR(previewEstimate.total)}</strong> for {previewTravellers}
                </span>
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, budget: String(previewEstimate.total) }))}
                  className="font-semibold text-[#06636E] hover:underline cursor-pointer"
                >
                  Use estimate
                </button>
              </div>

              <div>
                <label htmlFor="trip-notes" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Notes (optional)
                </label>
                <textarea
                  id="trip-notes"
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Packing reminders, transit timings, or must-try dishes..."
                  className="w-full rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] p-3 text-sm text-[#18323B]"
                />
              </div>

              {error && <p className="text-sm text-[#C4462E]">{error}</p>}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-[#4A636C] hover:bg-[#FAF9F4] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] px-6 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] disabled:opacity-60 cursor-pointer"
                >
                  {editingTrip ? 'Save changes' : 'Create trip'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deletingTrip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18323B]/45 backdrop-blur-xs p-4"
          onClick={() => setDeletingTrip(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-trip-heading"
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="delete-trip-heading" className="font-display text-lg font-semibold text-[#18323B]">
              Delete “{deletingTrip.title}”?
            </h2>
            <p className="mt-2 text-sm text-[#4A636C]">
              This permanently removes the trip and its daily itinerary from local device storage.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingTrip(null)}
                className="min-h-[42px] px-4 rounded-xl text-sm font-medium text-[#4A636C] hover:bg-[#FAF9F4] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = deletingTrip.id;
                  setDeletingTrip(null);
                  await onDeleteTrip(id);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#C4462E] text-white text-sm font-semibold hover:bg-red-800 cursor-pointer"
              >
                Delete trip
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
