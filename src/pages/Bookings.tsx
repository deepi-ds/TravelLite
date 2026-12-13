import React, { useMemo, useState } from 'react';
import {
  Building2,
  Bus,
  CalendarPlus,
  Compass,
  ExternalLink,
  Info,
  Plane,
  Plus,
  Star,
  Ticket,
  TrainFront,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { BookingDraftModal, type BookingDraftSeed } from '../components/BookingDraftModal';
import { DestinationArtwork } from '../components/DestinationArtwork';
import {
  SAMPLE_ACTIVITIES,
  SAMPLE_BUSES,
  SAMPLE_FLIGHTS,
  SAMPLE_HOTELS,
  SAMPLE_TRAINS,
} from '../data/sampleTrips';
import { isSafeHttpUrl } from '../services/mapService';
import type {
  ActivityOption,
  Booking,
  BookingCategory,
  BusOption,
  ReservationStatus,
  Trip,
} from '../types';
import { formatINR, parseDepartureHour } from '../utils/budgetCalculator';
import { addDaysISO, calculateNights, formatShortDate } from '../utils/dateUtils';

interface BookingsProps {
  initialCategory?: BookingCategory;
  initialDestination?: string;
  initialTripId?: string;
  defaultCity: string;
  defaultPassengerName: string;
  trips: Trip[];
  bookings: Booking[];
  isOffline: boolean;
  onAddBooking: (
    booking: Omit<Booking, 'id' | 'createdAt'>,
    addToItinerary: boolean,
    dayNumber: number
  ) => Promise<void>;
  onUpdateStatus: (id: string, status: ReservationStatus) => Promise<void>;
  onLinkToTrip: (id: string, tripId: string | undefined) => Promise<void>;
  onAddExistingToItinerary: (booking: Booking, tripId: string, dayNumber: number) => Promise<void>;
  onDeleteBooking: (id: string) => Promise<void>;
}

const TABS: Array<{
  id: BookingCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'bus', label: 'Bus', icon: Bus },
  { id: 'train', label: 'Train', icon: TrainFront },
  { id: 'flight', label: 'Flight', icon: Plane },
  { id: 'hotel', label: 'Hotel', icon: Building2 },
  { id: 'activity', label: 'Activities', icon: Compass },
  { id: 'my-bookings', label: 'My Bookings', icon: Ticket },
];

const PAYMENT_LABEL: Record<Booking['paymentStatus'], string> = {
  'demo-unpaid': 'Demo draft · Not charged',
  'pending-external': 'Pending on provider site',
  'recorded-paid': 'Recorded paid externally',
};

const HOTEL_FACILITIES = ['Breakfast', 'Wi-Fi', 'Mountain View', 'AC', 'Parking'];

