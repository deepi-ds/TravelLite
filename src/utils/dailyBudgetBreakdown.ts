export interface DailyBudgetBreakdown {
  accommodation: number;
  food: number;
  localTransportation: number;
  sightseeingAndActivities: number;
  otherExpenses: number;
  totalDailyBudget: number;
}

interface ShareWeights {
  accommodation: number;
  food: number;
  localTransportation: number;
  sightseeingAndActivities: number;
}

function getCategoryShares(categoryKey = '', placeKind = ''): ShareWeights {
  const cat = categoryKey.toLowerCase();
  const kind = placeKind.toLowerCase();

  if (kind === 'hotel') {
    return {
      accommodation: 0.56,
      food: 0.18,
      localTransportation: 0.09,
      sightseeingAndActivities: 0.09,
    };
  }

  if (kind === 'restaurant' || cat.includes('food')) {
    return {
      accommodation: 0.38,
      food: 0.3,
      localTransportation: 0.12,
      sightseeingAndActivities: 0.12,
    };
  }

  if (
    cat.includes('adventure') ||
    cat.includes('wildlife') ||
    cat.includes('island') ||
    cat.includes('mountain') ||
    cat.includes('waterfall') ||
    cat.includes('forest')
  ) {
    return {
      accommodation: 0.4,
      food: 0.22,
      localTransportation: 0.14,
      sightseeingAndActivities: 0.16,
    };
  }

  if (
    cat.includes('historical') ||
    cat.includes('temple') ||
    cat.includes('museum') ||
    cat.includes('city')
  ) {
    return {
      accommodation: 0.41,
      food: 0.23,
      localTransportation: 0.13,
      sightseeingAndActivities: 0.15,
    };
  }

  return {
    accommodation: 0.42,
    food: 0.24,
    localTransportation: 0.12,
    sightseeingAndActivities: 0.14,
  };
}

export function calculateDailyBudgetBreakdown(
  dailyTotal: number,
  categoryKey?: string,
  placeKind?: string
): DailyBudgetBreakdown {
  const totalDailyBudget = Number.isFinite(dailyTotal) ? Math.max(0, Math.round(dailyTotal)) : 0;
  const shares = getCategoryShares(categoryKey, placeKind);

  const accommodation = Math.round(totalDailyBudget * shares.accommodation);
  const food = Math.round(totalDailyBudget * shares.food);
  const localTransportation = Math.round(totalDailyBudget * shares.localTransportation);
  const sightseeingAndActivities = Math.round(totalDailyBudget * shares.sightseeingAndActivities);
  const assigned = accommodation + food + localTransportation + sightseeingAndActivities;
  const otherExpenses = Math.max(0, totalDailyBudget - assigned);

  return {
    accommodation,
    food,
    localTransportation,
    sightseeingAndActivities,
    otherExpenses,
    totalDailyBudget: assigned + otherExpenses,
  };
}
