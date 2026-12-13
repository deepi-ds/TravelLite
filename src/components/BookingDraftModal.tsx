import React, { useEffect, useState } from 'react';
import { ExternalLink, Info, X } from 'lucide-react';
import { isSafeHttpUrl } from '../services/mapService';
import type { Booking, PaymentStatus, SavedBookingType, Trip } from '../types';
import { formatINR } from '../utils/budgetCalculator';
import { addDaysISO } from '../utils/dateUtils';

export interface BookingDraftSeed {
  type: SavedBookingType;
  recordKind: 'demo-draft' | 'manual-external';
  title: string;
  subtitle: string;
  provider: string;
  providerUrl: string;
  origin?: string;
  destination: string;
  travelDate: string;
  returnDate?: string;
  departureTime?: string;
  arrivalTime?: string;
  passengers: number;
  seatOrRoomInfo?: string;
  estimatedAmount: number;
  supportsSeatPreview?: boolean;
  sampleOccupiedSeats?: string[];
  unitPrice?: number;
}

interface BookingDraftModalProps {
  seed: BookingDraftSeed | null;
  defaultPassengerName: string;
  defaultTripId?: string;
  trips: Trip[];
  isOffline: boolean;
  onClose: () => void;
  onSave: (
    booking: Omit<Booking, 'id' | 'createdAt'>,
    addToItinerary: boolean,
    dayNumber: number
  ) => Promise<void>;
}

const LOWER_SEATS = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8'];
const UPPER_SEATS = ['U1', 'U2', 'U3', 'U4', 'U5', 'U6', 'U7', 'U8'];

