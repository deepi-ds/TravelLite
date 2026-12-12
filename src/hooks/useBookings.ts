import { useCallback, useState } from 'react';
import { createId, deleteItem, getAll, putItem } from '../services/storageService';
import type { Booking, PaymentStatus, ReservationStatus } from '../types';

export function useBookings() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    const items = await getAll<Booking>('bookings');
    items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    setBookings(items);
    setLoading(false);
  }, []);

  const addBooking = useCallback(
    async (input: Omit<Booking, 'id' | 'createdAt'>): Promise<Booking> => {
      const created: Booking = {
        ...input,
        id: createId('bk'),
        createdAt: new Date().toISOString(),
      };
      await putItem('bookings', created);
      setBookings((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const updateBooking = useCallback(async (updated: Booking): Promise<Booking> => {
    await putItem('bookings', updated);
    setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    return updated;
  }, []);

  const updateBookingStatus = useCallback(
    async (id: string, reservationStatus: ReservationStatus, paymentStatus?: PaymentStatus) => {
      const existing = bookings.find((b) => b.id === id);
      if (!existing) return;
      await updateBooking({
        ...existing,
        reservationStatus,
        paymentStatus: paymentStatus ?? existing.paymentStatus,
      });
    },
    [bookings, updateBooking]
  );

  const linkBookingToTrip = useCallback(
    async (id: string, tripId: string | undefined) => {
      const existing = bookings.find((b) => b.id === id);
      if (!existing) return;
      await updateBooking({ ...existing, tripId });
    },
    [bookings, updateBooking]
  );

  const removeBooking = useCallback(async (id: string) => {
    await deleteItem('bookings', id);
    setBookings((prev) => prev.filter((b) => b.id !== id));
  }, []);

  return {
    bookings,
    loading,
    loadBookings,
    addBooking,
    updateBooking,
    updateBookingStatus,
    linkBookingToTrip,
    removeBooking,
  };
}
