import React, { useMemo, useState } from 'react';
import { Calendar, Edit3, Grid, ImagePlus, List, Plus, Search, Trash2, X } from 'lucide-react';
import { DestinationArtwork } from '../components/DestinationArtwork';
import { compressImageFile } from '../hooks/useMemories';
import { TRAVEL_MOODS } from '../services/destinationService';
import type { Memory, TravelMood } from '../types';
import { addDaysISO, formatShortDate } from '../utils/dateUtils';

interface MemoriesProps {
  memories: Memory[];
  onAdd: (memory: Omit<Memory, 'id' | 'createdAt'>) => Promise<Memory>;
  onUpdate: (memory: Memory) => Promise<Memory>;
  onDelete: (id: string) => Promise<void>;
  onNotify: (text: string, tone?: 'success' | 'info' | 'error') => void;
}

export const Memories: React.FC<MemoriesProps> = ({
  memories,
  onAdd,
  onUpdate,
  onDelete,
  onNotify,
}) => {
  const [viewMode, setViewMode] = useState<'gallery' | 'timeline'>('gallery');
  const [query, setQuery] = useState('');
  const [reading, setReading] = useState<Memory | null>(null);
  const [deleting, setDeleting] = useState<Memory | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Memory | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState<{
    title: string;
    destination: string;
    date: string;
    mood: TravelMood;
    description: string;
    image?: string;
  }>({
    title: '',
    destination: '',
    date: addDaysISO(0),
    mood: 'Peaceful',
    description: '',
    image: undefined,
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? memories.filter((m) =>
          `${m.title} ${m.destination} ${m.description}`.toLowerCase().includes(q)
        )
      : memories;
    return [...list].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [memories, query]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      destination: '',
      date: addDaysISO(0),
      mood: 'Peaceful',
      description: '',
      image: undefined,
    });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (memory: Memory) => {
    setEditing(memory);
    setForm({
      title: memory.title,
      destination: memory.destination,
      date: memory.date,
      mood: memory.mood || 'Peaceful',
      description: memory.description,
      image: memory.image,
    });
    setError('');
    setReading(null);
    setModalOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please pick a JPEG, PNG, or WebP photograph.');
      return;
    }
    setUploading(true);
    setError('');
    try {
      const compressed = await compressImageFile(file);
      setForm((prev) => ({ ...prev, image: compressed }));
    } catch {
      setError('Could not process that image. Please try another file.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Enter a memory title.');
    if (!form.destination.trim()) return setError('Enter the destination name.');
    if (!form.date) return setError('Select the visit date.');
    if (!form.description.trim()) return setError('Write a few lines about the experience.');

    if (editing) {
      await onUpdate({
        ...editing,
        title: form.title.trim(),
        destination: form.destination.trim(),
        date: form.date,
        mood: form.mood,
        description: form.description.trim(),
        image: form.image,
      });
      onNotify('Memory updated offline.');
    } else {
      await onAdd({
        title: form.title.trim(),
        destination: form.destination.trim(),
        date: form.date,
        mood: form.mood,
        description: form.description.trim(),
        image: form.image,
        artworkVariant: 'mist-hills',
      });
      onNotify('Memory saved to your offline journal.');
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6 animate-view-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#18323B]">
            Trip memory journal
          </h1>
          <p className="mt-1 text-sm text-[#4A636C]">
            Save photographs and travel notes privately on this device — readable anytime, even offline.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add memory</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#5E7680] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search journal entries or places..."
            aria-label="Search travel memories"
            className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-[#18323B]/12 bg-white text-sm text-[#18323B]"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-[#18323B]/8 self-start">
          <button
            type="button"
            aria-pressed={viewMode === 'gallery'}
            onClick={() => setViewMode('gallery')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg cursor-pointer ${
              viewMode === 'gallery'
                ? 'bg-[#DDF3ED] text-[#06636E]'
                : 'text-[#5E7680] hover:text-[#18323B]'
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            <span>Gallery</span>
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'timeline'}
            onClick={() => setViewMode('timeline')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg cursor-pointer ${
              viewMode === 'timeline'
                ? 'bg-[#DDF3ED] text-[#06636E]'
                : 'text-[#5E7680] hover:text-[#18323B]'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Chronological</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#18323B]/8 p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-[#18323B]">
            {memories.length === 0 ? 'Your journal is ready for its first entry' : 'No matching memories'}
          </h2>
          <p className="mt-1 text-sm text-[#4A636C]">
            {memories.length === 0
              ? 'Upload a favourite travel photo and record the story while the details are still fresh.'
              : 'Try a different keyword or destination name.'}
          </p>
          {memories.length === 0 && (
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 min-h-[44px] px-5 rounded-xl bg-[#087F8C] text-white text-sm font-medium hover:bg-[#06636E] cursor-pointer"
            >
              Write first memory
            </button>
          )}
        </div>
      ) : viewMode === 'gallery' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((mem) => (
            <article
              key={mem.id}
              className="bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden flex flex-col group"
            >
              <button
                type="button"
                onClick={() => setReading(mem)}
                className="aspect-[4/3] w-full overflow-hidden block text-left cursor-pointer"
              >
                <DestinationArtwork
                  src={mem.image}
                  alt={mem.title}
                  variant={mem.artworkVariant || 'mist-hills'}
                  subtitle={mem.destination}
                  className="w-full h-full"
                  imgClassName="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </button>
              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-xs text-[#5E7680]">
                    {formatShortDate(mem.date)} · {mem.destination}
                  </p>
                  <button
                    type="button"
                    onClick={() => setReading(mem)}
                    className="mt-1 text-left cursor-pointer"
                  >
                    <h2 className="font-display text-lg font-semibold text-[#18323B] group-hover:text-[#087F8C] transition-colors">
                      {mem.title}
                    </h2>
                  </button>
                  <p className="mt-1.5 text-sm text-[#4A636C] line-clamp-3 leading-relaxed">
                    {mem.description}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#18323B]/8 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setReading(mem)}
                    className="text-xs font-semibold text-[#087F8C] hover:underline min-h-[36px] cursor-pointer"
                  >
                    Read story
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(mem)}
                      aria-label={`Edit ${mem.title}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5E7680] hover:bg-[#FAF9F4] hover:text-[#18323B] cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(mem)}
                      aria-label={`Delete ${mem.title}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#5E7680] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((mem) => (
            <article
              key={mem.id}
              className="bg-white rounded-2xl border border-[#18323B]/8 overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch"
            >
              <button
                type="button"
                onClick={() => setReading(mem)}
                className="md:col-span-4 aspect-[16/10] md:aspect-auto overflow-hidden cursor-pointer block"
              >
                <DestinationArtwork
                  src={mem.image}
                  alt={mem.title}
                  variant={mem.artworkVariant || 'mist-hills'}
                  subtitle={mem.destination}
                  className="w-full h-full"
                />
              </button>
              <div className="md:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-3">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs text-[#087F8C] font-medium">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{formatShortDate(mem.date)}</span>
                    <span className="text-[#5E7680] font-normal">
                      · {mem.destination}
                      {mem.mood ? ` · ${mem.mood}` : ''}
                    </span>
                  </p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-[#18323B]">
                    {mem.title}
                  </h2>
                  <p className="mt-2 text-sm text-[#4A636C] leading-relaxed">{mem.description}</p>
                </div>
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#18323B]/8">
                  <button
                    type="button"
                    onClick={() => openEdit(mem)}
                    className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#18323B] hover:bg-[#FAF9F4] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleting(mem)}
                    className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-[#C4462E] hover:bg-red-50 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Read Lightbox */}
      {reading && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#18323B]/55 backdrop-blur-xs md:p-6"
          onClick={() => setReading(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="read-memory-heading"
        >
          <div
            className="w-full md:max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-3xl md:rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/10] w-full overflow-hidden">
              <DestinationArtwork
                src={reading.image}
                alt={reading.title}
                variant={reading.artworkVariant || 'mist-hills'}
                className="w-full h-full"
              />
              <button
                type="button"
                onClick={() => setReading(null)}
                aria-label="Close memory reader"
                className="absolute top-3.5 right-3.5 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full bg-white/92 text-[#18323B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3">
              <p className="text-xs text-[#5E7680]">
                {formatShortDate(reading.date)} · {reading.destination}
                {reading.mood ? ` · ${reading.mood}` : ''}
              </p>
              <h2 id="read-memory-heading" className="font-display text-2xl font-semibold text-[#18323B]">
                {reading.title}
              </h2>
              <p className="text-[15px] text-[#4A636C] leading-relaxed whitespace-pre-line">
                {reading.description}
              </p>
              <div className="pt-4 border-t border-[#18323B]/8 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => openEdit(reading)}
                  className="min-h-[40px] px-4 rounded-xl bg-[#DDF3ED] text-[#06636E] text-sm font-medium cursor-pointer"
                >
                  Edit entry
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Memory Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#18323B]/45 backdrop-blur-xs md:p-6"
          onClick={() => setModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="memory-form-heading"
        >
          <div
            className="w-full md:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl md:rounded-2xl bg-white p-5 sm:p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 id="memory-form-heading" className="font-display text-xl font-semibold text-[#18323B]">
                {editing ? 'Edit travel memory' : 'New travel memory'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close memory form"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#4A636C] hover:bg-[#FAF9F4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <span className="block text-xs font-medium text-[#4A636C] mb-1.5">
                  Photograph (stored locally offline)
                </span>
                {form.image ? (
                  <div className="relative aspect-[16/9] rounded-xl overflow-hidden bg-[#FAF9F4]">
                    <img
                      src={form.image}
                      alt="Selected memory preview"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, image: undefined }))}
                      className="absolute top-2 right-2 px-3 py-1.5 rounded-lg bg-white/92 text-xs font-medium text-[#18323B] cursor-pointer"
                    >
                      Remove photo
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#18323B]/25 bg-[#FAF9F4] py-6 px-4 text-center cursor-pointer hover:bg-[#DDF3ED]/35 transition-colors">
                    <ImagePlus className="w-6 h-6 text-[#087F8C]" />
                    <span className="text-sm font-medium text-[#18323B]">
                      {uploading ? 'Optimizing image...' : 'Choose a photo from your device'}
                    </span>
                    <span className="text-xs text-[#5E7680]">
                      Optional · Automatically resized for offline IndexedDB storage
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              <div>
                <label htmlFor="mem-title" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Memory title
                </label>
                <input
                  id="mem-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g., Filter coffee above the clouds"
                  className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="mem-dest" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Destination
                  </label>
                  <input
                    id="mem-dest"
                    type="text"
                    required
                    value={form.destination}
                    onChange={(e) => setForm({ ...form, destination: e.target.value })}
                    placeholder="Kodaikanal, Tamil Nadu"
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                  />
                </div>
                <div>
                  <label htmlFor="mem-date" className="block text-xs font-medium text-[#4A636C] mb-1">
                    Visit date
                  </label>
                  <input
                    id="mem-date"
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="mem-mood" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Mood
                </label>
                <select
                  id="mem-mood"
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

              <div>
                <label htmlFor="mem-desc" className="block text-xs font-medium text-[#4A636C] mb-1">
                  Your travel note
                </label>
                <textarea
                  id="mem-desc"
                  rows={4}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Write what stood out — the route, light, flavours, or small surprises..."
                  className="w-full rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] p-3 text-sm text-[#18323B]"
                />
              </div>

              {error && <p className="text-xs text-[#C4462E]">{error}</p>}

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[42px] px-4 rounded-xl text-sm font-medium text-[#4A636C] hover:bg-[#FAF9F4] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="min-h-[42px] px-6 rounded-xl bg-[#087F8C] text-white text-sm font-semibold hover:bg-[#06636E] disabled:opacity-60 cursor-pointer"
                >
                  {editing ? 'Save changes' : 'Save memory'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#18323B]/45 backdrop-blur-xs p-4"
          onClick={() => setDeleting(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display text-lg font-semibold text-[#18323B]">
              Delete “{deleting.title}”?
            </h2>
            <p className="mt-2 text-sm text-[#4A636C]">
              This entry will be removed from local storage on this device.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className="min-h-[40px] px-4 rounded-xl text-sm font-medium text-[#4A636C] hover:bg-[#FAF9F4] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = deleting.id;
                  setDeleting(null);
                  await onDelete(id);
                  onNotify('Memory deleted.');
                }}
                className="min-h-[40px] px-4 rounded-xl bg-[#C4462E] text-white text-sm font-semibold hover:bg-red-800 cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
