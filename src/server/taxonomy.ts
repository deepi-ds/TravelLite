export interface CountryRecord {
  id: string;
  country_name: string;
  country_code: string;
  continent: string;
  currency_code: string;
  base_daily_usd: number;
  best_season?: string;
  hub_lat: number;
  hub_lng: number;
  hub_city: string;
}

export interface RegionRecord {
  id: string;
  region_name: string;
  country_id: string;
  country_code: string;
  continent: string;
  query_hint: string;
}

export interface StateRecord {
  id: string;
  state_name: string;
  country_id: string;
  country_code: string;
  region_id?: string;
  region_name?: string;
  is_union_territory?: boolean;
}

export interface CityRecord {
  id: string;
  city_name: string;
  state_id: string;
  state_name: string;
  country_id: string;
  country_code: string;
  country_name: string;
  continent: string;
  latitude: number;
  longitude: number;
  featured?: boolean;
  is_hidden_hub?: boolean;
  categories?: string[];
  best_season?: string;
  suggested_days?: number;
}

export interface CategoryRecord {
  id: string;
  category_name: string;
  description: string;
  google_types: string[];
  osm_tags: string[];
  keywords: string[];
  search_term: string;
  hidden_gem_friendly: boolean;
  travel_styles: string[];
}

export const CONTINENTS: string[] = [
  'South Asia',
  'East Asia',
  'Southeast Asia',
  'Middle East',
  'Europe',
  'North America',
  'South America',
  'Africa',
  'Oceania',
  'Central Asia',
  'Central America',
  'Caribbean',
];