export const Bookings: React.FC<BookingsProps> = ({
  initialCategory = 'bus',
  initialDestination = '',
  initialTripId,
  defaultCity,
  defaultPassengerName,
  trips,
  bookings,
  isOffline,
  onAddBooking,
  onUpdateStatus,
  onLinkToTrip,
  onAddExistingToItinerary,
  onDeleteBooking,
}) => {
  const [activeTab, setActiveTab] = useState<BookingCategory>(initialCategory);
  const [draftSeed, setDraftSeed] = useState<BookingDraftSeed | null>(null);

  // Bus state
  const [busFrom, setBusFrom] = useState(defaultCity || '');
  const [busTo, setBusTo] = useState(initialDestination);
  const [busDate, setBusDate] = useState(addDaysISO(9));
  const [busPax, setBusPax] = useState(2);
  const [busTypeFilter, setBusTypeFilter] = useState<BusOption['busType'] | 'All'>('All');
  const [busMaxPrice, setBusMaxPrice] = useState(1500);
  const [busTimeBand, setBusTimeBand] = useState<'all' | 'morning' | 'afternoon' | 'night'>('all');

  // Train state
  const [trainFrom, setTrainFrom] = useState('');
  const [trainTo, setTrainTo] = useState(initialDestination);
  const [trainDate, setTrainDate] = useState(addDaysISO(9));
  const [trainPax, setTrainPax] = useState(2);
  const [trainClass, setTrainClass] = useState<'All' | '2S' | 'SL' | 'CC' | '3A' | '2A'>('All');

  // Flight state
  const [flightTripType, setFlightTripType] = useState<'one-way' | 'round-trip'>('one-way');
  const [flightFrom, setFlightFrom] = useState('');
  const [flightTo, setFlightTo] = useState('');
  const [flightDate, setFlightDate] = useState(addDaysISO(14));
  const [flightReturn, setFlightReturn] = useState(addDaysISO(17));
  const [flightPax, setFlightPax] = useState(1);
  const [flightCabin, setFlightCabin] = useState<'Economy' | 'Premium Economy' | 'Business'>('Economy');
  const [flightStops, setFlightStops] = useState<'all' | 'Non-stop'>('all');

  // Hotel state
  const [hotelCity, setHotelCity] = useState(initialDestination);
  const [checkIn, setCheckIn] = useState(addDaysISO(9));
  const [checkOut, setCheckOut] = useState(addDaysISO(10));
  const [rooms, setRooms] = useState(1);
  const [guests, setGuests] = useState(2);
  const [hotelMaxPrice, setHotelMaxPrice] = useState(6000);
  const [hotelMinRating, setHotelMinRating] = useState(0);
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([]);

  // Activities state
  const [actCity, setActCity] = useState(initialDestination);
  const [actDate, setActDate] = useState(addDaysISO(10));
  const [actPax, setActPax] = useState(2);
  const [actKind, setActKind] = useState<ActivityOption['kind'] | 'All'>('All');

  // My Bookings tab state
  const [historyFilter, setHistoryFilter] = useState<ReservationStatus | 'all'>('upcoming');

  const nights = calculateNights(checkIn, checkOut);

  const busResults = useMemo(() => {
    const f = busFrom.trim().toLowerCase();
    const t = busTo.trim().toLowerCase();
    return SAMPLE_BUSES.filter((b) => {
      if (f && !b.from.toLowerCase().includes(f)) return false;
      if (t && !b.to.toLowerCase().includes(t)) return false;
      if (busTypeFilter !== 'All' && b.busType !== busTypeFilter) return false;
      if (b.pricePerSeat > busMaxPrice) return false;
      const hour = parseDepartureHour(b.departure);
      if (busTimeBand === 'morning' && (hour < 5 || hour >= 12)) return false;
      if (busTimeBand === 'afternoon' && (hour < 12 || hour >= 17)) return false;
      if (busTimeBand === 'night' && hour >= 5 && hour < 17) return false;
      return true;
    });
  }, [busFrom, busTo, busTypeFilter, busMaxPrice, busTimeBand]);

  const trainResults = useMemo(() => {
    const f = trainFrom.trim().toLowerCase();
    const t = trainTo.trim().toLowerCase();
    return SAMPLE_TRAINS.filter((tr) => {
      if (
        f &&
        !tr.fromStation.toLowerCase().includes(f) &&
        !tr.fromCode.toLowerCase().includes(f)
      ) {
        return false;
      }
      if (
        t &&
        !tr.toStation.toLowerCase().includes(t) &&
        !tr.toCode.toLowerCase().includes(t)
      ) {
        return false;
      }
      if (trainClass !== 'All' && !tr.classes.some((c) => c.code === trainClass)) {
        return false;
      }
      return true;
    });
  }, [trainFrom, trainTo, trainClass]);

  const flightResults = useMemo(() => {
    const f = flightFrom.trim().toLowerCase();
    const t = flightTo.trim().toLowerCase();
    return SAMPLE_FLIGHTS.filter((fl) => {
      if (
        f &&
        !fl.fromAirport.toLowerCase().includes(f) &&
        !fl.fromCode.toLowerCase().includes(f)
      ) {
        return false;
      }
      if (
        t &&
        !fl.toAirport.toLowerCase().includes(t) &&
        !fl.toCode.toLowerCase().includes(t)
      ) {
        return false;
      }
      if (flightStops === 'Non-stop' && fl.stops !== 'Non-stop') return false;
      return true;
    });
  }, [flightFrom, flightTo, flightStops]);

  const hotelResults = useMemo(() => {
    const q = hotelCity.trim().toLowerCase();
    return SAMPLE_HOTELS.filter((h) => {
      if (q && !h.city.toLowerCase().includes(q) && !h.name.toLowerCase().includes(q)) {
        return false;
      }
      if (h.pricePerNight > hotelMaxPrice) return false;
      if (h.rating < hotelMinRating) return false;
      if (selectedFacilities.some((fac) => !h.facilities.includes(fac))) return false;
      return true;
    });
  }, [hotelCity, hotelMaxPrice, hotelMinRating, selectedFacilities]);

  const activityResults = useMemo(() => {
    const q = actCity.trim().toLowerCase();
    return SAMPLE_ACTIVITIES.filter((a) => {
      if (
        q &&
        !a.city.toLowerCase().includes(q) &&
        !a.title.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (actKind !== 'All' && a.kind !== actKind) return false;
      return true;
    });
  }, [actCity, actKind]);

  const filteredBookings = useMemo(() => {
    if (historyFilter === 'all') return bookings;
    return bookings.filter((b) => b.reservationStatus === historyFilter);
  }, [bookings, historyFilter]);

  const counts = {
    upcoming: bookings.filter((b) => b.reservationStatus === 'upcoming').length,
    completed: bookings.filter((b) => b.reservationStatus === 'completed').length,
    cancelled: bookings.filter((b) => b.reservationStatus === 'cancelled').length,
  };

  const openManualRecord = () => {
    setDraftSeed({
      type: activeTab === 'my-bookings' ? 'train' : activeTab,
      recordKind: 'manual-external',
      title: '',
      subtitle: 'Manually recorded reservation',
      provider: '',
      providerUrl: 'https://',
      destination: initialDestination || '',
      travelDate: addDaysISO(9),
      passengers: 1,
      estimatedAmount: 0,
    });
  };

  const linkedTripBanner = trips.find((t) => t.id === initialTripId);

  return (
    <div className="space-y-6 animate-view-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18323B]">
            Travel bookings
          </h1>
          <p className="mt-1 text-sm text-[#4A636C]">
            Compare sample fares across buses, trains, flights, hotels, and activities, jump to official partners, and save references inside your trip bundle.
          </p>
        </div>
        <button
          type="button"
          onClick={openManualRecord}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add manual booking</span>
        </button>
      </div>

      {/* Transparency banner */}
      <div className="rounded-2xl bg-[#DDF3ED]/65 border border-[#087F8C]/15 px-4 py-3 flex items-start gap-3 text-xs sm:text-sm text-[#18323B]">
        {isOffline ? (
          <WifiOff className="w-4 h-4 text-[#C4462E] shrink-0 mt-0.5" />
        ) : (
          <Info className="w-4 h-4 text-[#087F8C] shrink-0 mt-0.5" />
        )}
        <p className="leading-relaxed">
          {isOffline
            ? 'You are offline. External booking portals require internet access, while your saved reservations under My Bookings remain readable offline.'
            : 'Prototype partner mode: Search results use clearly labelled demonstration fares — no live booking API is connected, no card numbers are collected, and tickets are only confirmed directly on the linked official provider site.'}
          {linkedTripBanner ? ` Adding bookings for trip: ${linkedTripBanner.title}.` : ''}
        </p>
      </div>

      {/* Category Switcher */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        role="tablist"
        aria-label="Booking categories"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-sm font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#087F8C] border-[#087F8C] text-white'
                  : 'bg-white border-[#18323B]/10 text-[#4A636C] hover:text-[#18323B] hover:bg-[#DDF3ED]/40'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
              {id === 'my-bookings' && (
                <span className={`tabular-nums text-xs ${active ? 'text-[#DDF3ED]' : 'text-[#5E7680]'}`}>
                  ({bookings.length})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* BUS BOOKING */}
      {activeTab === 'bus' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-[#18323B]/8 p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label htmlFor="bus-from" className="block text-xs font-medium text-[#4A636C] mb-1">
                  From city
                </label>
                <input
                  id="bus-from"
                  type="text"
                  value={busFrom}
                  onChange={(e) => setBusFrom(e.target.value)}
                  placeholder="Any (e.g., Chennai, Bengaluru)"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="bus-to" className="block text-xs font-medium text-[#4A636C] mb-1">
                  To city
                </label>
                <input
                  id="bus-to"
                  type="text"
                  value={busTo}
                  onChange={(e) => setBusTo(e.target.value)}
                  placeholder="Any (e.g., Kodaikanal, Pondicherry)"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="bus-date" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Journey date
                </label>
                <input
                  id="bus-date"
                  type="date"
                  value={busDate}
                  onChange={(e) => setBusDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="bus-pax" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Passengers
                </label>
                <input
                  id="bus-pax"
                  type="number"
                  min={1}
                  max={8}
                  value={busPax}
                  onChange={(e) => setBusPax(Math.max(1, Math.min(8, Number(e.target.value) || 1)))}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm tabular-nums text-[#18323B]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#18323B]/8 grid grid-cols-1 md:grid-cols-3 gap-3 items-center text-xs">
              <div>
                <label htmlFor="bus-type" className="block text-[#5E7680] mb-1">
                  Bus type
                </label>
                <select
                  id="bus-type"
                  value={busTypeFilter}
                  onChange={(e) => setBusTypeFilter(e.target.value as typeof busTypeFilter)}
                  className="w-full min-h-[40px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-xs text-[#18323B]"
                >
                  <option value="All">All bus types</option>
                  <option value="AC Sleeper">AC Sleeper</option>
                  <option value="AC Seater">AC Seater</option>
                  <option value="Non-AC Sleeper">Non-AC Sleeper</option>
                  <option value="Ultra Deluxe">Ultra Deluxe</option>
                </select>
              </div>
              <div>
                <label htmlFor="bus-time" className="block text-[#5E7680] mb-1">
                  Departure time
                </label>
                <select
                  id="bus-time"
                  value={busTimeBand}
                  onChange={(e) => setBusTimeBand(e.target.value as typeof busTimeBand)}
                  className="w-full min-h-[40px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-xs text-[#18323B]"
                >
                  <option value="all">Any departure time</option>
                  <option value="morning">Morning (05:00 – 12:00)</option>
                  <option value="afternoon">Afternoon (12:00 – 17:00)</option>
                  <option value="night">Evening / Night (17:00 – 05:00)</option>
                </select>
              </div>
              <div>
                <label htmlFor="bus-price" className="flex justify-between text-[#5E7680] mb-1">
                  <span>Max sample fare / seat</span>
                  <span className="font-semibold text-[#18323B] tabular-nums">
                    {formatINR(busMaxPrice)}
                  </span>
                </label>
                <input
                  id="bus-price"
                  type="range"
                  min={300}
                  max={1500}
                  step={50}
                  value={busMaxPrice}
                  onChange={(e) => setBusMaxPrice(Number(e.target.value))}
                  className="w-full accent-[#087F8C]"
                />
              </div>
            </div>
          </div>

          {busResults.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#18323B]/8 p-8 text-center">
              <p className="text-sm text-[#4A636C]">
                No sample bus routes match those cities or filters. Clear the search fields to browse all 8 sample corridors.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBusFrom('');
                  setBusTo('');
                  setBusTypeFilter('All');
                  setBusTimeBand('all');
                  setBusMaxPrice(1500);
                }}
                className="mt-3 min-h-[40px] px-4 rounded-xl bg-[#DDF3ED] text-[#06636E] text-xs font-semibold cursor-pointer"
              >
                Show all sample buses
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {busResults.map((bus) => (
                <article
                  key={bus.id}
                  className="bg-white rounded-2xl border border-[#18323B]/8 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <p className="text-xs text-[#5E7680]">
                      Sample fare · {bus.busType} · Rating {bus.rating} · Provider: {bus.provider}
                    </p>
                    <h2 className="font-display text-lg font-semibold text-[#18323B]">
                      {bus.operator}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#18323B] tabular-nums">
                      <span className="font-semibold">
                        {bus.departure} {bus.from} → {bus.arrival} {bus.to}
                      </span>
                      <span className="text-xs text-[#5E7680]">{bus.duration}</span>
                    </div>
                    <p className="text-xs text-[#4A636C]">
                      Boarding: {bus.boardingPoint} · Dropping: {bus.droppingPoint}
                    </p>
                    <p className="text-xs text-[#5E7680]">{bus.sampleSeatsNote}</p>
                  </div>

                  <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#18323B]/8 shrink-0">
                    <div className="lg:text-right">
                      <span className="block text-xs text-[#5E7680]">
                        Est. {busPax} {busPax === 1 ? 'seat' : 'seats'}
                      </span>
                      <span className="font-display text-xl font-semibold text-[#18323B] tabular-nums">
                        {formatINR(bus.pricePerSeat * busPax)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {!isOffline && (
                        <a
                          href={bus.providerUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 min-h-[42px] px-3.5 rounded-xl border border-[#18323B]/15 text-xs font-medium text-[#18323B] hover:bg-[#FAF9F4] whitespace-nowrap"
                        >
                          <span>{bus.provider}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSeed({
                            type: 'bus',
                            recordKind: 'demo-draft',
                            title: `${bus.operator} · ${bus.busType}`,
                            subtitle: `${bus.from} to ${bus.to}`,
                            provider: bus.provider,
                            providerUrl: bus.providerUrl,
                            origin: bus.from,
                            destination: bus.to,
                            travelDate: busDate,
                            departureTime: bus.departure,
                            arrivalTime: bus.arrival,
                            passengers: busPax,
                            estimatedAmount: bus.pricePerSeat * busPax,
                            supportsSeatPreview: bus.supportsSeatPreview,
                            sampleOccupiedSeats: bus.sampleOccupiedSeats,
                            unitPrice: bus.pricePerSeat,
                          })
                        }
                        className="min-h-[42px] px-4 rounded-xl bg-[#087F8C] text-white text-xs font-semibold hover:bg-[#06636E] whitespace-nowrap cursor-pointer"
                      >
                        {bus.supportsSeatPreview ? 'Seats & save draft' : 'Save draft'}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TRAIN BOOKING */}
      {activeTab === 'train' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-[#18323B]/8 p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label htmlFor="trn-from" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Source station / code
                </label>
                <input
                  id="trn-from"
                  type="text"
                  value={trainFrom}
                  onChange={(e) => setTrainFrom(e.target.value)}
                  placeholder="Chennai, MS, MAS, SBC"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="trn-to" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Destination station
                </label>
                <input
                  id="trn-to"
                  type="text"
                  value={trainTo}
                  onChange={(e) => setTrainTo(e.target.value)}
                  placeholder="Kodaikanal Road, Madurai..."
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="trn-date" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Journey date
                </label>
                <input
                  id="trn-date"
                  type="date"
                  value={trainDate}
                  onChange={(e) => setTrainDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="trn-pax" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Passengers
                </label>
                <input
                  id="trn-pax"
                  type="number"
                  min={1}
                  max={6}
                  value={trainPax}
                  onChange={(e) => setTrainPax(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm tabular-nums text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="trn-cls" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Travel class
                </label>
                <select
                  id="trn-cls"
                  value={trainClass}
                  onChange={(e) => setTrainClass(e.target.value as typeof trainClass)}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                >
                  <option value="All">All classes</option>
                  <option value="2S">2S — Second Sitting</option>
                  <option value="SL">SL — Sleeper</option>
                  <option value="CC">CC — AC Chair Car</option>
                  <option value="3A">3A — AC 3 Tier</option>
                  <option value="2A">2A — AC 2 Tier</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-[#18323B]/8 flex flex-wrap items-center justify-between gap-3 text-xs text-[#4A636C]">
              <span>
                Live Indian Railways berth availability and ticket booking are only provided through IRCTC or authorized partners — TravelLite never fabricates WL/CNF counts.
              </span>
              {!isOffline && (
                <a
                  href="https://www.irctc.co.in/nget/train-search"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#087F8C] hover:underline whitespace-nowrap"
                >
                  <span>Check live seats on IRCTC</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>

          {trainResults.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#18323B]/8 p-8 text-center">
              <p className="text-sm text-[#4A636C]">
                No sample train schedule matches those station terms.
              </p>
              <button
                type="button"
                onClick={() => {
                  setTrainFrom('');
                  setTrainTo('');
                  setTrainClass('All');
                }}
                className="mt-3 min-h-[40px] px-4 rounded-xl bg-[#DDF3ED] text-[#06636E] text-xs font-semibold cursor-pointer"
              >
                Show all sample trains
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {trainResults.map((train) => (
                <article
                  key={train.id}
                  className="bg-white rounded-2xl border border-[#18323B]/8 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#5E7680] tabular-nums">
                        Train {train.trainNumber} · Runs {train.runsOn} · Reference schedule
                      </p>
                      <h2 className="font-display text-lg font-semibold text-[#18323B]">
                        {train.trainName}
                      </h2>
                      <p className="mt-1 text-sm text-[#18323B] tabular-nums">
                        <strong>{train.departure}</strong> {train.fromStation} ({train.fromCode}) →{' '}
                        <strong>{train.arrival}</strong> {train.toStation} ({train.toCode}) ·{' '}
                        <span className="text-[#5E7680]">{train.duration}</span>
                      </p>
                    </div>
                    {!isOffline && (
                      <a
                        href={train.providerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-xl border border-[#087F8C]/30 text-xs font-semibold text-[#087F8C] hover:bg-[#DDF3ED]/50 whitespace-nowrap"
                      >
                        <span>Book on IRCTC</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[#18323B]/8">
                    {train.classes.map((cls) => (
                      <button
                        key={cls.code}
                        type="button"
                        onClick={() =>
                          setDraftSeed({
                            type: 'train',
                            recordKind: 'demo-draft',
                            title: `${train.trainName} (${train.trainNumber}) · ${cls.code}`,
                            subtitle: `${train.fromCode} → ${train.toCode} · ${cls.label}`,
                            provider: train.provider,
                            providerUrl: train.providerUrl,
                            origin: `${train.fromStation} (${train.fromCode})`,
                            destination: `${train.toStation} (${train.toCode})`,
                            travelDate: trainDate,
                            departureTime: train.departure,
                            arrivalTime: train.arrival,
                            passengers: trainPax,
                            seatOrRoomInfo: `${cls.label} (${cls.code}) · Verify live availability on IRCTC`,
                            estimatedAmount: cls.sampleFare * trainPax,
                          })
                        }
                        className="rounded-xl bg-[#FAF9F4] hover:bg-[#DDF3ED]/60 transition-colors p-3 text-left cursor-pointer"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-[#18323B]">{cls.code}</span>
                          <span className="text-sm font-semibold text-[#087F8C] tabular-nums">
                            {formatINR(cls.sampleFare * trainPax)}
                          </span>
                        </div>
                        <p className="text-xs text-[#5E7680] mt-0.5">{cls.label}</p>
                        <p className="text-[11px] text-[#5E7680] mt-1">
                          Est. sample fare · Save draft
                        </p>
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* FLIGHT BOOKING */}
      {activeTab === 'flight' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-[#18323B]/8 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 rounded-xl bg-[#FAF9F4]">
                {(['one-way', 'round-trip'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFlightTripType(mode)}
                    className={`px-3.5 py-1.5 text-xs font-medium rounded-lg capitalize cursor-pointer ${
                      flightTripType === mode
                        ? 'bg-white text-[#18323B] shadow-2xs'
                        : 'text-[#5E7680]'
                    }`}
                  >
                    {mode.replace('-', ' ')}
                  </button>
                ))}
              </div>
              <button
                type="button"
                aria-pressed={flightStops === 'Non-stop'}
                onClick={() => setFlightStops((s) => (s === 'all' ? 'Non-stop' : 'all'))}
                className={`px-3 py-1.5 min-h-[36px] rounded-lg border text-xs font-medium cursor-pointer ${
                  flightStops === 'Non-stop'
                    ? 'border-[#087F8C] bg-[#DDF3ED] text-[#06636E]'
                    : 'border-[#18323B]/15 text-[#4A636C]'
                }`}
              >
                Non-stop only
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div>
                <label htmlFor="flt-from" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Departure airport
                </label>
                <input
                  id="flt-from"
                  type="text"
                  value={flightFrom}
                  onChange={(e) => setFlightFrom(e.target.value)}
                  placeholder="Chennai / MAA / BLR"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="flt-to" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Arrival airport
                </label>
                <input
                  id="flt-to"
                  type="text"
                  value={flightTo}
                  onChange={(e) => setFlightTo(e.target.value)}
                  placeholder="Madurai / Kochi / CJB"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="flt-date" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Travel date
                </label>
                <input
                  id="flt-date"
                  type="date"
                  value={flightDate}
                  onChange={(e) => setFlightDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                />
              </div>
              {flightTripType === 'round-trip' && (
                <div>
                  <label htmlFor="flt-ret" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Return date
                  </label>
                  <input
                    id="flt-ret"
                    type="date"
                    min={flightDate}
                    value={flightReturn}
                    onChange={(e) => setFlightReturn(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                  />
                </div>
              )}
              <div>
                <label htmlFor="flt-pax" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Passengers
                </label>
                <input
                  id="flt-pax"
                  type="number"
                  min={1}
                  max={9}
                  value={flightPax}
                  onChange={(e) => setFlightPax(Math.max(1, Math.min(9, Number(e.target.value) || 1)))}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm tabular-nums text-[#18323B]"
                />
              </div>
              <div className={flightTripType === 'one-way' ? 'lg:col-span-2' : ''}>
                <label htmlFor="flt-cabin" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Cabin class
                </label>
                <select
                  id="flt-cabin"
                  value={flightCabin}
                  onChange={(e) => setFlightCabin(e.target.value as typeof flightCabin)}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                >
                  <option value="Economy">Economy</option>
                  <option value="Premium Economy">Premium Economy</option>
                  <option value="Business">Business</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-3.5">
            {flightResults.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#18323B]/8 p-8 text-center">
                <p className="text-sm text-[#4A636C]">No sample flights matched your airports.</p>
                <button
                  type="button"
                  onClick={() => {
                    setFlightFrom('');
                    setFlightTo('');
                    setFlightStops('all');
                  }}
                  className="mt-3 min-h-[40px] px-4 rounded-xl bg-[#DDF3ED] text-[#06636E] text-xs font-semibold cursor-pointer"
                >
                  Show all sample flights
                </button>
              </div>
            ) : (
              flightResults.map((flight) => {
                const multiplier = flightTripType === 'round-trip' ? 2 : 1;
                const estFare = flight.cabinFares[flightCabin] * flightPax * multiplier;
                return (
                  <article
                    key={flight.id}
                    className="bg-white rounded-2xl border border-[#18323B]/8 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs text-[#5E7680]">
                        Sample {flightTripType.replace('-', ' ')} fare · {flight.flightCode} ·{' '}
                        {flightCabin} · {flight.stops}
                      </p>
                      <h2 className="font-display text-lg font-semibold text-[#18323B]">
                        {flight.airline}
                      </h2>
                      <p className="text-sm text-[#18323B] tabular-nums">
                        <strong>{flight.departure}</strong> {flight.fromAirport} ({flight.fromCode}) →{' '}
                        <strong>{flight.arrival}</strong> {flight.toAirport} ({flight.toCode}) ·{' '}
                        <span className="text-[#5E7680]">{flight.duration}</span>
                      </p>
                      {!isOffline && (
                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                          <span className="text-[#5E7680]">Partners:</span>
                          {flight.partners.map((partner) => (
                            <a
                              key={partner.name}
                              href={partner.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[#087F8C] hover:underline"
                            >
                              <span>{partner.name}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#18323B]/8 shrink-0">
                      <div className="lg:text-right">
                        <span className="block text-xs text-[#5E7680]">
                          Est. {flightPax} {flightPax === 1 ? 'traveller' : 'travellers'}
                        </span>
                        <span className="font-display text-xl font-semibold text-[#18323B] tabular-nums">
                          {formatINR(estFare)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSeed({
                            type: 'flight',
                            recordKind: 'demo-draft',
                            title: `${flight.airline} ${flight.flightCode} · ${flight.fromCode}–${flight.toCode}`,
                            subtitle: `${flightCabin} · ${flightTripType.replace('-', ' ')}`,
                            provider: flight.partners[0]?.name || flight.airline,
                            providerUrl: flight.partners[0]?.url || 'https://www.google.com/travel/flights',
                            origin: `${flight.fromAirport} (${flight.fromCode})`,
                            destination: `${flight.toAirport} (${flight.toCode})`,
                            travelDate: flightDate,
                            returnDate: flightTripType === 'round-trip' ? flightReturn : undefined,
                            departureTime: flight.departure,
                            arrivalTime: flight.arrival,
                            passengers: flightPax,
                            seatOrRoomInfo: `${flightCabin} (${flight.stops})`,
                            estimatedAmount: estFare,
                          })
                        }
                        className="min-h-[42px] px-4 rounded-xl bg-[#087F8C] text-white text-xs font-semibold hover:bg-[#06636E] whitespace-nowrap cursor-pointer"
                      >
                        Save draft
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* HOTEL BOOKING */}
      {activeTab === 'hotel' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-[#18323B]/8 p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="sm:col-span-2 lg:col-span-1">
                <label htmlFor="htl-city" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Destination
                </label>
                <input
                  id="htl-city"
                  type="text"
                  value={hotelCity}
                  onChange={(e) => setHotelCity(e.target.value)}
                  placeholder="Any (Kodaikanal, Munnar...)"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="htl-in" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Check-in
                </label>
                <input
                  id="htl-in"
                  type="date"
                  value={checkIn}
                  onChange={(e) => {
                    setCheckIn(e.target.value);
                    if (checkOut <= e.target.value) setCheckOut(e.target.value);
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="htl-out" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Check-out ({nights} {nights === 1 ? 'night' : 'nights'})
                </label>
                <input
                  id="htl-out"
                  type="date"
                  min={checkIn}
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="htl-rooms" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Rooms
                </label>
                <input
                  id="htl-rooms"
                  type="number"
                  min={1}
                  max={6}
                  value={rooms}
                  onChange={(e) => setRooms(Math.max(1, Math.min(6, Number(e.target.value) || 1)))}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm tabular-nums text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="htl-guests" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Guests
                </label>
                <input
                  id="htl-guests"
                  type="number"
                  min={1}
                  max={12}
                  value={guests}
                  onChange={(e) => setGuests(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm tabular-nums text-[#18323B]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-[#18323B]/8 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {HOTEL_FACILITIES.map((fac) => {
                  const active = selectedFacilities.includes(fac);
                  return (
                    <button
                      key={fac}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setSelectedFacilities((prev) =>
                          prev.includes(fac) ? prev.filter((f) => f !== fac) : [...prev, fac]
                        )
                      }
                      className={`px-3 py-1.5 min-h-[34px] rounded-lg border font-medium cursor-pointer ${
                        active
                          ? 'border-[#087F8C] bg-[#DDF3ED] text-[#06636E]'
                          : 'border-[#18323B]/15 text-[#4A636C]'
                      }`}
                    >
                      {fac}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <select
                  value={hotelMinRating}
                  onChange={(e) => setHotelMinRating(Number(e.target.value))}
                  aria-label="Minimum hotel rating"
                  className="min-h-[36px] rounded-lg border border-[#18323B]/15 bg-[#FAF9F4] px-2.5 text-xs text-[#18323B]"
                >
                  <option value={0}>Any rating</option>
                  <option value={4}>4.0+ rating</option>
                  <option value={4.5}>4.5+ rating</option>
                </select>
                <label className="flex items-center gap-2 text-[#5E7680]">
                  <span className="whitespace-nowrap tabular-nums">
                    Max {formatINR(hotelMaxPrice)}/night
                  </span>
                  <input
                    type="range"
                    min={2000}
                    max={6000}
                    step={200}
                    value={hotelMaxPrice}
                    onChange={(e) => setHotelMaxPrice(Number(e.target.value))}
                    className="w-28 accent-[#087F8C]"
                  />
                </label>
              </div>
            </div>
          </div>

          {hotelResults.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#18323B]/8 p-8 text-center">
              <p className="text-sm text-[#4A636C]">No sample stays matched your filters.</p>
              <button
                type="button"
                onClick={() => {
                  setHotelCity('');
                  setHotelMaxPrice(6000);
                  setHotelMinRating(0);
                  setSelectedFacilities([]);
                }}
                className="mt-3 min-h-[40px] px-4 rounded-xl bg-[#DDF3ED] text-[#06636E] text-xs font-semibold cursor-pointer"
              >
                Show all sample stays
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {hotelResults.map((hotel) => {
                const totalStay = hotel.pricePerNight * nights * rooms;
                return (
                  <article
                    key={hotel.id}
                    className="bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden">
                      <DestinationArtwork
                        src={hotel.image}
                        alt={hotel.name}
                        variant={hotel.artworkVariant}
                        subtitle={hotel.city}
                        resolveQuery={hotel.city}
                        enableLiveResolve={!isOffline}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <p className="text-xs text-[#5E7680] flex items-center gap-1.5">
                          <span>{hotel.city}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 text-[#18323B] font-medium tabular-nums">
                            <Star className="w-3.5 h-3.5 fill-[#FF8066] text-[#FF8066]" />
                            {hotel.rating}
                          </span>
                          <span className="tabular-nums">({hotel.reviewCount})</span>
                        </p>
                        <h2 className="mt-1 font-display text-lg font-semibold text-[#18323B]">
                          {hotel.name}
                        </h2>
                        <p className="text-xs text-[#5E7680] mt-0.5">{hotel.area}</p>
                        <p className="text-sm text-[#4A636C] mt-2">{hotel.roomType}</p>
                        <p className="text-xs text-[#5E7680] mt-1.5">
                          {hotel.facilities.join(' · ')}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#18323B]/8 space-y-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <div>
                            <span className="font-display text-lg font-semibold text-[#18323B] tabular-nums">
                              {formatINR(totalStay)}
                            </span>
                            <span className="block text-[11px] text-[#5E7680] tabular-nums">
                              Sample · {formatINR(hotel.pricePerNight)}/night × {nights}n × {rooms}r
                            </span>
                          </div>
                          {!isOffline && (
                            <a
                              href={hotel.providerUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#087F8C] hover:underline whitespace-nowrap"
                            >
                              <span>{hotel.provider}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftSeed({
                              type: 'hotel',
                              recordKind: 'demo-draft',
                              title: hotel.name,
                              subtitle: `${rooms} ${hotel.roomType} · ${nights} ${nights === 1 ? 'night' : 'nights'}`,
                              provider: hotel.provider,
                              providerUrl: hotel.providerUrl,
                              destination: hotel.city,
                              travelDate: checkIn,
                              returnDate: checkOut,
                              passengers: guests,
                              seatOrRoomInfo: `${rooms} room(s) · ${hotel.roomType}`,
                              estimatedAmount: totalStay,
                            })
                          }
                          className="w-full min-h-[42px] rounded-xl bg-[#087F8C] text-white text-xs font-semibold hover:bg-[#06636E] cursor-pointer"
                        >
                          Save stay draft
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ACTIVITIES BOOKING */}
      {activeTab === 'activity' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-[#18323B]/8 p-4 sm:p-5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label htmlFor="exp-city" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Destination or activity
                </label>
                <input
                  id="exp-city"
                  type="text"
                  value={actCity}
                  onChange={(e) => setActCity(e.target.value)}
                  placeholder="Any (coracle, temple, walk...)"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="exp-kind" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Experience type
                </label>
                <select
                  id="exp-kind"
                  value={actKind}
                  onChange={(e) => setActKind(e.target.value as typeof actKind)}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                >
                  <option value="All">All experiences</option>
                  <option value="Sightseeing tour">Sightseeing tour</option>
                  <option value="Adventure experience">Adventure experience</option>
                  <option value="Guided tour">Guided tour</option>
                  <option value="Local attraction">Local attraction</option>
                  <option value="Entry ticket">Entry ticket</option>
                </select>
              </div>
              <div>
                <label htmlFor="exp-date" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Preferred date
                </label>
                <input
                  id="exp-date"
                  type="date"
                  value={actDate}
                  onChange={(e) => setActDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="exp-pax" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Guests
                </label>
                <input
                  id="exp-pax"
                  type="number"
                  min={1}
                  max={12}
                  value={actPax}
                  onChange={(e) => setActPax(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm tabular-nums text-[#18323B]"
                />
              </div>
            </div>
          </div>

          {activityResults.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#18323B]/8 p-8 text-center">
              <p className="text-sm text-[#4A636C]">No sample activities match this search.</p>
              <button
                type="button"
                onClick={() => {
                  setActCity('');
                  setActKind('All');
                }}
                className="mt-3 min-h-[40px] px-4 rounded-xl bg-[#DDF3ED] text-[#06636E] text-xs font-semibold cursor-pointer"
              >
                Show all sample activities
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {activityResults.map((act) => (
                <article
                  key={act.id}
                  className="bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <DestinationArtwork
                      src={act.image}
                      alt={act.title}
                      variant={act.artworkVariant}
                      subtitle={act.city}
                      resolveQuery={act.city}
                      enableLiveResolve={!isOffline}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#5E7680]">
                        {act.kind} · {act.city} · {act.duration}
                      </p>
                      <h2 className="mt-1 font-display text-lg font-semibold text-[#18323B]">
                        {act.title}
                      </h2>
                      <p className="mt-1.5 text-sm text-[#4A636C] leading-relaxed">
                        {act.description}
                      </p>
                      <p className="mt-2 text-xs text-[#5E7680]">Meet: {act.meetingPoint}</p>
                    </div>
                    <div className="pt-3 border-t border-[#18323B]/8 space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <span className="font-display text-lg font-semibold text-[#18323B] tabular-nums">
                            {formatINR(act.pricePerPerson * actPax)}
                          </span>
                          <span className="block text-[11px] text-[#5E7680] tabular-nums">
                            Est. {formatINR(act.pricePerPerson)} × {actPax}
                          </span>
                        </div>
                        {!isOffline && (
                          <a
                            href={act.providerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#087F8C] hover:underline whitespace-nowrap"
                          >
                            <span>Provider</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftSeed({
                            type: 'activity',
                            recordKind: 'demo-draft',
                            title: act.title,
                            subtitle: `${act.kind} · ${act.duration}`,
                            provider: act.provider,
                            providerUrl: act.providerUrl,
                            destination: act.city,
                            travelDate: actDate,
                            passengers: actPax,
                            seatOrRoomInfo: `Meet at ${act.meetingPoint}`,
                            estimatedAmount: act.pricePerPerson * actPax,
                          })
                        }
                        className="w-full min-h-[42px] rounded-xl bg-[#087F8C] text-white text-xs font-semibold hover:bg-[#06636E] cursor-pointer"
                      >
                        Save activity draft
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MY BOOKINGS DASHBOARD */}
      {activeTab === 'my-bookings' && (
        <div className="space-y-5">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-[#18323B]/8" role="tablist">
            {(
              [
                { id: 'upcoming', label: `Upcoming (${counts.upcoming})` },
                { id: 'completed', label: `Completed (${counts.completed})` },
                { id: 'cancelled', label: `Cancelled (${counts.cancelled})` },
                { id: 'all', label: `All (${bookings.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={historyFilter === tab.id}
                onClick={() => setHistoryFilter(tab.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg tabular-nums whitespace-nowrap cursor-pointer ${
                  historyFilter === tab.id
                    ? 'bg-[#DDF3ED] text-[#06636E]'
                    : 'text-[#5E7680] hover:text-[#18323B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredBookings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#18323B]/8 p-10 text-center">
              <h2 className="font-display text-lg font-semibold text-[#18323B]">
                No {historyFilter === 'all' ? '' : historyFilter} reservations saved
              </h2>
              <p className="mt-1 text-sm text-[#4A636C]">
                Save a sample trip draft from Bus, Train, Flight, Hotel, or Activities — or add your own external booking reference.
              </p>
              <button
                type="button"
                onClick={openManualRecord}
                className="mt-4 min-h-[42px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-medium cursor-pointer"
              >
                Add manual booking
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredBookings.map((booking) => {
                const statusColor =
                  booking.reservationStatus === 'cancelled'
                    ? 'text-[#C4462E]'
                    : booking.reservationStatus === 'completed'
                      ? 'text-[#4A636C]'
                      : 'text-emerald-800';
                return (
                  <article
                    key={booking.id}
                    className="bg-white rounded-2xl border border-[#18323B]/8 p-5 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <p className="text-xs text-[#5E7680]">
                          <span className="capitalize font-medium text-[#18323B]">{booking.type}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className={statusColor + ' font-medium capitalize'}>
                            {booking.reservationStatus}
                          </span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>
                            {booking.recordKind === 'demo-draft'
                              ? 'Demo sample draft'
                              : 'Manual external booking'}
                          </span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="tabular-nums font-medium text-[#18323B]">
                            Ref {booking.referenceCode}
                          </span>
                        </p>
                        <h2 className="font-display text-lg font-semibold text-[#18323B]">
                          {booking.title}
                        </h2>
                        <p className="text-sm text-[#4A636C]">
                          {booking.origin ? `${booking.origin} → ` : ''}
                          {booking.destination} · {formatShortDate(booking.travelDate)}
                          {booking.returnDate ? ` to ${formatShortDate(booking.returnDate)}` : ''}
                          {booking.departureTime ? ` · ${booking.departureTime}` : ''}
                        </p>
                        <p className="text-xs text-[#5E7680]">
                          Traveller: {booking.passengerName} ({booking.passengers}) ·{' '}
                          {PAYMENT_LABEL[booking.paymentStatus]} · Provider: {booking.provider}
                        </p>
                        {booking.seatOrRoomInfo && (
                          <p className="text-xs text-[#4A636C]">{booking.seatOrRoomInfo}</p>
                        )}
                        {booking.notes && (
                          <p className="text-xs text-[#5E7680]">{booking.notes}</p>
                        )}
                      </div>

                      <div className="sm:text-right shrink-0">
                        <span className="block text-xs text-[#5E7680]">Amount</span>
                        <span className="font-display text-xl font-semibold text-[#18323B] tabular-nums">
                          {formatINR(booking.estimatedAmount)}
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#18323B]/8 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={booking.tripId || ''}
                          onChange={(e) =>
                            void onLinkToTrip(booking.id, e.target.value || undefined)
                          }
                          aria-label={`Link ${booking.title} to trip`}
                          className="min-h-[36px] rounded-lg border border-[#18323B]/15 bg-[#FAF9F4] px-2.5 text-xs text-[#18323B]"
                        >
                          <option value="">Not linked to a trip</option>
                          {trips.map((t) => (
                            <option key={t.id} value={t.id}>
                              Trip: {t.title}
                            </option>
                          ))}
                        </select>
                        {booking.tripId && booking.reservationStatus !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() =>
                              void onAddExistingToItinerary(booking, booking.tripId!, 1)
                            }
                            className="inline-flex items-center gap-1 font-medium text-[#087F8C] hover:underline min-h-[34px] cursor-pointer"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            <span>Add to itinerary</span>
                          </button>
                        )}
                        {!isOffline && isSafeHttpUrl(booking.providerUrl) && (
                          <a
                            href={booking.providerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[#087F8C] hover:underline min-h-[34px]"
                          >
                            <span>Open provider</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {booking.reservationStatus === 'upcoming' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void onUpdateStatus(booking.id, 'completed')}
                              className="px-2.5 py-1.5 rounded-lg bg-[#DDF3ED] text-[#06636E] font-medium cursor-pointer"
                            >
                              Mark completed
                            </button>
                            <button
                              type="button"
                              onClick={() => void onUpdateStatus(booking.id, 'cancelled')}
                              className="px-2.5 py-1.5 rounded-lg border border-[#18323B]/15 text-[#4A636C] hover:text-[#C4462E] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                        {booking.reservationStatus !== 'upcoming' && (
                          <button
                            type="button"
                            onClick={() => void onUpdateStatus(booking.id, 'upcoming')}
                            className="px-2.5 py-1.5 rounded-lg border border-[#18323B]/15 text-[#18323B] cursor-pointer"
                          >
                            Restore upcoming
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void onDeleteBooking(booking.id)}
                          aria-label={`Delete booking ${booking.title}`}
                          className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#5E7680] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      <BookingDraftModal
        seed={draftSeed}
        defaultPassengerName={defaultPassengerName}
        defaultTripId={initialTripId}
        trips={trips}
        isOffline={isOffline}
        onClose={() => setDraftSeed(null)}
        onSave={onAddBooking}
      />
    </div>
  );
};
