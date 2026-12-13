import React, { useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Edit3,
  ExternalLink,
  MapPin,
  Phone,
  Plus,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { EMERGENCY_HELPLINES_INDIA, SAMPLE_NEARBY_SERVICES } from '../data/sampleTrips';
import { buildExternalMapUrl } from '../services/mapService';
import type { EmergencyContact, Trip, User } from '../types';
import { formatDateRange } from '../utils/dateUtils';

interface EmergencyBuddyProps {
  user: User;
  trips: Trip[];
  contacts: EmergencyContact[];
  isOffline: boolean;
  onAddContact: (contact: Omit<EmergencyContact, 'id'>) => Promise<void>;
  onUpdateContact: (contact: EmergencyContact) => Promise<void>;
  onDeleteContact: (id: string) => Promise<void>;
  onNotify: (text: string, tone?: 'success' | 'info' | 'error') => void;
}

const SERVICE_CITIES = Object.keys(SAMPLE_NEARBY_SERVICES);

export const EmergencyBuddy: React.FC<EmergencyBuddyProps> = ({
  user,
  trips,
  contacts,
  isOffline,
  onAddContact,
  onUpdateContact,
  onDeleteContact,
  onNotify,
}) => {
  const [selectedCity, setSelectedCity] = useState(
    SERVICE_CITIES.includes(trips[0]?.destination) ? trips[0].destination : 'Kodaikanal'
  );
  const [selectedTripId, setSelectedTripId] = useState(trips[0]?.id ?? '');
  const [locationText, setLocationText] = useState<string>('');
  const [locLoading, setLocLoading] = useState(false);
  const [sosNote, setSosNote] = useState('I need assistance. Please call me back or check my shared trip details.');
  const [shareFeedback, setShareFeedback] = useState<string>('');
  const [contactModal, setContactModal] = useState<{ open: boolean; editing?: EmergencyContact }>({
    open: false,
  });
  const [contactForm, setContactForm] = useState({
    name: '',
    phone: '',
    relationship: '',
    notes: '',
  });
  const [contactError, setContactError] = useState('');

  const selectedTrip = trips.find((t) => t.id === selectedTripId);
  const primaryContact = contacts[0];
  const nearbyList = SAMPLE_NEARBY_SERVICES[selectedCity] ?? [];

  const composeMessage = (urgent: boolean): string => {
    const sender = user.name.trim() || 'a TravelLite traveller';
    const lines = [
      urgent ? `URGENT CHECK-IN from ${sender}` : `Trip check-in from ${sender}`,
      urgent ? sosNote.trim() : 'Sharing my planned itinerary details via TravelLite.',
    ];
    if (selectedTrip) {
      lines.push(
        `Trip: ${selectedTrip.title} (${selectedTrip.startLocation} → ${selectedTrip.destination})`,
        `Dates: ${formatDateRange(selectedTrip.startDate, selectedTrip.endDate)}`,
        `Travellers: ${selectedTrip.travellers}`
      );
    }
    if (locationText) {
      lines.push(`Approximate coordinates: ${locationText}`);
    }
    return lines.join('\n');
  };

  const requestDeviceLocation = () => {
    if (!user.preferences.privacy.shareLocationInSOS) {
      onNotify('Enable location sharing in Profile privacy settings to attach coordinates.', 'info');
      return;
    }
    if (!('geolocation' in navigator)) {
      onNotify('Geolocation is not supported by this browser.', 'error');
      return;
    }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocationText(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
        setLocLoading(false);
        onNotify('Location added to your draft message (not sent yet).', 'info');
      },
      () => {
        setLocLoading(false);
        onNotify('Location permission denied or unavailable. Enter a landmark manually if needed.', 'error');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleShareText = async (urgent: boolean) => {
    const message = composeMessage(urgent);
    setShareFeedback('');
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: urgent ? 'Emergency Check-In' : 'My TravelLite Trip Details',
          text: message,
        });
        setShareFeedback('Handed off to your device share sheet. Confirm delivery inside the messaging app you selected.');
        onNotify('Opened device share sheet.');
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          setShareFeedback('Share was cancelled — no message was sent.');
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(message);
      setShareFeedback(
        'Device sharing is unavailable here, so the draft was copied to your clipboard. Paste and send it through SMS, phone, or WhatsApp.'
      );
      onNotify('Copied message draft to clipboard (not sent automatically).', 'info');
    } catch {
      setShareFeedback('Automatic share and clipboard copy were blocked. Select and copy the text manually.');
      onNotify('Could not open share dialog or copy text.', 'error');
    }
  };

  const handleCopy = async (urgent: boolean) => {
    try {
      await navigator.clipboard.writeText(composeMessage(urgent));
      setShareFeedback('Message copied to clipboard. Open your preferred messaging app to send it.');
      onNotify('Draft copied to clipboard.');
    } catch {
      onNotify('Clipboard access blocked by browser.', 'error');
    }
  };

  const openAddContact = () => {
    setContactForm({ name: '', phone: '', relationship: '', notes: '' });
    setContactError('');
    setContactModal({ open: true });
  };

  const openEditContact = (contact: EmergencyContact) => {
    setContactForm({
      name: contact.name,
      phone: contact.phone,
      relationship: contact.relationship,
      notes: contact.notes || '',
    });
    setContactError('');
    setContactModal({ open: true, editing: contact });
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = contactForm.name.trim();
    const phone = contactForm.phone.trim();
    const relationship = contactForm.relationship.trim();

    if (!name) return setContactError('Enter the contact name.');
    if (!/^[+\d][\d\s-]{5,18}$/.test(phone)) {
      return setContactError('Enter a valid phone number (digits, spaces, + or -).');
    }
    if (!relationship) return setContactError('Enter your relationship to this contact.');

    if (contactModal.editing) {
      await onUpdateContact({
        ...contactModal.editing,
        name,
        phone,
        relationship,
        notes: contactForm.notes.trim(),
      });
      onNotify('Emergency contact updated offline.');
    } else {
      await onAddContact({
        name,
        phone,
        relationship,
        notes: contactForm.notes.trim(),
      });
      onNotify('Emergency contact saved offline.');
    }
    setContactModal({ open: false });
  };

  const sanitizeTel = (raw: string) => `tel:${raw.replace(/[^\d+]/g, '')}`;

  return (
    <div className="space-y-6 animate-view-in">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18323B]">
          Emergency travel buddy
        </h1>
        <p className="mt-1 text-sm text-[#4A636C]">
          Offline-stored emergency contacts, quick-dial regional helplines, and user-initiated trip sharing tools.
        </p>
      </div>

      {/* Explicit verification safety notice */}
      <div className="rounded-2xl bg-[#FF8066]/14 border border-[#C4462E]/25 px-4 py-3.5 flex items-start gap-3 text-sm text-[#18323B]">
        <AlertTriangle className="w-5 h-5 text-[#C4462E] shrink-0 mt-0.5" />
        <p className="leading-relaxed text-xs sm:text-sm">
          <strong>Verify emergency details locally before travelling.</strong> TravelLite does not run a live emergency dispatch center or send SMS messages in the background. Calling and sharing actions only launch through your device when you tap them.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* SOS & Share Toolkit */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#18323B]">
              SOS action panel
            </h2>
            <p className="text-xs text-[#5E7680] mt-0.5">
              Dial emergency services directly or prepare a shareable message with your trip and optional GPS coordinates.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a
              href="tel:112"
              className="inline-flex items-center justify-center gap-2 min-h-[50px] px-4 rounded-xl bg-[#C4462E] text-white text-sm font-semibold hover:bg-red-800 transition-colors"
            >
              <Phone className="w-4 h-4" />
              <span>Call 112 (Emergency)</span>
            </a>
            {primaryContact ? (
              <a
                href={sanitizeTel(primaryContact.phone)}
                className="inline-flex items-center justify-center gap-2 min-h-[50px] px-4 rounded-xl bg-[#18323B] text-white text-sm font-semibold hover:bg-[#087F8C] transition-colors truncate"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span className="truncate">Call {primaryContact.name.split(' ')[0]}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={openAddContact}
                className="min-h-[50px] px-4 rounded-xl border border-[#18323B]/20 text-sm font-medium text-[#18323B] hover:bg-[#FAF9F4] cursor-pointer"
              >
                Add primary contact
              </button>
            )}
          </div>

          <div className="pt-4 border-t border-[#18323B]/8 space-y-3.5">
            <div>
              <label htmlFor="sos-trip" className="block text-xs font-medium text-[#4A636C] mb-1">
                Include saved trip details
              </label>
              <select
                id="sos-trip"
                value={selectedTripId}
                onChange={(e) => setSelectedTripId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
              >
                <option value="">Do not attach a trip</option>
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.destination})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label htmlFor="sos-loc" className="text-xs font-medium text-[#4A636C]">
                  Current landmark or coordinates (optional)
                </label>
                <button
                  type="button"
                  onClick={requestDeviceLocation}
                  disabled={locLoading}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#087F8C] hover:underline cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{locLoading ? 'Locating...' : 'Use device GPS'}</span>
                </button>
              </div>
              <input
                id="sos-loc"
                type="text"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="Optional street name or tap Use device GPS"
                className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
              />
            </div>

            <div>
              <label htmlFor="sos-msg" className="block text-xs font-medium text-[#4A636C] mb-1">
                SOS message draft
              </label>
              <textarea
                id="sos-msg"
                rows={3}
                value={sosNote}
                onChange={(e) => setSosNote(e.target.value)}
                className="w-full rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] p-3 text-sm text-[#18323B]"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => void handleShareText(true)}
                className="flex-1 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>Share urgent note</span>
              </button>
              <button
                type="button"
                onClick={() => void handleShareText(false)}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#DDF3ED] text-[#06636E] text-sm font-semibold hover:bg-[#087F8C]/15 cursor-pointer"
              >
                <span>Share trip info</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy(true)}
                aria-label="Copy SOS message"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border border-[#18323B]/15 text-sm text-[#18323B] hover:bg-[#FAF9F4] cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>Copy</span>
              </button>
            </div>

            {shareFeedback && (
              <p className="text-xs text-[#18323B] bg-[#FAF9F4] rounded-xl px-3.5 py-2.5 leading-relaxed">
                {shareFeedback}
              </p>
            )}
          </div>
        </section>

        {/* Trusted Emergency Contacts (Offline IndexedDB CRUD) */}
        <section className="lg:col-span-6 bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#18323B]">
                Trusted contacts
              </h2>
              <p className="text-xs text-[#5E7680] mt-0.5">
                Saved privately to your account and offline storage for quick access anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddContact}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[#DDF3ED] text-[#06636E] text-xs font-semibold hover:bg-[#087F8C] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add contact</span>
            </button>
          </div>

          {contacts.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#5E7680]">
              No trusted contacts stored yet. Add at least one family member or friend for offline access.
            </p>
          ) : (
            <ul className="divide-y divide-[#18323B]/8">
              {contacts.map((contact) => (
                <li key={contact.id} className="py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#18323B]">{contact.name}</p>
                    <p className="text-xs text-[#5E7680]">
                      {contact.relationship} · <span className="tabular-nums">{contact.phone}</span>
                    </p>
                    {contact.notes && (
                      <p className="mt-1 text-xs text-[#4A636C]">{contact.notes}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={sanitizeTel(contact.phone)}
                      aria-label={`Call ${contact.name}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#DDF3ED] text-[#06636E] hover:bg-[#087F8C] hover:text-white transition-colors"
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => openEditContact(contact)}
                      aria-label={`Edit ${contact.name}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#4A636C] hover:bg-[#FAF9F4] cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteContact(contact.id)}
                      aria-label={`Delete ${contact.name}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#4A636C] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Helplines & Sample Nearby Facilities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6">
          <h2 className="font-display text-lg font-semibold text-[#18323B]">
            India & Tamil Nadu helplines
          </h2>
          <p className="text-xs text-[#5E7680] mt-0.5 mb-3">
            Available offline for reference. Confirm regional numbers when travelling outside India.
          </p>
          <ul className="divide-y divide-[#18323B]/8">
            {EMERGENCY_HELPLINES_INDIA.map((item) => (
              <li key={item.number} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#18323B]">{item.label}</p>
                  <p className="text-xs text-[#5E7680]">{item.scope}</p>
                </div>
                <a
                  href={`tel:${item.number}`}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#FAF9F4] text-sm font-semibold text-[#087F8C] tabular-nums hover:bg-[#DDF3ED] whitespace-nowrap shrink-0"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{item.number}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="lg:col-span-6 bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#18323B]">
                Nearby emergency services
              </h2>
              <p className="text-xs text-[#5E7680] mt-0.5">
                Sample directory reference — verify operating status locally.
              </p>
            </div>
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              aria-label="Choose city for emergency services"
              className="min-h-[40px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B]"
            >
              {SERVICE_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <ul className="divide-y divide-[#18323B]/8">
            {nearbyList.map((place) => (
              <li key={place.name} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-[#087F8C] font-medium">{place.kind}</p>
                  <p className="text-sm font-semibold text-[#18323B]">{place.name}</p>
                  <p className="text-xs text-[#5E7680]">{place.area}</p>
                  {!isOffline && (
                    <a
                      href={buildExternalMapUrl(`${place.name}, ${selectedCity}`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#087F8C] hover:underline"
                    >
                      <span>View on map</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <a
                  href={sanitizeTel(place.phone)}
                  className="inline-flex items-center gap-1 min-h-[38px] px-3 rounded-xl bg-[#FAF9F4] text-xs font-semibold text-[#18323B] hover:bg-[#DDF3ED] tabular-nums whitespace-nowrap shrink-0"
                >
                  <Phone className="w-3.5 h-3.5 text-[#087F8C]" />
                  <span>{place.phone}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Add / Edit Contact Modal */}
      {contactModal.open && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#18323B]/45 backdrop-blur-xs md:p-6"
          onClick={() => setContactModal({ open: false })}
          role="dialog"
          aria-modal="true"
          aria-labelledby="contact-modal-heading"
        >
          <div
            className="w-full md:max-w-md rounded-t-3xl md:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 id="contact-modal-heading" className="font-display text-lg font-semibold text-[#18323B]">
                {contactModal.editing ? 'Edit emergency contact' : 'Add emergency contact'}
              </h2>
              <button
                type="button"
                onClick={() => setContactModal({ open: false })}
                aria-label="Close contact dialog"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#4A636C] hover:bg-[#FAF9F4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveContact} className="space-y-3.5" noValidate>
              <div>
                <label htmlFor="ec-name" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Full name
                </label>
                <input
                  id="ec-name"
                  type="text"
                  required
                  value={contactForm.name}
                  onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="ec-phone" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Phone number
                </label>
                <input
                  id="ec-phone"
                  type="tel"
                  required
                  placeholder="+91 98400 00000"
                  value={contactForm.phone}
                  onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B] tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="ec-rel" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Relationship
                </label>
                <input
                  id="ec-rel"
                  type="text"
                  required
                  placeholder="Parent, Sibling, Friend..."
                  value={contactForm.relationship}
                  onChange={(e) => setContactForm({ ...contactForm, relationship: e.target.value })}
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                />
              </div>
              <div>
                <label htmlFor="ec-notes" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Notes (optional)
                </label>
                <input
                  id="ec-notes"
                  type="text"
                  value={contactForm.notes}
                  onChange={(e) => setContactForm({ ...contactForm, notes: e.target.value })}
                  placeholder="City or preferred language"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                />
              </div>

              {contactError && <p className="text-xs text-[#C4462E]">{contactError}</p>}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setContactModal({ open: false })}
                  className="min-h-[42px] px-4 rounded-xl text-sm font-medium text-[#4A636C] hover:bg-[#FAF9F4] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] cursor-pointer"
                >
                  Save contact
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