export const COUNTRIES: CountryRecord[] = [
  // South Asia
  { id: 'in', country_name: 'India', country_code: 'IN', continent: 'South Asia', currency_code: 'INR', base_daily_usd: 42, best_season: 'Oct–Mar (plains/coast) · Apr–Jun (Himalayas)', hub_lat: 28.6139, hub_lng: 77.209, hub_city: 'New Delhi' },
  { id: 'np', country_name: 'Nepal', country_code: 'NP', continent: 'South Asia', currency_code: 'NPR', base_daily_usd: 38, best_season: 'Oct–Dec & Mar–May', hub_lat: 27.7172, hub_lng: 85.324, hub_city: 'Kathmandu' },
  { id: 'lk', country_name: 'Sri Lanka', country_code: 'LK', continent: 'South Asia', currency_code: 'LKR', base_daily_usd: 52, best_season: 'Dec–Apr (west/south) · May–Sep (east)', hub_lat: 6.9271, hub_lng: 79.8612, hub_city: 'Colombo' },
  { id: 'bt', country_name: 'Bhutan', country_code: 'BT', continent: 'South Asia', currency_code: 'BTN', base_daily_usd: 185, best_season: 'Mar–May & Sep–Nov', hub_lat: 27.4728, hub_lng: 89.639, hub_city: 'Thimphu' },
  { id: 'mv', country_name: 'Maldives', country_code: 'MV', continent: 'South Asia', currency_code: 'MVR', base_daily_usd: 195, best_season: 'Nov–Apr', hub_lat: 4.1755, hub_lng: 73.5093, hub_city: 'Malé' },
  { id: 'pk', country_name: 'Pakistan', country_code: 'PK', continent: 'South Asia', currency_code: 'PKR', base_daily_usd: 36, best_season: 'May–Oct (northern valleys)', hub_lat: 33.6844, hub_lng: 73.0479, hub_city: 'Islamabad' },
  { id: 'bd', country_name: 'Bangladesh', country_code: 'BD', continent: 'South Asia', currency_code: 'BDT', base_daily_usd: 36, best_season: 'Nov–Feb', hub_lat: 23.8103, hub_lng: 90.4125, hub_city: 'Dhaka' },

  // East Asia
  { id: 'jp', country_name: 'Japan', country_code: 'JP', continent: 'East Asia', currency_code: 'JPY', base_daily_usd: 148, best_season: 'Mar–May & Oct–Nov', hub_lat: 35.6762, hub_lng: 139.6503, hub_city: 'Tokyo' },
  { id: 'kr', country_name: 'South Korea', country_code: 'KR', continent: 'East Asia', currency_code: 'KRW', base_daily_usd: 122, best_season: 'Apr–Jun & Sep–Nov', hub_lat: 37.5665, hub_lng: 126.978, hub_city: 'Seoul' },
  { id: 'tw', country_name: 'Taiwan', country_code: 'TW', continent: 'East Asia', currency_code: 'TWD', base_daily_usd: 96, best_season: 'Oct–Apr', hub_lat: 25.033, hub_lng: 121.5654, hub_city: 'Taipei' },
  { id: 'mn', country_name: 'Mongolia', country_code: 'MN', continent: 'East Asia', currency_code: 'MNT', base_daily_usd: 82, best_season: 'Jun–Sep', hub_lat: 47.8864, hub_lng: 106.9057, hub_city: 'Ulaanbaatar' },
  { id: 'hk', country_name: 'Hong Kong', country_code: 'HK', continent: 'East Asia', currency_code: 'HKD', base_daily_usd: 155, best_season: 'Oct–Dec', hub_lat: 22.3193, hub_lng: 114.1694, hub_city: 'Hong Kong' },

  // Southeast Asia
  { id: 'id', country_name: 'Indonesia', country_code: 'ID', continent: 'Southeast Asia', currency_code: 'IDR', base_daily_usd: 58, best_season: 'Apr–Oct', hub_lat: -8.4095, hub_lng: 115.1889, hub_city: 'Bali' },
  { id: 'th', country_name: 'Thailand', country_code: 'TH', continent: 'Southeast Asia', currency_code: 'THB', base_daily_usd: 64, best_season: 'Nov–Feb', hub_lat: 13.7563, hub_lng: 100.5018, hub_city: 'Bangkok' },
  { id: 'sg', country_name: 'Singapore', country_code: 'SG', continent: 'Southeast Asia', currency_code: 'SGD', base_daily_usd: 165, best_season: 'Feb–Aug', hub_lat: 1.3521, hub_lng: 103.8198, hub_city: 'Singapore' },
  { id: 'my', country_name: 'Malaysia', country_code: 'MY', continent: 'Southeast Asia', currency_code: 'MYR', base_daily_usd: 66, best_season: 'Mar–Oct', hub_lat: 3.139, hub_lng: 101.6869, hub_city: 'Kuala Lumpur' },
  { id: 'ph', country_name: 'Philippines', country_code: 'PH', continent: 'Southeast Asia', currency_code: 'PHP', base_daily_usd: 62, best_season: 'Dec–May', hub_lat: 14.5995, hub_lng: 120.9842, hub_city: 'Manila' },
  { id: 'kh', country_name: 'Cambodia', country_code: 'KH', continent: 'Southeast Asia', currency_code: 'KHR', base_daily_usd: 46, best_season: 'Nov–Mar', hub_lat: 13.3633, hub_lng: 103.8564, hub_city: 'Siem Reap' },
  { id: 'la', country_name: 'Laos', country_code: 'LA', continent: 'Southeast Asia', currency_code: 'LAK', base_daily_usd: 44, best_season: 'Nov–Feb', hub_lat: 19.8833, hub_lng: 102.1347, hub_city: 'Luang Prabang' },

  // Middle East
  { id: 'ae', country_name: 'United Arab Emirates', country_code: 'AE', continent: 'Middle East', currency_code: 'AED', base_daily_usd: 185, best_season: 'Nov–Mar', hub_lat: 25.2048, hub_lng: 55.2708, hub_city: 'Dubai' },
  { id: 'om', country_name: 'Oman', country_code: 'OM', continent: 'Middle East', currency_code: 'OMR', base_daily_usd: 138, best_season: 'Oct–Apr', hub_lat: 23.588, hub_lng: 58.3829, hub_city: 'Muscat' },
  { id: 'jo', country_name: 'Jordan', country_code: 'JO', continent: 'Middle East', currency_code: 'JOD', base_daily_usd: 118, best_season: 'Mar–May & Sep–Nov', hub_lat: 31.9454, hub_lng: 35.9284, hub_city: 'Amman' },
  { id: 'qa', country_name: 'Qatar', country_code: 'QA', continent: 'Middle East', currency_code: 'QAR', base_daily_usd: 170, best_season: 'Nov–Mar', hub_lat: 25.2854, hub_lng: 51.531, hub_city: 'Doha' },
  { id: 'sa', country_name: 'Saudi Arabia', country_code: 'SA', continent: 'Middle East', currency_code: 'SAR', base_daily_usd: 145, best_season: 'Nov–Feb', hub_lat: 24.7136, hub_lng: 46.6753, hub_city: 'Riyadh' },
  { id: 'tr', country_name: 'Turkey', country_code: 'TR', continent: 'Middle East', currency_code: 'TRY', base_daily_usd: 86, best_season: 'Apr–Jun & Sep–Oct', hub_lat: 41.0082, hub_lng: 28.9784, hub_city: 'Istanbul' },

  // Europe
  { id: 'fr', country_name: 'France', country_code: 'FR', continent: 'Europe', currency_code: 'EUR', base_daily_usd: 190, best_season: 'Apr–Jun & Sep–Oct', hub_lat: 48.8566, hub_lng: 2.3522, hub_city: 'Paris' },
  { id: 'ch', country_name: 'Switzerland', country_code: 'CH', continent: 'Europe', currency_code: 'CHF', base_daily_usd: 265, best_season: 'Jun–Sep (hiking) · Dec–Mar (snow)', hub_lat: 46.6863, hub_lng: 7.8632, hub_city: 'Interlaken' },
  { id: 'it', country_name: 'Italy', country_code: 'IT', continent: 'Europe', currency_code: 'EUR', base_daily_usd: 178, best_season: 'Apr–Jun & Sep–Oct', hub_lat: 41.9028, hub_lng: 12.4964, hub_city: 'Rome' },
  { id: 'es', country_name: 'Spain', country_code: 'ES', continent: 'Europe', currency_code: 'EUR', base_daily_usd: 152, best_season: 'Apr–Jun & Sep–Nov', hub_lat: 41.3874, hub_lng: 2.1686, hub_city: 'Barcelona' },
  { id: 'gb', country_name: 'United Kingdom', country_code: 'GB', continent: 'Europe', currency_code: 'GBP', base_daily_usd: 205, best_season: 'May–Sep', hub_lat: 51.5072, hub_lng: -0.1276, hub_city: 'London' },
  { id: 'de', country_name: 'Germany', country_code: 'DE', continent: 'Europe', currency_code: 'EUR', base_daily_usd: 162, best_season: 'May–Sep', hub_lat: 48.1351, hub_lng: 11.582, hub_city: 'Munich' },
  { id: 'at', country_name: 'Austria', country_code: 'AT', continent: 'Europe', currency_code: 'EUR', base_daily_usd: 172, best_season: 'May–Sep & Dec–Mar', hub_lat: 47.5622, hub_lng: 13.6493, hub_city: 'Hallstatt' },
  { id: 'gr', country_name: 'Greece', country_code: 'GR', continent: 'Europe', currency_code: 'EUR', base_daily_usd: 148, best_season: 'May–Jun & Sep–Oct', hub_lat: 37.9838, hub_lng: 23.7275, hub_city: 'Athens' },
  { id: 'pt', country_name: 'Portugal', country_code: 'PT', continent: 'Europe', currency_code: 'EUR', base_daily_usd: 136, best_season: 'Apr–Oct', hub_lat: 38.7223, hub_lng: -9.1393, hub_city: 'Lisbon' },
  { id: 'nl', country_name: 'Netherlands', country_code: 'NL', continent: 'Europe', currency_code: 'EUR', base_daily_usd: 185, best_season: 'Apr–Sep', hub_lat: 52.3676, hub_lng: 4.9041, hub_city: 'Amsterdam' },
  { id: 'no', country_name: 'Norway', country_code: 'NO', continent: 'Europe', currency_code: 'NOK', base_daily_usd: 235, best_season: 'Jun–Aug (fjords) · Nov–Feb (aurora)', hub_lat: 60.3913, hub_lng: 5.3221, hub_city: 'Bergen' },
  { id: 'is', country_name: 'Iceland', country_code: 'IS', continent: 'Europe', currency_code: 'ISK', base_daily_usd: 255, best_season: 'Jun–Aug & Sep–Mar', hub_lat: 64.1466, hub_lng: -21.9426, hub_city: 'Reykjavík' },
  { id: 'hr', country_name: 'Croatia', country_code: 'HR', continent: 'Europe', currency_code: 'EUR', base_daily_usd: 135, best_season: 'May–Jun & Sep–Oct', hub_lat: 42.6507, hub_lng: 18.0944, hub_city: 'Dubrovnik' },
  { id: 'cz', country_name: 'Czechia', country_code: 'CZ', continent: 'Europe', currency_code: 'CZK', base_daily_usd: 118, best_season: 'Apr–Jun & Sep–Oct', hub_lat: 50.0755, hub_lng: 14.4378, hub_city: 'Prague' },
  { id: 'ie', country_name: 'Ireland', country_code: 'IE', continent: 'Europe', currency_code: 'EUR', base_daily_usd: 182, best_season: 'May–Sep', hub_lat: 53.3498, hub_lng: -6.2603, hub_city: 'Dublin' },
  { id: 'se', country_name: 'Sweden', country_code: 'SE', continent: 'Europe', currency_code: 'SEK', base_daily_usd: 192, best_season: 'Jun–Aug', hub_lat: 59.3293, hub_lng: 18.0686, hub_city: 'Stockholm' },

  // North America
  { id: 'us', country_name: 'United States', country_code: 'US', continent: 'North America', currency_code: 'USD', base_daily_usd: 228, best_season: 'Apr–Jun & Sep–Oct', hub_lat: 40.7128, hub_lng: -74.006, hub_city: 'New York' },
  { id: 'ca', country_name: 'Canada', country_code: 'CA', continent: 'North America', currency_code: 'CAD', base_daily_usd: 186, best_season: 'Jun–Sep & Dec–Mar', hub_lat: 51.1784, hub_lng: -115.5708, hub_city: 'Banff' },
  { id: 'mx', country_name: 'Mexico', country_code: 'MX', continent: 'North America', currency_code: 'MXN', base_daily_usd: 92, best_season: 'Nov–Apr', hub_lat: 19.4326, hub_lng: -99.1332, hub_city: 'Mexico City' },

  // Central America & Caribbean
  { id: 'cr', country_name: 'Costa Rica', country_code: 'CR', continent: 'Central America', currency_code: 'CRC', base_daily_usd: 132, best_season: 'Dec–Apr', hub_lat: 10.4678, hub_lng: -84.6427, hub_city: 'La Fortuna' },
  { id: 'jm', country_name: 'Jamaica', country_code: 'JM', continent: 'Caribbean', currency_code: 'JMD', base_daily_usd: 145, best_season: 'Nov–Apr', hub_lat: 18.4762, hub_lng: -77.8939, hub_city: 'Montego Bay' },

  // South America
  { id: 'pe', country_name: 'Peru', country_code: 'PE', continent: 'South America', currency_code: 'PEN', base_daily_usd: 78, best_season: 'May–Sep', hub_lat: -13.5319, hub_lng: -71.9675, hub_city: 'Cusco' },
  { id: 'br', country_name: 'Brazil', country_code: 'BR', continent: 'South America', currency_code: 'BRL', base_daily_usd: 94, best_season: 'Apr–Oct', hub_lat: -22.9068, hub_lng: -43.1729, hub_city: 'Rio de Janeiro' },
  { id: 'ar', country_name: 'Argentina', country_code: 'AR', continent: 'South America', currency_code: 'ARS', base_daily_usd: 98, best_season: 'Oct–Apr', hub_lat: -34.6037, hub_lng: -58.3816, hub_city: 'Buenos Aires' },
  { id: 'cl', country_name: 'Chile', country_code: 'CL', continent: 'South America', currency_code: 'CLP', base_daily_usd: 118, best_season: 'Nov–Mar', hub_lat: -33.4489, hub_lng: -70.6693, hub_city: 'Santiago' },
  { id: 'co', country_name: 'Colombia', country_code: 'CO', continent: 'South America', currency_code: 'COP', base_daily_usd: 68, best_season: 'Dec–Mar & Jul–Aug', hub_lat: 10.391, hub_lng: -75.4794, hub_city: 'Cartagena' },
  { id: 'ec', country_name: 'Ecuador', country_code: 'EC', continent: 'South America', currency_code: 'USD', base_daily_usd: 76, best_season: 'Jun–Sep', hub_lat: -0.1807, hub_lng: -78.4678, hub_city: 'Quito' },

  // Africa
  { id: 'ma', country_name: 'Morocco', country_code: 'MA', continent: 'Africa', currency_code: 'MAD', base_daily_usd: 76, best_season: 'Mar–May & Sep–Nov', hub_lat: 31.6295, hub_lng: -7.9811, hub_city: 'Marrakesh' },
  { id: 'za', country_name: 'South Africa', country_code: 'ZA', continent: 'Africa', currency_code: 'ZAR', base_daily_usd: 112, best_season: 'Nov–Mar (Cape) · May–Sep (safari)', hub_lat: -33.9249, hub_lng: 18.4241, hub_city: 'Cape Town' },
  { id: 'eg', country_name: 'Egypt', country_code: 'EG', continent: 'Africa', currency_code: 'EGP', base_daily_usd: 64, best_season: 'Oct–Apr', hub_lat: 30.0444, hub_lng: 31.2357, hub_city: 'Cairo' },
  { id: 'ke', country_name: 'Kenya', country_code: 'KE', continent: 'Africa', currency_code: 'KES', base_daily_usd: 145, best_season: 'Jun–Oct & Jan–Feb', hub_lat: -1.2921, hub_lng: 36.8219, hub_city: 'Nairobi' },
  { id: 'tz', country_name: 'Tanzania', country_code: 'TZ', continent: 'Africa', currency_code: 'TZS', base_daily_usd: 158, best_season: 'Jun–Oct', hub_lat: -6.1659, hub_lng: 39.2026, hub_city: 'Zanzibar' },
  { id: 'mu', country_name: 'Mauritius', country_code: 'MU', continent: 'Africa', currency_code: 'MUR', base_daily_usd: 140, best_season: 'May–Dec', hub_lat: -20.1609, hub_lng: 57.5012, hub_city: 'Port Louis' },

  // Oceania
  { id: 'au', country_name: 'Australia', country_code: 'AU', continent: 'Oceania', currency_code: 'AUD', base_daily_usd: 196, best_season: 'Sep–Nov & Mar–May', hub_lat: -33.8688, hub_lng: 151.2093, hub_city: 'Sydney' },
  { id: 'nz', country_name: 'New Zealand', country_code: 'NZ', continent: 'Oceania', currency_code: 'NZD', base_daily_usd: 188, best_season: 'Nov–Apr', hub_lat: -45.0312, hub_lng: 168.6626, hub_city: 'Queenstown' },
  { id: 'fj', country_name: 'Fiji', country_code: 'FJ', continent: 'Oceania', currency_code: 'FJD', base_daily_usd: 168, best_season: 'May–Oct', hub_lat: -17.7765, hub_lng: 177.4356, hub_city: 'Nadi' },

  // Central Asia
  { id: 'uz', country_name: 'Uzbekistan', country_code: 'UZ', continent: 'Central Asia', currency_code: 'UZS', base_daily_usd: 56, best_season: 'Apr–Jun & Sep–Oct', hub_lat: 39.6542, hub_lng: 66.9597, hub_city: 'Samarkand' },
  { id: 'kz', country_name: 'Kazakhstan', country_code: 'KZ', continent: 'Central Asia', currency_code: 'KZT', base_daily_usd: 74, best_season: 'May–Sep', hub_lat: 43.222, hub_lng: 76.8512, hub_city: 'Almaty' },
  { id: 'ge', country_name: 'Georgia', country_code: 'GE', continent: 'Europe', currency_code: 'GEL', base_daily_usd: 68, best_season: 'May–Oct', hub_lat: 41.7151, hub_lng: 44.8271, hub_city: 'Tbilisi' },
];