function makeDemoCode(type: SavedBookingType, isManual: boolean): string {
  const prefix = isManual ? 'EXT' : 'DEMO';
  const kind = type.slice(0, 3).toUpperCase();
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${kind}-${digits}`;
}

export const BookingDraftModal: React.FC<BookingDraftModalProps> = ({
  seed,
  defaultPassengerName,
  defaultTripId,
  trips,
  isOffline,
  onClose,
  onSave,
}) => {
  const isManual = seed?.recordKind === 'manual-external';
  const [type, setType] = useState<SavedBookingType>('bus');
  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('');
  const [providerUrl, setProviderUrl] = useState('https://');
  const [referenceCode, setReferenceCode] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [travelDate, setTravelDate] = useState(addDaysISO(7));
  const [returnDate, setReturnDate] = useState('');
  const [departureTime, setDepartureTime] = useState('');
  const [passengers, setPassengers] = useState('1');
  const [passengerName, setPassengerName] = useState(defaultPassengerName);
  const [passengerContact, setPassengerContact] = useState('');
  const [amountInput, setAmountInput] = useState('0');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('demo-unpaid');
  const [tripId, setTripId] = useState<string>(defaultTripId || '');
  const [addToItinerary, setAddToItinerary] = useState<boolean>(Boolean(defaultTripId));
  const [dayNumber, setDayNumber] = useState<string>('1');
  const [selectedSeats, setSelectedSeats] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!seed) return;
    setType(seed.type);
    setTitle(seed.title);
    setProvider(seed.provider);
    setProviderUrl(seed.providerUrl);
    setReferenceCode(makeDemoCode(seed.type, seed.recordKind === 'manual-external'));
    setOrigin(seed.origin || '');
    setDestination(seed.destination);
    setTravelDate(seed.travelDate || addDaysISO(7));
    setReturnDate(seed.returnDate || '');
    setDepartureTime(seed.departureTime || '');
    setPassengers(String(Math.max(1, seed.passengers || 1)));
    setPassengerName(defaultPassengerName);
    setPassengerContact('');
    setAmountInput(String(Math.round(seed.estimatedAmount || 0)));
    setPaymentStatus(seed.recordKind === 'manual-external' ? 'recorded-paid' : 'demo-unpaid');
    const matchedTrip =
      defaultTripId ||
      trips.find((t) =>
        seed.destination.toLowerCase().includes(t.destination.toLowerCase()) ||
        t.destination.toLowerCase().includes(seed.destination.toLowerCase())
      )?.id ||
      '';
    setTripId(matchedTrip);
    setAddToItinerary(Boolean(matchedTrip));
    setDayNumber('1');
    setSelectedSeats([]);
    setNotes('');
    setError('');
  }, [seed, defaultPassengerName, defaultTripId, trips]);

  if (!seed) return null;

  const occupied = new Set(seed.sampleOccupiedSeats || []);
  const passengerCount = Math.max(1, Number(passengers) || 1);
  const computedAmount =
    seed.supportsSeatPreview && seed.unitPrice && selectedSeats.length > 0
      ? seed.unitPrice * selectedSeats.length
      : Math.max(0, Math.round(Number(amountInput) || 0));

  const toggleSeat = (code: string) => {
    if (occupied.has(code)) return;
    setSelectedSeats((prev) => {
      if (prev.includes(code)) return prev.filter((s) => s !== code);
      if (prev.length >= passengerCount) {
        return [...prev.slice(1), code];
      }
      return [...prev, code];
    });
  };

  const selectedTrip = trips.find((t) => t.id === tripId);
  const maxDays = Math.max(1, selectedTrip?.itinerary.length || 1);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('Enter a booking title or operator name.');
    if (!destination.trim()) return setError('Enter a destination.');
    if (!travelDate) return setError('Select a travel date.');
    if (!passengerName.trim()) return setError('Enter the primary passenger or guest name.');
    if (seed.supportsSeatPreview && selectedSeats.length > 0 && selectedSeats.length !== passengerCount) {
      return setError(
        `Select ${passengerCount} preview ${passengerCount === 1 ? 'seat' : 'seats'} or clear seat selection.`
      );
    }

    const cleanUrl = isSafeHttpUrl(providerUrl.trim()) ? providerUrl.trim() : '';
    const seatInfo =
      seed.supportsSeatPreview && selectedSeats.length > 0
        ? `Sample preview seats: ${selectedSeats.join(', ')}`
        : seed.seatOrRoomInfo;

    await onSave(
      {
        type,
        recordKind: seed.recordKind,
        title: title.trim(),
        subtitle:
          seed.recordKind === 'demo-draft'
            ? `${seed.subtitle || 'Sample draft'} · Not a confirmed ticket`
            : `${seed.subtitle || 'Manually entered external reservation'}`,
        provider: provider.trim() || 'External provider',
        providerUrl: cleanUrl,
        referenceCode: referenceCode.trim() || makeDemoCode(type, isManual),
        origin: origin.trim() || undefined,
        destination: destination.trim(),
        travelDate,
        returnDate: returnDate || undefined,
        departureTime: departureTime || undefined,
        arrivalTime: seed.arrivalTime,
        passengers: passengerCount,
        seatOrRoomInfo: seatInfo,
        passengerName: passengerName.trim(),
        passengerContact: passengerContact.trim() || undefined,
        estimatedAmount: computedAmount,
        reservationStatus: 'upcoming',
        paymentStatus,
        tripId: tripId || undefined,
        notes: notes.trim() || undefined,
      },
      Boolean(tripId && addToItinerary),
      Math.min(maxDays, Math.max(1, Number(dayNumber) || 1))
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#18323B]/50 backdrop-blur-xs md:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-heading"
    >
      <div
        className="w-full md:max-w-xl max-h-[92dvh] overflow-y-auto rounded-t-3xl md:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <p className="text-xs text-[#087F8C] font-medium">
              {isManual ? 'Manual external booking record' : 'Save sample booking draft'}
            </p>
            <h2 id="booking-modal-heading" className="font-display text-xl font-semibold text-[#18323B]">
              {isManual ? 'Record a reservation you booked' : seed.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#4A636C] hover:bg-[#FAF9F4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4 rounded-xl bg-[#DDF3ED]/60 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#18323B]">
          <Info className="w-4 h-4 text-[#087F8C] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {isManual
              ? 'Save your PNR or booking reference locally for offline access and trip budgeting. Do not enter payment card numbers.'
              : 'No payment is processed and no live ticket is issued here. Saving keeps a clearly labelled demo draft in My Bookings alongside the partner link to complete booking directly.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Optional interactive bus seat layout preview */}
          {seed.supportsSeatPreview && (
            <div className="rounded-xl bg-[#FAF9F4] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#18323B]">
                  Sample seat layout preview (select up to {passengerCount})
                </span>
                <span className="text-[#5E7680]">Not live seat inventory</span>
              </div>
              <div className="space-y-2">
                {[
                  { label: 'Lower deck', seats: LOWER_SEATS },
                  { label: 'Upper deck', seats: UPPER_SEATS },
                ].map((deck) => (
                  <div key={deck.label}>
                    <p className="text-[11px] text-[#5E7680] mb-1">{deck.label}</p>
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                      {deck.seats.map((code) => {
                        const taken = occupied.has(code);
                        const chosen = selectedSeats.includes(code);
                        return (
                          <button
                            key={code}
                            type="button"
                            disabled={taken}
                            onClick={() => toggleSeat(code)}
                            aria-pressed={chosen}
                            className={`min-h-[36px] rounded-lg text-xs font-medium tabular-nums border transition-colors ${
                              taken
                                ? 'bg-[#18323B]/10 border-transparent text-[#5E7680]/60 cursor-not-allowed line-through'
                                : chosen
                                  ? 'bg-[#087F8C] border-[#087F8C] text-white cursor-pointer'
                                  : 'bg-white border-[#18323B]/15 text-[#18323B] hover:border-[#087F8C] cursor-pointer'
                            }`}
                          >
                            {code}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[#5E7680]">
                {selectedSeats.length > 0
                  ? `Selected preview seats: ${selectedSeats.join(', ')}`
                  : 'Optional: tap available white seats to record your preferred deck position.'}
              </p>
            </div>
          )}

          {isManual && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="bk-type" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Category
                </label>
                <select
                  id="bk-type"
                  value={type}
                  onChange={(e) => setType(e.target.value as SavedBookingType)}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                >
                  <option value="bus">Bus</option>
                  <option value="train">Train</option>
                  <option value="flight">Flight</option>
                  <option value="hotel">Hotel</option>
                  <option value="activity">Activity</option>
                </select>
              </div>
              <div>
                <label htmlFor="bk-ref" className="block text-xs font-medium text-[#4A636C] mb-1">
                  PNR / booking reference
                </label>
                <input
                  id="bk-ref"
                  type="text"
                  value={referenceCode}
                  onChange={(e) => setReferenceCode(e.target.value)}
                  placeholder="e.g., 4521890312"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B] tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="bk-title" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Operator, train, flight, hotel, or tour name
                </label>
                <input
                  id="bk-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Pandian Express 12637 (3A)"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="bk-origin" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Origin (optional)
                </label>
                <input
                  id="bk-origin"
                  type="text"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  placeholder="e.g., Bengaluru, Chennai Egmore"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="bk-dest" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Destination
                </label>
                <input
                  id="bk-dest"
                  type="text"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="Kodaikanal Road"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="bk-provider" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Booking provider
                </label>
                <input
                  id="bk-provider"
                  type="text"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  placeholder="IRCTC, IndiGo, Booking.com..."
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="bk-url" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Provider website (optional)
                </label>
                <input
                  id="bk-url"
                  type="url"
                  value={providerUrl}
                  onChange={(e) => setProviderUrl(e.target.value)}
                  placeholder="https://www.irctc.co.in/"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="bk-pname" className="block text-xs font-medium text-[#4A636C] mb-1">
                Primary traveller / guest name
              </label>
              <input
                id="bk-pname"
                type="text"
                required
                value={passengerName}
                onChange={(e) => setPassengerName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
              />
            </div>
            <div>
              <label htmlFor="bk-pcontact" className="block text-xs font-medium text-[#4A636C] mb-1">
                Contact phone or email (optional)
              </label>
              <input
                id="bk-pcontact"
                type="text"
                value={passengerContact}
                onChange={(e) => setPassengerContact(e.target.value)}
                placeholder="+91 98400 00000"
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
              />
            </div>
            <div>
              <label htmlFor="bk-date" className="block text-xs font-medium text-[#4A636C] mb-1">
                Travel / check-in date
              </label>
              <input
                id="bk-date"
                type="date"
                required
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="bk-pax" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Travellers
                </label>
                <input
                  id="bk-pax"
                  type="number"
                  min={1}
                  max={12}
                  value={passengers}
                  onChange={(e) => setPassengers(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm tabular-nums text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="bk-amt" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Est. total (₹)
                </label>
                <input
                  id="bk-amt"
                  type="number"
                  min={0}
                  value={
                    seed.supportsSeatPreview && seed.unitPrice && selectedSeats.length > 0
                      ? String(computedAmount)
                      : amountInput
                  }
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm tabular-nums text-[#18323B]"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="bk-trip" className="block text-xs font-medium text-[#4A636C] mb-1">
                Link to trip budget bundle
              </label>
              <select
                id="bk-trip"
                value={tripId}
                onChange={(e) => {
                  setTripId(e.target.value);
                  setAddToItinerary(Boolean(e.target.value));
                }}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
              >
                <option value="">Keep standalone in My Bookings</option>
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.destination})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bk-pay" className="block text-xs font-medium text-[#4A636C] mb-1">
                Payment record status
              </label>
              <select
                id="bk-pay"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
              >
                <option value="demo-unpaid">Demo draft — not paid</option>
                <option value="pending-external">Pending on partner site</option>
                {isManual && <option value="recorded-paid">Paid directly with provider</option>}
              </select>
            </div>
          </div>

          {tripId && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAF9F4] px-3.5 py-2.5 text-xs">
              <label className="inline-flex items-center gap-2 text-[#18323B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={addToItinerary}
                  onChange={(e) => setAddToItinerary(e.target.checked)}
                  className="w-4 h-4 accent-[#087F8C]"
                />
                <span>Also add this entry to the trip itinerary</span>
              </label>
              {addToItinerary && (
                <select
                  value={dayNumber}
                  onChange={(e) => setDayNumber(e.target.value)}
                  aria-label="Choose itinerary day"
                  className="rounded-lg border border-[#18323B]/15 bg-white px-2.5 py-1 text-xs text-[#18323B]"
                >
                  {Array.from({ length: maxDays }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      Day {d}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div>
            <label htmlFor="bk-notes" className="block text-xs font-medium text-[#4A636C] mb-1">
              Notes (boarding gate, baggage, coach, or check-in tip)
            </label>
            <input
              id="bk-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
            />
          </div>

          {error && <p className="text-xs text-[#C4462E]">{error}</p>}

          <div className="pt-3 border-t border-[#18323B]/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#5E7680]">
              Estimated figure:{' '}
              <strong className="text-base text-[#18323B] tabular-nums">
                {formatINR(computedAmount)}
              </strong>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {!isManual && !isOffline && isSafeHttpUrl(seed.providerUrl) && (
                <a
                  href={seed.providerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-[#18323B]/15 text-xs font-semibold text-[#18323B] hover:bg-[#FAF9F4] whitespace-nowrap"
                >
                  <span>Visit {seed.provider}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] whitespace-nowrap cursor-pointer"
              >
                {isManual ? 'Save manual record' : 'Save demo draft'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
