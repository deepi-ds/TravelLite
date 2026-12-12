import React, { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { PackingItem } from '../types';

interface PackingChecklistProps {
  items: PackingItem[];
  onAdd: (name: string, category: PackingItem['category']) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onClearPacked: () => void;
}

const CATEGORIES: PackingItem['category'][] = [
  'Clothing',
  'Footwear',
  'Weather Gear',
  'Essentials',
  'Documents',
  'Health',
];

export const PackingChecklist: React.FC<PackingChecklistProps> = ({
  items,
  onAdd,
  onToggle,
  onRemove,
  onClearPacked,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<PackingItem['category']>('Essentials');
  const [filter, setFilter] = useState<'all' | 'todo' | 'packed'>('all');
  const [error, setError] = useState('');

  const packedCount = items.filter((i) => i.isPacked).length;
  const percent = items.length > 0 ? Math.round((packedCount / items.length) * 100) : 0;

  const visibleItems = items.filter((item) => {
    if (filter === 'todo') return !item.isPacked;
    if (filter === 'packed') return item.isPacked;
    return true;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter an item name before adding.');
      return;
    }
    setError('');
    onAdd(trimmed, category);
    setName('');
  };

  return (
    <section className="bg-white rounded-2xl border border-[#18323B]/8 p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#18323B]">Packing checklist</h2>
          <p className="text-xs text-[#5E7680] mt-0.5 tabular-nums">
            {packedCount} of {items.length} items packed ({percent}%) · Saved offline
          </p>
        </div>
        {packedCount > 0 && (
          <button
            type="button"
            onClick={onClearPacked}
            className="text-xs font-medium text-[#C4462E] hover:underline min-h-[36px] cursor-pointer whitespace-nowrap"
          >
            Remove packed
          </button>
        )}
      </div>

      <div className="mt-3 h-2 rounded-full bg-[#FAF9F4] overflow-hidden">
        <div
          className="h-full rounded-full bg-[#087F8C] transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex flex-col sm:flex-row gap-2.5" noValidate>
        <input
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError('');
          }}
          placeholder="Add item (e.g., Sunglasses, Torch)"
          aria-label="New packing item name"
          className="flex-1 min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3.5 text-sm text-[#18323B] placeholder:text-[#5E7680]"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as PackingItem['category'])}
          aria-label="Packing item category"
          className="min-h-[44px] rounded-xl border border-[#18323B]/15 bg-[#FAF9F4] px-3 text-sm text-[#18323B] sm:w-40"
        >
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#087F8C] text-white text-sm font-medium hover:bg-[#06636E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add</span>
        </button>
      </form>
      {error && <p className="mt-1.5 text-xs text-[#C4462E]">{error}</p>}

      <div className="mt-4 inline-flex items-center gap-1 p-1 rounded-xl bg-[#FAF9F4]" role="tablist">
        {(
          [
            { id: 'all', label: `All (${items.length})` },
            { id: 'todo', label: `To pack (${items.length - packedCount})` },
            { id: 'packed', label: `Packed (${packedCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filter === tab.id}
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
              filter === tab.id
                ? 'bg-white text-[#18323B] shadow-2xs'
                : 'text-[#5E7680] hover:text-[#18323B]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {visibleItems.length === 0 ? (
        <p className="mt-5 py-6 text-center text-sm text-[#5E7680]">
          {items.length === 0
            ? 'Your packing checklist is empty. Add items above or pick from the suggested outfits.'
            : 'No items match this filter.'}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[#18323B]/8">
          {visibleItems.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
              <button
                type="button"
                onClick={() => onToggle(item.id)}
                className="flex items-center gap-3 flex-1 min-w-0 text-left min-h-[44px] cursor-pointer"
              >
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                    item.isPacked
                      ? 'bg-[#087F8C] border-[#087F8C] text-white'
                      : 'border-[#18323B]/25 bg-white'
                  }`}
                >
                  {item.isPacked && <Check className="w-3.5 h-3.5" />}
                </span>
                <span className="min-w-0">
                  <span
                    className={`block text-sm ${
                      item.isPacked ? 'line-through text-[#5E7680]' : 'text-[#18323B] font-medium'
                    }`}
                  >
                    {item.name}
                  </span>
                  <span className="block text-xs text-[#5E7680]">{item.category}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label={`Remove ${item.name}`}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#5E7680] hover:bg-red-50 hover:text-red-700 shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