export const REGIONS: RegionRecord[] = [
  // India geographical regions
  { id: 'in-north', region_name: 'North India', country_id: 'in', country_code: 'IN', continent: 'South Asia', query_hint: 'North India Himalayas Rajasthan' },
  { id: 'in-south', region_name: 'South India', country_id: 'in', country_code: 'IN', continent: 'South Asia', query_hint: 'South India Kerala Tamil Nadu Karnataka' },
  { id: 'in-east', region_name: 'East India', country_id: 'in', country_code: 'IN', continent: 'South Asia', query_hint: 'East India Darjeeling Odisha Sikkim' },
  { id: 'in-west', region_name: 'West India', country_id: 'in', country_code: 'IN', continent: 'South Asia', query_hint: 'West India Goa Maharashtra Gujarat' },
  { id: 'in-northeast', region_name: 'Northeast India', country_id: 'in', country_code: 'IN', continent: 'South Asia', query_hint: 'Northeast India Meghalaya Assam Arunachal' },
  { id: 'in-central', region_name: 'Central India', country_id: 'in', country_code: 'IN', continent: 'South Asia', query_hint: 'Central India Madhya Pradesh Chhattisgarh' },
  { id: 'in-islands', region_name: 'Indian Islands & UTs', country_id: 'in', country_code: 'IN', continent: 'South Asia', query_hint: 'Andaman Nicobar Lakshadweep' },
  // Global macro regions for structured dropdown navigation
  { id: 'reg-west-europe', region_name: 'Western & Alpine Europe', country_id: 'fr', country_code: 'FR', continent: 'Europe', query_hint: 'Paris Swiss Alps Austria' },
  { id: 'reg-med-europe', region_name: 'Mediterranean Europe', country_id: 'it', country_code: 'IT', continent: 'Europe', query_hint: 'Italy Greece Spain Croatia' },
  { id: 'reg-nordics', region_name: 'Nordic Europe', country_id: 'no', country_code: 'NO', continent: 'Europe', query_hint: 'Norway fjords Iceland' },
  { id: 'reg-kanto-kansai', region_name: 'Japan Honshu & Hokkaido', country_id: 'jp', country_code: 'JP', continent: 'East Asia', query_hint: 'Tokyo Kyoto Mount Fuji' },
  { id: 'reg-bali-java', region_name: 'Indonesian Archipelago', country_id: 'id', country_code: 'ID', continent: 'Southeast Asia', query_hint: 'Bali Ubud Lombok Java' },
  { id: 'reg-us-east-west', region_name: 'US Coasts & National Parks', country_id: 'us', country_code: 'US', continent: 'North America', query_hint: 'New York California Grand Canyon' },
  { id: 'reg-andes', region_name: 'Andes & Patagonia', country_id: 'pe', country_code: 'PE', continent: 'South America', query_hint: 'Cusco Machu Picchu Patagonia' },
  { id: 'reg-gulf', region_name: 'Arabian Peninsula', country_id: 'ae', country_code: 'AE', continent: 'Middle East', query_hint: 'Dubai Abu Dhabi Muscat' },
  { id: 'reg-north-africa', region_name: 'North Africa', country_id: 'ma', country_code: 'MA', continent: 'Africa', query_hint: 'Marrakesh Chefchaouen Cairo' },
  { id: 'reg-aus-nz', region_name: 'Australia & New Zealand', country_id: 'nz', country_code: 'NZ', continent: 'Oceania', query_hint: 'Queenstown Sydney Great Barrier Reef' },
];

