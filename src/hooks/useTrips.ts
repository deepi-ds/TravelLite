import { useCallback, useState } from 'react';
import { createId, deleteItem, getAll, putItem } from '../services/storageService';
import type { ItineraryActivity, ItineraryDay, Trip, TripBundleExpenses } from '../types';
import { calculateDays } from '../utils/dateUtils';

function normalizeItineraryDays(days: ItineraryDay[], count: number): ItineraryDay[] {
  const result: ItineraryDay[] = [];
  for (let i = 1; i <= count; i++) {
    const existing = days.find((d) => d.dayNumber === i);
    result.push(
      existing ?? {
        dayNumber: i,
        title: i === 1 ? 'Arrival & First Impressions' : i === count ? 'Local Finale & Departure' : `Day ${i} Exploration`,
        activities: [],
      }
    );
  }
  return result;
}

interface TripSyncCallbacks {
  onUpsert?: (trip: Trip) => void | Promise<void>;
  onDelete?: (tripId: string) => void | Promise<void>;
}

export function useTrips(sync?: TripSyncCallbacks) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    const items = await getAll<Trip>('trips');
    items.sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));
    setTrips(items);
    setLoading(false);
  }, []);

  const replaceTrips = useCallback((items: Trip[]) => {
    const sorted = [...items].sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));
    setTrips(sorted);
    setLoading(false);
  }, []);

  const createTrip = useCallback(
    async (
      input: Omit<Trip, 'id' | 'itinerary' | 'updatedAt'> & { itinerary?: ItineraryDay[] }
    ): Promise<Trip> => {
      const duration = calculateDays(input.startDate, input.endDate);
      const newTrip: Trip = {
        ...input,
        id: createId('trip'),
        bundleExpenses: input.bundleExpenses ?? {
          foodBudget: Math.round(duration * Math.max(1, input.travellers) * 650),
          localTransport: Math.round(duration * 450),
          otherExpenses: 500,
        },
        itinerary:
          input.itinerary && input.itinerary.length > 0
            ? input.itinerary
            : normalizeItineraryDays([], duration),
        updatedAt: new Date().toISOString(),
      };
      await putItem('trips', newTrip);
      setTrips((prev) =>
        [...prev, newTrip].sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''))
      );
      void sync?.onUpsert?.(newTrip);
      return newTrip;
    },
    [sync]
  );

  const updateTrip = useCallback(
    async (updated: Trip): Promise<Trip> => {
      const duration = calculateDays(updated.startDate, updated.endDate);
      const next: Trip = {
        ...updated,
        itinerary:
          updated.itinerary.length < duration
            ? normalizeItineraryDays(updated.itinerary, duration)
            : updated.itinerary,
        updatedAt: new Date().toISOString(),
      };
      await putItem('trips', next);
      setTrips((prev) =>
        prev
          .map((t) => (t.id === next.id ? next : t))
          .sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''))
      );
      void sync?.onUpsert?.(next);
      return next;
    },
    [sync]
  );

  const removeTrip = useCallback(
    async (tripId: string) => {
      await deleteItem('trips', tripId);
      setTrips((prev) => prev.filter((t) => t.id !== tripId));
      void sync?.onDelete?.(tripId);
    },
    [sync]
  );

  const addActivity = useCallback(
    async (
      tripId: string,
      dayNumber: number,
      activityInput: Omit<ItineraryActivity, 'id'>
    ): Promise<void> => {
      const target = trips.find((t) => t.id === tripId);
      if (!target) return;
      const newAct: ItineraryActivity = {
        ...activityInput,
        id: createId('act'),
      };
      const hasDay = target.itinerary.some((d) => d.dayNumber === dayNumber);
      const itinerary = hasDay
        ? target.itinerary.map((d) =>
            d.dayNumber === dayNumber ? { ...d, activities: [...d.activities, newAct] } : d
          )
        : [
            ...target.itinerary,
            { dayNumber, title: `Day ${dayNumber} Plan`, activities: [newAct] },
          ].sort((a, b) => a.dayNumber - b.dayNumber);

      await updateTrip({ ...target, itinerary });
    },
    [trips, updateTrip]
  );

  const updateActivity = useCallback(
    async (tripId: string, dayNumber: number, activity: ItineraryActivity): Promise<void> => {
      const target = trips.find((t) => t.id === tripId);
      if (!target) return;
      const itinerary = target.itinerary.map((d) =>
        d.dayNumber === dayNumber
          ? { ...d, activities: d.activities.map((a) => (a.id === activity.id ? activity : a)) }
          : d
      );
      await updateTrip({ ...target, itinerary });
    },
    [trips, updateTrip]
  );

  const deleteActivity = useCallback(
    async (tripId: string, dayNumber: number, activityId: string): Promise<void> => {
      const target = trips.find((t) => t.id === tripId);
      if (!target) return;
      const itinerary = target.itinerary.map((d) =>
        d.dayNumber === dayNumber
          ? { ...d, activities: d.activities.filter((a) => a.id !== activityId) }
          : d
      );
      await updateTrip({ ...target, itinerary });
    },
    [trips, updateTrip]
  );

  const reorderActivity = useCallback(
    async (
      tripId: string,
      dayNumber: number,
      activityIndex: number,
      direction: 'up' | 'down'
    ): Promise<void> => {
      const target = trips.find((t) => t.id === tripId);
      if (!target) return;
      const itinerary = target.itinerary.map((d) => {
        if (d.dayNumber !== dayNumber) return d;
        const swapWith = direction === 'up' ? activityIndex - 1 : activityIndex + 1;
        if (swapWith < 0 || swapWith >= d.activities.length) return d;
        const nextActs = [...d.activities];
        const temp = nextActs[activityIndex];
        nextActs[activityIndex] = nextActs[swapWith];
        nextActs[swapWith] = temp;
        return { ...d, activities: nextActs };
      });
      await updateTrip({ ...target, itinerary });
    },
    [trips, updateTrip]
  );

  const addDay = useCallback(
    async (tripId: string, title?: string) => {
      const target = trips.find((t) => t.id === tripId);
      if (!target) return;
      const nextNum =
        target.itinerary.length > 0
          ? Math.max(...target.itinerary.map((d) => d.dayNumber)) + 1
          : 1;
      const itinerary = [
        ...target.itinerary,
        { dayNumber: nextNum, title: title?.trim() || `Day ${nextNum} Exploration`, activities: [] },
      ];
      await updateTrip({ ...target, itinerary });
    },
    [trips, updateTrip]
  );

  const updateBundleExpenses = useCallback(
    async (tripId: string, expenses: TripBundleExpenses) => {
      const target = trips.find((t) => t.id === tripId);
      if (!target) return;
      await updateTrip({ ...target, bundleExpenses: expenses });
    },
    [trips, updateTrip]
  );

  return {
    trips,
    loading,
    loadTrips,
    replaceTrips,
    createTrip,
    updateTrip,
    removeTrip,
    addActivity,
    updateActivity,
    deleteActivity,
    reorderActivity,
    addDay,
    updateBundleExpenses,
  };
}
