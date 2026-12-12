import type { Destination, DestinationCategory, TravelMood } from '../types';
import { estimateDestinationTripCost } from '../utils/budgetCalculator';

export const DESTINATION_CATEGORIES: DestinationCategory[] = [
  'Hidden waterfalls',
  'Nature spots',
  'Local food places',
  'Photography locations',
  'Historical attractions',
  'Peaceful destinations',
];

export const TRAVEL_MOODS: TravelMood[] = [
  'Peaceful',
  'Adventure',
  'Romantic',
  'Fun',
  'Photography',
  'Food Exploration',
];

export interface DestinationFilterParams {
  query: string;
  category: DestinationCategory | 'All';
  stateFilter: string;
  onlyHiddenGems: boolean;
  onlyFavourites: boolean;
  favouriteIds: string[];
  sortBy: 'featured' | 'cost-asc' | 'cost-desc' | 'crowd-low';
}

const CROWD_RANK = { low: 0, medium: 1, high: 2 };

export function filterDestinations(
  destinations: Destination[],
  params: DestinationFilterParams
): Destination[] {
  const q = params.query.trim().toLowerCase();
  const favSet = new Set(params.favouriteIds);

  const filtered = destinations.filter((dest) => {
    if (params.category !== 'All' && dest.category !== params.category) return false;
    if (params.stateFilter !== 'All' && dest.state !== params.stateFilter) return false;
    if (params.onlyHiddenGems && !dest.isHiddenGem) return false;
    if (params.onlyFavourites && !favSet.has(dest.id)) return false;
    if (q) {
      const hay = [
        dest.name,
        dest.location,
        dest.state,
        dest.category,
        dest.description,
        ...dest.moods,
        ...dest.highlights,
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (params.sortBy === 'cost-asc') {
    return [...filtered].sort((a, b) => a.estimatedCost - b.estimatedCost);
  }
  if (params.sortBy === 'cost-desc') {
    return [...filtered].sort((a, b) => b.estimatedCost - a.estimatedCost);
  }
  if (params.sortBy === 'crowd-low') {
    return [...filtered].sort((a, b) => CROWD_RANK[a.crowdLevel] - CROWD_RANK[b.crowdLevel]);
  }
  return filtered;
}

export interface MoodRecommendation {
  destination: Destination;
  estimatedTotal: number;
  breakdown: ReturnType<typeof estimateDestinationTripCost>;
  fitsBudget: boolean;
  budgetDelta: number;
  reasons: string[];
}

export function recommendByMood(
  destinations: Destination[],
  options: {
    startLocation: string;
    budget: number;
    days: number;
    travellers?: number;
    mood: TravelMood;
  }
): MoodRecommendation[] {
  const days = Math.max(1, Math.min(14, options.days || 2));
  const travellers = Math.max(1, options.travellers || 1);
  const budget = Math.max(500, options.budget || 6000);
  const startLower = options.startLocation.trim().toLowerCase();

  return destinations
    .filter((d) => !startLower || !d.name.toLowerCase().includes(startLower))
    .map((destination) => {
      const breakdown = estimateDestinationTripCost(destination.estimatedCost, days, travellers);
      const fitsBudget = breakdown.total <= budget;
      const budgetDelta = budget - breakdown.total;
      const moodIndex = destination.moods.indexOf(options.mood);
      const moodMatches = moodIndex !== -1;

      let score = 0;
      if (moodIndex === 0) score += 50;
      else if (moodMatches) score += 36;
      if (fitsBudget) score += 30;
      else score -= Math.min(25, Math.round(Math.abs(budgetDelta) / 500));

      const dayDiff = Math.abs(destination.idealDays - days);
      score += Math.max(0, 14 - dayDiff * 4);
      if (destination.isHiddenGem && (options.mood === 'Peaceful' || options.mood === 'Adventure')) {
        score += 8;
      }

      const reasons: string[] = [];
      if (moodMatches) {
        reasons.push(`Strong match for ${options.mood.toLowerCase()} travel`);
      } else {
        reasons.push(`Flexible fit known for ${destination.category.toLowerCase()}`);
      }
      reasons.push(
        fitsBudget
          ? `Estimated under your budget with roughly ₹${Math.round(budgetDelta).toLocaleString('en-IN')} headroom`
          : `Estimated ₹${Math.round(Math.abs(budgetDelta)).toLocaleString('en-IN')} above budget — consider shorter stay or shared travel`
      );
      reasons.push(
        dayDiff === 0
          ? `Ideal pace for a ${days}-day trip`
          : `Typically enjoyed in ${destination.idealDays} day${destination.idealDays > 1 ? 's' : ''}`
      );

      return {
        destination,
        estimatedTotal: breakdown.total,
        breakdown,
        fitsBudget,
        budgetDelta,
        reasons,
        score,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(({ score: _score, ...rec }) => rec);
}

export function pickSurpriseDestination(
  destinations: Destination[],
  options: {
    startLocation: string;
    budget: number;
    days: number;
    category: DestinationCategory | 'Any';
    excludeIds: string[];
  }
): {
  destination: Destination;
  breakdown: ReturnType<typeof estimateDestinationTripCost>;
  fitsBudget: boolean;
  matchReasons: string[];
  resetPool: boolean;
} {
  const days = Math.max(1, Math.min(14, options.days || 2));
  const budget = Math.max(500, options.budget || 6000);
  const startLower = options.startLocation.trim().toLowerCase();

  let pool = destinations.filter((d) => {
    if (startLower && d.name.toLowerCase().includes(startLower)) return false;
    if (options.category !== 'Any' && d.category !== options.category) return false;
    return true;
  });

  if (pool.length === 0) {
    pool = [...destinations];
  }

  // Prefer budget-compatible entries when available
  const budgetFriendly = pool.filter(
    (d) => estimateDestinationTripCost(d.estimatedCost, days, 1).total <= budget * 1.15
  );
  const candidateBase = budgetFriendly.length > 0 ? budgetFriendly : pool;

  const excluded = new Set(options.excludeIds);
  let unseen = candidateBase.filter((d) => !excluded.has(d.id));
  let resetPool = false;

  if (unseen.length === 0) {
    unseen = candidateBase;
    resetPool = true;
  }

  const chosen = unseen[Math.floor(Math.random() * unseen.length)];
  const breakdown = estimateDestinationTripCost(chosen.estimatedCost, days, 1);
  const fitsBudget = breakdown.total <= budget;

  const matchReasons: string[] = [];
  if (options.category !== 'Any' && chosen.category === options.category) {
    matchReasons.push(`Matches your preferred category: ${options.category}.`);
  } else {
    matchReasons.push(`Broadened across sample highlights in ${chosen.category.toLowerCase()}.`);
  }
  matchReasons.push(
    fitsBudget
      ? `Sample ${days}-day solo estimate fits within ₹${budget.toLocaleString('en-IN')}.`
      : `Closest sample match — consider widening the budget by ₹${(breakdown.total - budget).toLocaleString('en-IN')} or sharing costs.`
  );
  if (chosen.isHiddenGem) {
    matchReasons.push(`Flagged as a quieter hidden gem with typically ${chosen.crowdLevel} sample crowd levels.`);
  } else {
    matchReasons.push(`Well-connected destination suited for a ${days}-day route from ${options.startLocation || 'your city'}.`);
  }
  matchReasons.push(`Best visited during ${chosen.bestMonths} for ${chosen.moods.slice(0, 2).join(' & ').toLowerCase()} moods.`);

  return {
    destination: chosen,
    breakdown,
    fitsBudget,
    matchReasons,
    resetPool,
  };
}