export const STATES: StateRecord[] = [
  // ALL 28 INDIAN STATES
  { id: 'in-ap', state_name: 'Andhra Pradesh', country_id: 'in', country_code: 'IN', region_id: 'in-south', region_name: 'South India' },
  { id: 'in-ar', state_name: 'Arunachal Pradesh', country_id: 'in', country_code: 'IN', region_id: 'in-northeast', region_name: 'Northeast India' },
  { id: 'in-as', state_name: 'Assam', country_id: 'in', country_code: 'IN', region_id: 'in-northeast', region_name: 'Northeast India' },
  { id: 'in-br', state_name: 'Bihar', country_id: 'in', country_code: 'IN', region_id: 'in-east', region_name: 'East India' },
  { id: 'in-cg', state_name: 'Chhattisgarh', country_id: 'in', country_code: 'IN', region_id: 'in-central', region_name: 'Central India' },
  { id: 'in-ga', state_name: 'Goa', country_id: 'in', country_code: 'IN', region_id: 'in-west', region_name: 'West India' },
  { id: 'in-gj', state_name: 'Gujarat', country_id: 'in', country_code: 'IN', region_id: 'in-west', region_name: 'West India' },
  { id: 'in-hr', state_name: 'Haryana', country_id: 'in', country_code: 'IN', region_id: 'in-north', region_name: 'North India' },
  { id: 'in-hp', state_name: 'Himachal Pradesh', country_id: 'in', country_code: 'IN', region_id: 'in-north', region_name: 'North India' },
  { id: 'in-jh', state_name: 'Jharkhand', country_id: 'in', country_code: 'IN', region_id: 'in-east', region_name: 'East India' },
  { id: 'in-ka', state_name: 'Karnataka', country_id: 'in', country_code: 'IN', region_id: 'in-south', region_name: 'South India' },
  { id: 'in-kl', state_name: 'Kerala', country_id: 'in', country_code: 'IN', region_id: 'in-south', region_name: 'South India' },
  { id: 'in-mp', state_name: 'Madhya Pradesh', country_id: 'in', country_code: 'IN', region_id: 'in-central', region_name: 'Central India' },
  { id: 'in-mh', state_name: 'Maharashtra', country_id: 'in', country_code: 'IN', region_id: 'in-west', region_name: 'West India' },
  { id: 'in-mn', state_name: 'Manipur', country_id: 'in', country_code: 'IN', region_id: 'in-northeast', region_name: 'Northeast India' },
  { id: 'in-ml', state_name: 'Meghalaya', country_id: 'in', country_code: 'IN', region_id: 'in-northeast', region_name: 'Northeast India' },
  { id: 'in-mz', state_name: 'Mizoram', country_id: 'in', country_code: 'IN', region_id: 'in-northeast', region_name: 'Northeast India' },
  { id: 'in-nl', state_name: 'Nagaland', country_id: 'in', country_code: 'IN', region_id: 'in-northeast', region_name: 'Northeast India' },
  { id: 'in-od', state_name: 'Odisha', country_id: 'in', country_code: 'IN', region_id: 'in-east', region_name: 'East India' },
  { id: 'in-pb', state_name: 'Punjab', country_id: 'in', country_code: 'IN', region_id: 'in-north', region_name: 'North India' },
  { id: 'in-rj', state_name: 'Rajasthan', country_id: 'in', country_code: 'IN', region_id: 'in-north', region_name: 'North India' },
  { id: 'in-sk', state_name: 'Sikkim', country_id: 'in', country_code: 'IN', region_id: 'in-northeast', region_name: 'Northeast India' },
  { id: 'in-tn', state_name: 'Tamil Nadu', country_id: 'in', country_code: 'IN', region_id: 'in-south', region_name: 'South India' },
  { id: 'in-ts', state_name: 'Telangana', country_id: 'in', country_code: 'IN', region_id: 'in-south', region_name: 'South India' },
  { id: 'in-tr', state_name: 'Tripura', country_id: 'in', country_code: 'IN', region_id: 'in-northeast', region_name: 'Northeast India' },
  { id: 'in-up', state_name: 'Uttar Pradesh', country_id: 'in', country_code: 'IN', region_id: 'in-north', region_name: 'North India' },
  { id: 'in-uk', state_name: 'Uttarakhand', country_id: 'in', country_code: 'IN', region_id: 'in-north', region_name: 'North India' },
  { id: 'in-wb', state_name: 'West Bengal', country_id: 'in', country_code: 'IN', region_id: 'in-east', region_name: 'East India' },
  // ALL 8 INDIAN UNION TERRITORIES
  { id: 'in-an', state_name: 'Andaman and Nicobar Islands', country_id: 'in', country_code: 'IN', region_id: 'in-islands', region_name: 'Indian Islands & UTs', is_union_territory: true },
  { id: 'in-ch', state_name: 'Chandigarh', country_id: 'in', country_code: 'IN', region_id: 'in-north', region_name: 'North India', is_union_territory: true },
  { id: 'in-dn', state_name: 'Dadra and Nagar Haveli and Daman and Diu', country_id: 'in', country_code: 'IN', region_id: 'in-west', region_name: 'West India', is_union_territory: true },
  { id: 'in-dl', state_name: 'Delhi', country_id: 'in', country_code: 'IN', region_id: 'in-north', region_name: 'North India', is_union_territory: true },
  { id: 'in-jk', state_name: 'Jammu and Kashmir', country_id: 'in', country_code: 'IN', region_id: 'in-north', region_name: 'North India', is_union_territory: true },
  { id: 'in-la', state_name: 'Ladakh', country_id: 'in', country_code: 'IN', region_id: 'in-north', region_name: 'North India', is_union_territory: true },
  { id: 'in-ld', state_name: 'Lakshadweep', country_id: 'in', country_code: 'IN', region_id: 'in-islands', region_name: 'Indian Islands & UTs', is_union_territory: true },
  { id: 'in-py', state_name: 'Puducherry', country_id: 'in', country_code: 'IN', region_id: 'in-south', region_name: 'South India', is_union_territory: true },

  // Selected International Provinces / States / Regions
  { id: 'fr-idf', state_name: 'Île-de-France', country_id: 'fr', country_code: 'FR', region_id: 'reg-west-europe', region_name: 'Western & Alpine Europe' },
  { id: 'fr-pac', state_name: 'Provence-Alpes-Côte d’Azur', country_id: 'fr', country_code: 'FR', region_id: 'reg-med-europe', region_name: 'Mediterranean Europe' },
  { id: 'fr-ara', state_name: 'Auvergne-Rhône-Alpes', country_id: 'fr', country_code: 'FR', region_id: 'reg-west-europe', region_name: 'Western & Alpine Europe' },
  { id: 'ch-be', state_name: 'Bern', country_id: 'ch', country_code: 'CH', region_id: 'reg-west-europe', region_name: 'Western & Alpine Europe' },
  { id: 'ch-vs', state_name: 'Valais', country_id: 'ch', country_code: 'CH', region_id: 'reg-west-europe', region_name: 'Western & Alpine Europe' },
  { id: 'ch-lu', state_name: 'Lucerne', country_id: 'ch', country_code: 'CH', region_id: 'reg-west-europe', region_name: 'Western & Alpine Europe' },
  { id: 'ch-zh', state_name: 'Zurich', country_id: 'ch', country_code: 'CH', region_id: 'reg-west-europe', region_name: 'Western & Alpine Europe' },
  { id: 'jp-13', state_name: 'Tokyo', country_id: 'jp', country_code: 'JP', region_id: 'reg-kanto-kansai', region_name: 'Japan Honshu & Hokkaido' },
  { id: 'jp-26', state_name: 'Kyoto', country_id: 'jp', country_code: 'JP', region_id: 'reg-kanto-kansai', region_name: 'Japan Honshu & Hokkaido' },
  { id: 'jp-27', state_name: 'Osaka', country_id: 'jp', country_code: 'JP', region_id: 'reg-kanto-kansai', region_name: 'Japan Honshu & Hokkaido' },
  { id: 'jp-01', state_name: 'Hokkaido', country_id: 'jp', country_code: 'JP', region_id: 'reg-kanto-kansai', region_name: 'Japan Honshu & Hokkaido' },
  { id: 'id-ba', state_name: 'Bali', country_id: 'id', country_code: 'ID', region_id: 'reg-bali-java', region_name: 'Indonesian Archipelago' },
  { id: 'id-nb', state_name: 'West Nusa Tenggara', country_id: 'id', country_code: 'ID', region_id: 'reg-bali-java', region_name: 'Indonesian Archipelago' },
  { id: 'id-yo', state_name: 'Yogyakarta', country_id: 'id', country_code: 'ID', region_id: 'reg-bali-java', region_name: 'Indonesian Archipelago' },
  { id: 'us-ny', state_name: 'New York', country_id: 'us', country_code: 'US', region_id: 'reg-us-east-west', region_name: 'US Coasts & National Parks' },
  { id: 'us-ca', state_name: 'California', country_id: 'us', country_code: 'US', region_id: 'reg-us-east-west', region_name: 'US Coasts & National Parks' },
  { id: 'us-az', state_name: 'Arizona', country_id: 'us', country_code: 'US', region_id: 'reg-us-east-west', region_name: 'US Coasts & National Parks' },
  { id: 'us-hi', state_name: 'Hawaii', country_id: 'us', country_code: 'US', region_id: 'reg-us-east-west', region_name: 'US Coasts & National Parks' },
  { id: 'it-la', state_name: 'Lazio', country_id: 'it', country_code: 'IT', region_id: 'reg-med-europe', region_name: 'Mediterranean Europe' },
  { id: 'it-to', state_name: 'Tuscany', country_id: 'it', country_code: 'IT', region_id: 'reg-med-europe', region_name: 'Mediterranean Europe' },
  { id: 'it-ca', state_name: 'Campania', country_id: 'it', country_code: 'IT', region_id: 'reg-med-europe', region_name: 'Mediterranean Europe' },
  { id: 'it-ve', state_name: 'Veneto', country_id: 'it', country_code: 'IT', region_id: 'reg-med-europe', region_name: 'Mediterranean Europe' },
  { id: 'es-ct', state_name: 'Catalonia', country_id: 'es', country_code: 'ES', region_id: 'reg-med-europe', region_name: 'Mediterranean Europe' },
  { id: 'es-an', state_name: 'Andalusia', country_id: 'es', country_code: 'ES', region_id: 'reg-med-europe', region_name: 'Mediterranean Europe' },
  { id: 'gb-eng', state_name: 'England', country_id: 'gb', country_code: 'GB' },
  { id: 'gb-sct', state_name: 'Scotland', country_id: 'gb', country_code: 'GB' },
  { id: 'at-oo', state_name: 'Upper Austria', country_id: 'at', country_code: 'AT', region_id: 'reg-west-europe', region_name: 'Western & Alpine Europe' },
  { id: 'at-sz', state_name: 'Salzburg', country_id: 'at', country_code: 'AT', region_id: 'reg-west-europe', region_name: 'Western & Alpine Europe' },
  { id: 'th-10', state_name: 'Bangkok', country_id: 'th', country_code: 'TH' },
  { id: 'th-50', state_name: 'Chiang Mai', country_id: 'th', country_code: 'TH' },
  { id: 'th-81', state_name: 'Krabi', country_id: 'th', country_code: 'TH' },
  { id: 'ae-du', state_name: 'Dubai', country_id: 'ae', country_code: 'AE', region_id: 'reg-gulf', region_name: 'Arabian Peninsula' },
  { id: 'ae-az', state_name: 'Abu Dhabi', country_id: 'ae', country_code: 'AE', region_id: 'reg-gulf', region_name: 'Arabian Peninsula' },
  { id: 'au-nsw', state_name: 'New South Wales', country_id: 'au', country_code: 'AU', region_id: 'reg-aus-nz', region_name: 'Australia & New Zealand' },
  { id: 'au-qld', state_name: 'Queensland', country_id: 'au', country_code: 'AU', region_id: 'reg-aus-nz', region_name: 'Australia & New Zealand' },
  { id: 'nz-ota', state_name: 'Otago', country_id: 'nz', country_code: 'NZ', region_id: 'reg-aus-nz', region_name: 'Australia & New Zealand' },
  { id: 'ca-ab', state_name: 'Alberta', country_id: 'ca', country_code: 'CA' },
  { id: 'ca-bc', state_name: 'British Columbia', country_id: 'ca', country_code: 'CA' },
  { id: 'ma-ms', state_name: 'Marrakesh-Safi', country_id: 'ma', country_code: 'MA', region_id: 'reg-north-africa', region_name: 'North Africa' },
  { id: 'ma-tt', state_name: 'Tanger-Tétouan-Al Hoceïma', country_id: 'ma', country_code: 'MA', region_id: 'reg-north-africa', region_name: 'North Africa' },
  { id: 'pe-cus', state_name: 'Cusco', country_id: 'pe', country_code: 'PE', region_id: 'reg-andes', region_name: 'Andes & Patagonia' },
  { id: 'za-wc', state_name: 'Western Cape', country_id: 'za', country_code: 'ZA' },
  { id: 'gr-sm', state_name: 'South Aegean', country_id: 'gr', country_code: 'GR', region_id: 'reg-med-europe', region_name: 'Mediterranean Europe' },
  { id: 'no-vl', state_name: 'Vestland', country_id: 'no', country_code: 'NO', region_id: 'reg-nordics', region_name: 'Nordic Europe' },
  { id: 'tr-50', state_name: 'Nevşehir (Cappadocia)', country_id: 'tr', country_code: 'TR' },
];

