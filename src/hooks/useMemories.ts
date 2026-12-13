import { useCallback, useState } from 'react';
import { createId, deleteItem, getAll, putItem } from '../services/storageService';
import type { Memory } from '../types';

interface MemorySyncCallbacks {
  onUpsert?: (memory: Memory) => void | Promise<void>;
  onDelete?: (id: string) => void | Promise<void>;
}

export function useMemories(sync?: MemorySyncCallbacks) {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMemories = useCallback(async () => {
    setLoading(true);
    const items = await getAll<Memory>('memories');
    items.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    setMemories(items);
    setLoading(false);
  }, []);

  const replaceMemories = useCallback((items: Memory[]) => {
    const sorted = [...items].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    setMemories(sorted);
    setLoading(false);
  }, []);

  const addMemory = useCallback(
    async (input: Omit<Memory, 'id' | 'createdAt'>): Promise<Memory> => {
      const created: Memory = {
        ...input,
        id: createId('mem'),
        createdAt: new Date().toISOString(),
      };
      await putItem('memories', created);
      setMemories((prev) =>
        [created, ...prev].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      );
      void sync?.onUpsert?.(created);
      return created;
    },
    [sync]
  );

  const updateMemory = useCallback(
    async (updated: Memory): Promise<Memory> => {
      await putItem('memories', updated);
      setMemories((prev) =>
        prev
          .map((m) => (m.id === updated.id ? updated : m))
          .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      );
      void sync?.onUpsert?.(updated);
      return updated;
    },
    [sync]
  );

  const removeMemory = useCallback(
    async (id: string) => {
      await deleteItem('memories', id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
      void sync?.onDelete?.(id);
    },
    [sync]
  );

  return {
    memories,
    loading,
    loadMemories,
    replaceMemories,
    addMemory,
    updateMemory,
    removeMemory,
  };
}

export function compressImageFile(file: File, maxWidth = 1200, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty image data.'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