export const CITIES: CityRecord[] = [
  // Pan-India gateway hubs (for dropdown cascades, browse bootstrap & distance origin matching — search is unrestricted globally)
  { id: 'city-ooty', city_name: 'Ooty', state_id: 'in-tn', state_name: 'Tamil Nadu', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 11.4102, longitude: 76.695, featured: true, categories: ['mountains-hill-stations', 'gardens-botanical-parks', 'lakes-rivers'], best_season: 'Mar–Jun & Sep–Nov', suggested_days: 3 },
  { id: 'city-kodaikanal', city_name: 'Kodaikanal', state_id: 'in-tn', state_name: 'Tamil Nadu', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 10.2381, longitude: 77.4892, categories: ['mountains-hill-stations', 'lakes-rivers', 'forests-nature-parks'], best_season: 'Oct–Jun', suggested_days: 3 },
  { id: 'city-chennai', city_name: 'Chennai', state_id: 'in-tn', state_name: 'Tamil Nadu', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 13.0827, longitude: 80.2707, categories: ['beaches-coastal', 'temples-religious-heritage', 'local-food'], best_season: 'Nov–Feb', suggested_days: 2 },
  { id: 'city-munnar', city_name: 'Munnar', state_id: 'in-kl', state_name: 'Kerala', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 10.0889, longitude: 77.0595, featured: true, categories: ['mountains-hill-stations', 'waterfalls', 'photography-locations'], best_season: 'Sep–May', suggested_days: 3 },
  { id: 'city-kochi', city_name: 'Kochi', state_id: 'in-kl', state_name: 'Kerala', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 9.9312, longitude: 76.2673, categories: ['historical-monuments', 'beaches-coastal', 'local-food'], best_season: 'Oct–Mar', suggested_days: 2 },
  { id: 'city-bengaluru', city_name: 'Bengaluru', state_id: 'in-ka', state_name: 'Karnataka', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 12.9716, longitude: 77.5946, categories: ['gardens-botanical-parks', 'city-sightseeing', 'local-food'], best_season: 'Oct–Feb', suggested_days: 2 },
  { id: 'city-manali', city_name: 'Manali', state_id: 'in-hp', state_name: 'Himachal Pradesh', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 32.2432, longitude: 77.1892, featured: true, categories: ['mountains-hill-stations', 'adventure-outdoor', 'lakes-rivers'], best_season: 'Mar–Jun & Dec–Feb', suggested_days: 4 },
  { id: 'city-shimla', city_name: 'Shimla', state_id: 'in-hp', state_name: 'Himachal Pradesh', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 31.1048, longitude: 77.1734, categories: ['mountains-hill-stations', 'historical-monuments', 'family-attractions'], best_season: 'Mar–Jun & Dec–Feb', suggested_days: 3 },
  { id: 'city-srinagar', city_name: 'Srinagar', state_id: 'in-jk', state_name: 'Jammu and Kashmir', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 34.0837, longitude: 74.7973, featured: true, categories: ['lakes-rivers', 'mountains-hill-stations', 'gardens-botanical-parks'], best_season: 'Apr–Oct', suggested_days: 5 },
  { id: 'city-leh', city_name: 'Leh', state_id: 'in-la', state_name: 'Ladakh', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 34.1526, longitude: 77.5771, categories: ['mountains-hill-stations', 'adventure-outdoor', 'photography-locations'], best_season: 'May–Sep', suggested_days: 6 },
  { id: 'city-jaipur', city_name: 'Jaipur', state_id: 'in-rj', state_name: 'Rajasthan', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 26.9124, longitude: 75.7873, featured: true, categories: ['historical-monuments', 'shopping-destinations', 'museums-cultural'], best_season: 'Oct–Mar', suggested_days: 3 },
  { id: 'city-udaipur', city_name: 'Udaipur', state_id: 'in-rj', state_name: 'Rajasthan', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 24.5854, longitude: 73.7125, categories: ['lakes-rivers', 'historical-monuments', 'photography-locations'], best_season: 'Sep–Mar', suggested_days: 3 },
  { id: 'city-shillong', city_name: 'Shillong', state_id: 'in-ml', state_name: 'Meghalaya', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 25.5788, longitude: 91.8933, featured: true, is_hidden_hub: true, categories: ['waterfalls', 'mountains-hill-stations', 'hidden-gems'], best_season: 'Oct–May', suggested_days: 5 },
  { id: 'city-panaji', city_name: 'Goa', state_id: 'in-ga', state_name: 'Goa', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 15.4909, longitude: 73.8278, featured: true, categories: ['beaches-coastal', 'local-food', 'historical-monuments'], best_season: 'Nov–Feb', suggested_days: 4 },
  { id: 'city-mumbai', city_name: 'Mumbai', state_id: 'in-mh', state_name: 'Maharashtra', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 19.076, longitude: 72.8777, categories: ['city-sightseeing', 'beaches-coastal', 'local-food'], best_season: 'Nov–Feb', suggested_days: 3 },
  { id: 'city-delhi', city_name: 'New Delhi', state_id: 'in-dl', state_name: 'Delhi', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 28.6139, longitude: 77.209, categories: ['historical-monuments', 'museums-cultural', 'local-food'], best_season: 'Oct–Mar', suggested_days: 3 },
  { id: 'city-varanasi', city_name: 'Varanasi', state_id: 'in-up', state_name: 'Uttar Pradesh', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 25.3176, longitude: 82.9739, categories: ['temples-religious-heritage', 'lakes-rivers', 'museums-cultural'], best_season: 'Nov–Feb', suggested_days: 3 },
  { id: 'city-rishikesh', city_name: 'Rishikesh', state_id: 'in-uk', state_name: 'Uttarakhand', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 30.0869, longitude: 78.2676, categories: ['adventure-outdoor', 'temples-religious-heritage', 'lakes-rivers'], best_season: 'Sep–Nov & Feb–May', suggested_days: 3 },
  { id: 'city-darjeeling', city_name: 'Darjeeling', state_id: 'in-wb', state_name: 'West Bengal', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 27.041, longitude: 88.2663, categories: ['mountains-hill-stations', 'photography-locations', 'villages-rural-tourism'], best_season: 'Mar–May & Oct–Dec', suggested_days: 3 },
  { id: 'city-gangtok', city_name: 'Gangtok', state_id: 'in-sk', state_name: 'Sikkim', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 27.3389, longitude: 88.6065, is_hidden_hub: true, categories: ['mountains-hill-stations', 'temples-religious-heritage', 'lakes-rivers'], best_season: 'Mar–May & Oct–Dec', suggested_days: 4 },
  { id: 'city-tawang', city_name: 'Tawang', state_id: 'in-ar', state_name: 'Arunachal Pradesh', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 27.5859, longitude: 91.8594, is_hidden_hub: true, categories: ['hidden-gems', 'mountains-hill-stations', 'temples-religious-heritage'], best_season: 'Mar–Oct', suggested_days: 5 },
  { id: 'city-portblair', city_name: 'Port Blair', state_id: 'in-an', state_name: 'Andaman and Nicobar Islands', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 11.6234, longitude: 92.7265, categories: ['islands', 'beaches-coastal', 'adventure-outdoor'], best_season: 'Nov–May', suggested_days: 5 },
  { id: 'city-hyderabad', city_name: 'Hyderabad', state_id: 'in-ts', state_name: 'Telangana', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 17.385, longitude: 78.4867, categories: ['historical-monuments', 'local-food', 'shopping-destinations'], best_season: 'Oct–Feb', suggested_days: 2 },
  { id: 'city-kolkata', city_name: 'Kolkata', state_id: 'in-wb', state_name: 'West Bengal', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 22.5726, longitude: 88.3639, categories: ['museums-cultural', 'historical-monuments', 'local-food'], best_season: 'Oct–Feb', suggested_days: 3 },
  { id: 'city-kaziranga', city_name: 'Kaziranga', state_id: 'in-as', state_name: 'Assam', country_id: 'in', country_code: 'IN', country_name: 'India', continent: 'South Asia', latitude: 26.5775, longitude: 93.1711, categories: ['wildlife-birdwatching', 'forests-nature-parks'], best_season: 'Nov–Apr', suggested_days: 3 },

  // Global gateway cities across all continents
  { id: 'city-paris', city_name: 'Paris', state_id: 'fr-idf', state_name: 'Île-de-France', country_id: 'fr', country_code: 'FR', country_name: 'France', continent: 'Europe', latitude: 48.8566, longitude: 2.3522, featured: true, categories: ['famous-tourist-attractions', 'museums-cultural', 'city-sightseeing', 'local-food'], best_season: 'Apr–Jun & Sep–Oct', suggested_days: 4 },
  { id: 'city-tokyo', city_name: 'Tokyo', state_id: 'jp-13', state_name: 'Tokyo', country_id: 'jp', country_code: 'JP', country_name: 'Japan', continent: 'East Asia', latitude: 35.6762, longitude: 139.6503, featured: true, categories: ['city-sightseeing', 'local-food', 'shopping-destinations', 'temples-religious-heritage'], best_season: 'Mar–May & Oct–Nov', suggested_days: 5 },
  { id: 'city-kyoto', city_name: 'Kyoto', state_id: 'jp-26', state_name: 'Kyoto', country_id: 'jp', country_code: 'JP', country_name: 'Japan', continent: 'East Asia', latitude: 35.0116, longitude: 135.7681, categories: ['temples-religious-heritage', 'gardens-botanical-parks', 'photography-locations'], best_season: 'Mar–May & Nov', suggested_days: 3 },
  { id: 'city-ubud', city_name: 'Bali', state_id: 'id-ba', state_name: 'Bali', country_id: 'id', country_code: 'ID', country_name: 'Indonesia', continent: 'Southeast Asia', latitude: -8.5069, longitude: 115.2625, featured: true, categories: ['islands', 'beaches-coastal', 'waterfalls', 'temples-religious-heritage'], best_season: 'Apr–Oct', suggested_days: 5 },
  { id: 'city-interlaken', city_name: 'Interlaken', state_id: 'ch-be', state_name: 'Bern', country_id: 'ch', country_code: 'CH', country_name: 'Switzerland', continent: 'Europe', latitude: 46.6863, longitude: 7.8632, featured: true, categories: ['mountains-hill-stations', 'lakes-rivers', 'adventure-outdoor'], best_season: 'Jun–Sep & Dec–Mar', suggested_days: 4 },
  { id: 'city-nyc', city_name: 'New York', state_id: 'us-ny', state_name: 'New York', country_id: 'us', country_code: 'US', country_name: 'United States', continent: 'North America', latitude: 40.7128, longitude: -74.006, featured: true, categories: ['city-sightseeing', 'famous-tourist-attractions', 'museums-cultural', 'shopping-destinations'], best_season: 'Apr–Jun & Sep–Nov', suggested_days: 5 },
  { id: 'city-london', city_name: 'London', state_id: 'gb-eng', state_name: 'England', country_id: 'gb', country_code: 'GB', country_name: 'United Kingdom', continent: 'Europe', latitude: 51.5072, longitude: -0.1276, categories: ['city-sightseeing', 'museums-cultural', 'historical-monuments'], best_season: 'May–Sep', suggested_days: 4 },
  { id: 'city-rome', city_name: 'Rome', state_id: 'it-la', state_name: 'Lazio', country_id: 'it', country_code: 'IT', country_name: 'Italy', continent: 'Europe', latitude: 41.9028, longitude: 12.4964, categories: ['historical-monuments', 'famous-tourist-attractions', 'local-food'], best_season: 'Apr–Jun & Sep–Oct', suggested_days: 4 },
  { id: 'city-barcelona', city_name: 'Barcelona', state_id: 'es-ct', state_name: 'Catalonia', country_id: 'es', country_code: 'ES', country_name: 'Spain', continent: 'Europe', latitude: 41.3874, longitude: 2.1686, categories: ['city-sightseeing', 'beaches-coastal', 'local-food'], best_season: 'May–Jun & Sep–Oct', suggested_days: 4 },
  { id: 'city-dubai', city_name: 'Dubai', state_id: 'ae-du', state_name: 'Dubai', country_id: 'ae', country_code: 'AE', country_name: 'United Arab Emirates', continent: 'Middle East', latitude: 25.2048, longitude: 55.2708, featured: true, categories: ['city-sightseeing', 'shopping-destinations', 'family-attractions'], best_season: 'Nov–Mar', suggested_days: 4 },
  { id: 'city-singapore', city_name: 'Singapore', state_id: '', state_name: 'Singapore', country_id: 'sg', country_code: 'SG', country_name: 'Singapore', continent: 'Southeast Asia', latitude: 1.3521, longitude: 103.8198, categories: ['gardens-botanical-parks', 'family-attractions', 'local-food'], best_season: 'Feb–Aug', suggested_days: 3 },
  { id: 'city-sydney', city_name: 'Sydney', state_id: 'au-nsw', state_name: 'New South Wales', country_id: 'au', country_code: 'AU', country_name: 'Australia', continent: 'Oceania', latitude: -33.8688, longitude: 151.2093, categories: ['beaches-coastal', 'city-sightseeing', 'famous-tourist-attractions'], best_season: 'Sep–Nov & Mar–May', suggested_days: 4 },
  { id: 'city-queenstown', city_name: 'Queenstown', state_id: 'nz-ota', state_name: 'Otago', country_id: 'nz', country_code: 'NZ', country_name: 'New Zealand', continent: 'Oceania', latitude: -45.0312, longitude: 168.6626, categories: ['adventure-outdoor', 'lakes-rivers', 'mountains-hill-stations'], best_season: 'Nov–Apr', suggested_days: 4 },
  { id: 'city-cusco', city_name: 'Cusco', state_id: 'pe-cus', state_name: 'Cusco', country_id: 'pe', country_code: 'PE', country_name: 'Peru', continent: 'South America', latitude: -13.5319, longitude: -71.9675, featured: true, categories: ['historical-monuments', 'mountains-hill-stations', 'adventure-outdoor'], best_season: 'May–Sep', suggested_days: 4 },
  { id: 'city-capetown', city_name: 'Cape Town', state_id: 'za-wc', state_name: 'Western Cape', country_id: 'za', country_code: 'ZA', country_name: 'South Africa', continent: 'Africa', latitude: -33.9249, longitude: 18.4241, featured: true, categories: ['mountains-hill-stations', 'beaches-coastal', 'wildlife-birdwatching'], best_season: 'Nov–Mar', suggested_days: 5 },
  { id: 'city-marrakesh', city_name: 'Marrakesh', state_id: 'ma-ms', state_name: 'Marrakesh-Safi', country_id: 'ma', country_code: 'MA', country_name: 'Morocco', continent: 'Africa', latitude: 31.6295, longitude: -7.9811, categories: ['shopping-destinations', 'historical-monuments', 'local-food'], best_season: 'Mar–May & Sep–Nov', suggested_days: 3 },
  { id: 'city-hallstatt', city_name: 'Hallstatt', state_id: 'at-oo', state_name: 'Upper Austria', country_id: 'at', country_code: 'AT', country_name: 'Austria', continent: 'Europe', latitude: 47.5622, longitude: 13.6493, is_hidden_hub: true, categories: ['villages-rural-tourism', 'lakes-rivers', 'photography-locations'], best_season: 'May–Oct', suggested_days: 2 },
  { id: 'city-santorini', city_name: 'Santorini', state_id: 'gr-sm', state_name: 'South Aegean', country_id: 'gr', country_code: 'GR', country_name: 'Greece', continent: 'Europe', latitude: 36.3932, longitude: 25.4615, categories: ['islands', 'beaches-coastal', 'photography-locations'], best_season: 'May–Jun & Sep–Oct', suggested_days: 3 },
  { id: 'city-banff', city_name: 'Banff', state_id: 'ca-ab', state_name: 'Alberta', country_id: 'ca', country_code: 'CA', country_name: 'Canada', continent: 'North America', latitude: 51.1784, longitude: -115.5708, categories: ['mountains-hill-stations', 'forests-nature-parks', 'wildlife-birdwatching'], best_season: 'Jun–Sep', suggested_days: 4 },
  { id: 'city-chiangmai', city_name: 'Chiang Mai', state_id: 'th-50', state_name: 'Chiang Mai', country_id: 'th', country_code: 'TH', country_name: 'Thailand', continent: 'Southeast Asia', latitude: 18.7883, longitude: 98.9853, categories: ['temples-religious-heritage', 'local-food', 'mountains-hill-stations'], best_season: 'Nov–Feb', suggested_days: 4 },
  { id: 'city-chefchaouen', city_name: 'Chefchaouen', state_id: 'ma-tt', state_name: 'Tanger-Tétouan-Al Hoceïma', country_id: 'ma', country_code: 'MA', country_name: 'Morocco', continent: 'Africa', latitude: 35.1688, longitude: -5.2636, is_hidden_hub: true, categories: ['hidden-gems', 'photography-locations', 'villages-rural-tourism'], best_season: 'Mar–May & Sep–Nov', suggested_days: 2 },
  { id: 'city-cappadocia', city_name: 'Göreme', state_id: 'tr-50', state_name: 'Nevşehir (Cappadocia)', country_id: 'tr', country_code: 'TR', country_name: 'Turkey', continent: 'Middle East', latitude: 38.6431, longitude: 34.8289, categories: ['photography-locations', 'adventure-outdoor', 'historical-monuments'], best_season: 'Apr–Jun & Sep–Oct', suggested_days: 3 },
];

export const DESTINATION_CATEGORIES: CategoryRecord[] = [
  {
    id: 'mountains-hill-stations',
    category_name: 'Mountains and hill stations',
    description: 'Highland ridges, alpine peaks, mountain passes, and cool hill retreats.',
    google_types: ['natural_feature', 'hiking_area', 'national_park'],
    osm_tags: ['natural=peak', 'natural=ridge', 'tourism=viewpoint'],
    keywords: ['mountain', 'hill', 'peak', 'ridge', 'alps', 'valley', 'pass', 'summit', 'glacier', 'ghat', 'plateau', 'highland', 'hill station', 'viewpoint'],
    search_term: 'mountain hill station viewpoint',
    hidden_gem_friendly: true,
    travel_styles: ['nature', 'adventure', 'peaceful', 'photography'],
  },
  {
    id: 'beaches-coastal',
    category_name: 'Beaches and coastal destinations',
    description: 'Sandy coves, coastal promenades, cliffs, and shoreline bays.',
    google_types: ['beach', 'marina'],
    osm_tags: ['natural=beach', 'natural=coastline', 'natural=bay'],
    keywords: ['beach', 'coast', 'coastal', 'bay', 'cove', 'shore', 'sea', 'ocean', 'lighthouse', 'harbour', 'harbor', 'cliff', 'lagoon', 'promenade', 'pier'],
    search_term: 'beach coastal bay',
    hidden_gem_friendly: true,
    travel_styles: ['nature', 'peaceful', 'family', 'romantic'],
  },
  {
    id: 'waterfalls',
    category_name: 'Waterfalls',
    description: 'Cascading falls, forest plunges, and scenic canyon rapids.',
    google_types: ['tourist_attraction', 'natural_feature'],
    osm_tags: ['waterway=waterfall'],
    keywords: ['waterfall', 'falls', 'cascade', 'rapids', 'chasm', 'gorge', 'plunge'],
    search_term: 'waterfall falls',
    hidden_gem_friendly: true,
    travel_styles: ['nature', 'adventure', 'photography'],
  },
  {
    id: 'lakes-rivers',
    category_name: 'Lakes and rivers',
    description: 'Glacial lakes, backwaters, river ghats, fjords, and reservoirs.',
    google_types: ['natural_feature', 'park'],
    osm_tags: ['natural=water', 'water=lake', 'waterway=river'],
    keywords: ['lake', 'river', 'backwater', 'reservoir', 'dam', 'pond', 'fjord', 'canal', 'estuary', 'ghat', 'waterfall', 'loch', 'tarn', 'spring', 'waterfront'],
    search_term: 'lake river waterfront',
    hidden_gem_friendly: true,
    travel_styles: ['nature', 'peaceful', 'romantic', 'family'],
  },
  {
    id: 'forests-nature-parks',
    category_name: 'Forests and nature parks',
    description: 'National parks, biosphere reserves, woodlands, and protected trails.',
    google_types: ['national_park', 'state_park', 'park'],
    osm_tags: ['leisure=nature_reserve', 'boundary=national_park', 'landuse=forest'],
    keywords: ['forest', 'national park', 'reserve', 'woodland', 'jungle', 'rainforest', 'biosphere', 'canyon', 'grove', 'pine', 'bamboo', 'nature park', 'ecopark'],
    search_term: 'national park forest reserve',
    hidden_gem_friendly: true,
    travel_styles: ['nature', 'adventure', 'family'],
  },
  {
    id: 'wildlife-birdwatching',
    category_name: 'Wildlife and birdwatching locations',
    description: 'Safari sanctuaries, wetland bird reserves, and marine habitats.',
    google_types: ['wildlife_park', 'wildlife_refuge', 'zoo', 'aquarium'],
    osm_tags: ['tourism=zoo', 'leisure=nature_reserve'],
    keywords: ['wildlife', 'sanctuary', 'safari', 'bird', 'tiger', 'elephant', 'rhino', 'aquarium', 'zoo', 'wetland', 'marine park', 'conservation', 'fauna'],
    search_term: 'wildlife sanctuary bird reserve',
    hidden_gem_friendly: true,
    travel_styles: ['nature', 'family', 'photography'],
  },
  {
    id: 'temples-religious-heritage',
    category_name: 'Temples and religious heritage',
    description: 'Ancient temples, monasteries, cathedrals, mosques, and pilgrimage sites.',
    google_types: ['hindu_temple', 'church', 'mosque', 'buddhist_temple', 'synagogue', 'place_of_worship'],
    osm_tags: ['amenity=place_of_worship'],
    keywords: ['temple', 'monastery', 'church', 'cathedral', 'basilica', 'mosque', 'shrine', 'pagoda', 'stupa', 'gurudwara', 'abbey', 'synagogue', 'gompa', 'chapel', 'ashram', 'sacred', 'pilgrim'],
    search_term: 'temple shrine monastery heritage',
    hidden_gem_friendly: true,
    travel_styles: ['historical', 'cultural', 'peaceful'],
  },
  {
    id: 'historical-monuments',
    category_name: 'Historical monuments',
    description: 'Forts, palaces, archaeological ruins, castles, and heritage landmarks.',
    google_types: ['historical_landmark', 'historical_place', 'monument'],
    osm_tags: ['historic=monument', 'historic=castle', 'historic=fort', 'historic=ruins'],
    keywords: ['fort', 'palace', 'castle', 'monument', 'ruins', 'citadel', 'memorial', 'heritage', 'ancient', 'archaeological', 'tomb', 'mausoleum', 'arch', 'tower', 'historic', 'unesco', 'gate'],
    search_term: 'historical monument fort palace',
    hidden_gem_friendly: true,
    travel_styles: ['historical', 'cultural', 'photography'],
  },
  {
    id: 'museums-cultural',
    category_name: 'Museums and cultural attractions',
    description: 'Art galleries, heritage museums, theatres, and living cultural quarters.',
    google_types: ['museum', 'art_gallery', 'cultural_landmark', 'performing_arts_theater'],
    osm_tags: ['tourism=museum', 'tourism=gallery', 'amenity=arts_centre'],
    keywords: ['museum', 'gallery', 'cultural', 'culture', 'theatre', 'theater', 'opera', 'library', 'craft', 'exhibition', 'art', 'folk', 'science centre', 'heritage centre'],
    search_term: 'museum art gallery cultural',
    hidden_gem_friendly: true,
    travel_styles: ['historical', 'cultural', 'family'],
  },
  {
    id: 'adventure-outdoor',
    category_name: 'Adventure and outdoor experiences',
    description: 'Trekking trails, rafting rivers, skiing slopes, caves, and climbing zones.',
    google_types: ['hiking_area', 'adventure_sports_center', 'ski_resort', 'campground'],
    osm_tags: ['sport=climbing', 'natural=cave_entrance', 'tourism=camp_site'],
    keywords: ['trek', 'trail', 'hiking', 'hike', 'rafting', 'ski', 'paragliding', 'diving', 'snorkel', 'kayak', 'cave', 'camp', 'climb', 'adventure', 'zip', 'cable car', 'gondola', 'safari'],
    search_term: 'hiking trail adventure outdoor',
    hidden_gem_friendly: true,
    travel_styles: ['adventure', 'nature'],
  },
  {
    id: 'photography-locations',
    category_name: 'Photography locations',
    description: 'Sunrise viewpoints, dramatic architecture, scenic bridges, and vistas.',
    google_types: ['observation_deck', 'scenic_spot', 'tourist_attraction'],
    osm_tags: ['tourism=viewpoint'],
    keywords: ['viewpoint', 'lookout', 'overlook', 'sunset', 'sunrise', 'panorama', 'panoramic', 'observation', 'bridge', 'vista', 'scenic', 'skyline', 'terrace', 'photogenic'],
    search_term: 'scenic viewpoint overlook sunrise',
    hidden_gem_friendly: true,
    travel_styles: ['photography', 'nature', 'romantic'],
  },
  {
    id: 'shopping-destinations',
    category_name: 'Shopping destinations',
    description: 'Historic bazaars, artisan craft markets, shopping streets, and districts.',
    google_types: ['market', 'shopping_mall', 'gift_shop'],
    osm_tags: ['amenity=marketplace', 'shop=mall'],
    keywords: ['market', 'bazaar', 'bazar', 'souk', 'souq', 'shopping', 'mall', 'arcade', 'street market', 'craft', 'textile', 'silk', 'antique', 'flea market', 'plaza'],
    search_term: 'local market bazaar shopping',
    hidden_gem_friendly: false,
    travel_styles: ['city', 'cultural', 'family'],
  },
  {
    id: 'local-food',
    category_name: 'Local food destinations',
    description: 'Regional eateries, street-food alleys, historic cafés, and spice estates.',
    google_types: ['restaurant', 'cafe', 'bakery', 'food_court'],
    osm_tags: ['amenity=restaurant', 'amenity=cafe', 'amenity=food_court'],
    keywords: ['food', 'restaurant', 'cafe', 'coffee', 'tea', 'bakery', 'cuisine', 'street food', 'kitchen', 'bistro', 'diner', 'brewery', 'vineyard', 'winery', 'spice', 'chocolate', 'ramen', 'izakaya', 'eatery'],
    search_term: 'local food restaurant cafe market',
    hidden_gem_friendly: true,
    travel_styles: ['food', 'cultural', 'city'],
  },
  {
    id: 'famous-tourist-attractions',
    category_name: 'Famous tourist attractions',
    description: 'Iconic landmarks, world heritage monuments, and signature sights.',
    google_types: ['tourist_attraction', 'cultural_landmark'],
    osm_tags: ['tourism=attraction'],
    keywords: ['famous', 'iconic', 'landmark', 'tower', 'bridge', 'square', 'monument', 'palace', 'attraction', 'world heritage', 'wonder', 'statue'],
    search_term: 'famous tourist attractions landmarks',
    hidden_gem_friendly: false,
    travel_styles: ['city', 'historical', 'family', 'photography'],
  },
  {
    id: 'hidden-gems',
    category_name: 'Hidden gems',
    description: 'Lesser-known natural spots, quiet heritage corners, and offbeat trails.',
    google_types: ['hiking_area', 'historical_place', 'park'],
    osm_tags: ['tourism=viewpoint', 'waterway=waterfall', 'natural=spring'],
    keywords: ['hidden', 'quiet', 'offbeat', 'secret', 'lesser-known', 'secluded', 'hamlet', 'cove', 'viewpoint', 'trail', 'stepwell', 'ruin', 'cascade', 'meadow'],
    search_term: 'hidden gem quiet viewpoint offbeat',
    hidden_gem_friendly: true,
    travel_styles: ['peaceful', 'nature', 'photography', 'adventure'],
  },
  {
    id: 'villages-rural-tourism',
    category_name: 'Villages and rural tourism',
    description: 'Traditional hamlets, terraced farms, tea/coffee estates, and craft towns.',
    google_types: ['farm', 'locality'],
    osm_tags: ['place=village', 'place=hamlet'],
    keywords: ['village', 'hamlet', 'rural', 'farm', 'estate', 'plantation', 'tea garden', 'vineyard', 'township', 'pastoral', 'countryside', 'fishing village', 'artisan'],
    search_term: 'scenic traditional village rural',
    hidden_gem_friendly: true,
    travel_styles: ['peaceful', 'cultural', 'photography'],
  },
  {
    id: 'islands',
    category_name: 'Islands',
    description: 'Tropical archipelagos, river islands, volcanic islets, and atolls.',
    google_types: ['natural_feature', 'beach'],
    osm_tags: ['place=island', 'place=islet'],
    keywords: ['island', 'islet', 'archipelago', 'atoll', 'peninsula', 'key', 'cay', 'isle', 'reef'],
    search_term: 'island archipelago beach',
    hidden_gem_friendly: true,
    travel_styles: ['nature', 'romantic', 'adventure', 'peaceful'],
  },
  {
    id: 'gardens-botanical-parks',
    category_name: 'Gardens and botanical parks',
    description: 'Botanical collections, rose terraces, royal gardens, and city arboretums.',
    google_types: ['botanical_garden', 'garden', 'park'],
    osm_tags: ['leisure=garden', 'leisure=park'],
    keywords: ['garden', 'botanical', 'arboretum', 'rose', 'conservatory', 'orchid', 'floral', 'park', 'blossom', 'tulip', 'greenhouse', 'meadow'],
    search_term: 'botanical garden park',
    hidden_gem_friendly: true,
    travel_styles: ['nature', 'family', 'peaceful', 'photography'],
  },
  {
    id: 'family-attractions',
    category_name: 'Family attractions',
    description: 'Accessible parks, zoos, aquariums, science museums, and heritage rides.',
    google_types: ['amusement_park', 'aquarium', 'zoo', 'park', 'museum'],
    osm_tags: ['tourism=theme_park', 'tourism=aquarium', 'tourism=zoo'],
    keywords: ['family', 'theme park', 'amusement', 'zoo', 'aquarium', 'planetarium', 'science', 'water park', 'toy train', 'ferris', 'botanical', 'playground', 'boating'],
    search_term: 'family attraction park aquarium',
    hidden_gem_friendly: false,
    travel_styles: ['family', 'city'],
  },
  {
    id: 'city-sightseeing',
    category_name: 'City sightseeing',
    description: 'Old towns, riverfront boulevards, historic quarters, and civic squares.',
    google_types: ['plaza', 'tourist_attraction', 'locality'],
    osm_tags: ['place=square', 'place=quarter', 'place=city'],
    keywords: ['city', 'town', 'old town', 'quarter', 'district', 'square', 'plaza', 'boulevard', 'avenue', 'downtown', 'skyline', 'promenade', 'centre', 'center', 'neighborhood', 'neighbourhood', 'medina'],
    search_term: 'city sightseeing old town landmarks',
    hidden_gem_friendly: false,
    travel_styles: ['city', 'cultural', 'food', 'photography'],
  },
];

export const CATEGORY_BY_ID: Record<string, CategoryRecord> = Object.fromEntries(
  DESTINATION_CATEGORIES.map((c) => [c.id, c])
);

export const COUNTRY_BY_CODE: Record<string, CountryRecord> = Object.fromEntries(
  COUNTRIES.map((c) => [c.country_code.toUpperCase(), c])
);

export function classifyCategories(input: {
  name: string;
  description?: string;
  googleTypes?: string[];
  osmClass?: string;
  osmType?: string;
  isHiddenGem?: boolean;
}): string[] {
  const matched = new Set<string>();
  const googleTypes = (input.googleTypes || []).map((t) => t.toLowerCase());
  const haystack = `${input.name} ${input.description || ''} ${input.osmClass || ''} ${input.osmType || ''}`.toLowerCase();

  for (const cat of DESTINATION_CATEGORIES) {
    if (cat.id === 'hidden-gems') continue;
    if (googleTypes.some((gt) => cat.google_types.includes(gt))) {
      matched.add(cat.id);
      continue;
    }
    if (cat.keywords.some((kw) => haystack.includes(kw))) {
      matched.add(cat.id);
    }
  }

  if (input.isHiddenGem) {
    matched.add('hidden-gems');
  }

  if (matched.size === 0) {
    if (input.osmClass === 'place' && (input.osmType === 'village' || input.osmType === 'hamlet')) {
      matched.add('villages-rural-tourism');
    } else if (input.osmClass === 'natural') {
      matched.add('forests-nature-parks');
    } else {
      matched.add('city-sightseeing');
      matched.add('famous-tourist-attractions');
    }
  }

  return Array.from(matched).slice(0, 5);
}

export function getCountryByCodeOrName(code?: string, name?: string): CountryRecord | undefined {
  if (code) {
    const byCode = COUNTRY_BY_CODE[code.trim().toUpperCase()];
    if (byCode) return byCode;
  }
  if (name) {
    const needle = name.trim().toLowerCase();
    return COUNTRIES.find(
      (c) => c.country_name.toLowerCase() === needle || c.country_name.toLowerCase().includes(needle)
    );
  }
  return undefined;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}
