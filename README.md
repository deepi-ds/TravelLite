# TravelLite — Smart Personal Trip Planner

**Plan Smarter. Travel Better. Remember Forever.**

TravelLite is a responsive, offline-capable Progressive Web App (PWA) for discovering destinations across Tamil Nadu and South India, building daily trip itineraries, organizing multi-category travel bookings, preparing weather-aware packing lists, storing emergency details, and keeping a private travel memory journal.

## Key Features

- **Responsive Multi-Device Navigation**: Fixed bottom navigation bar on mobile (`≤ 767px`), streamlined top bar on tablets (`768px–1023px`), and persistent sidebar navigation on laptops and desktops (`≥ 1024px`).
- **Home Dashboard**: Search entry point, active trip budget snapshot, weather summary card, mood planner shortcut, Surprise Me link, Popular Destinations, Hidden Gems, and upcoming trips.
- **Hidden Gems Explorer**: 14 sample destinations across Tamil Nadu, Kerala, Karnataka, and Puducherry with live search, category buttons, state filter, hidden-gems filter, favourites toggle, sorting, and detail modal with offline coordinates and external map links.
- **Mood-Based Trip Planner & Surprise Me**: Rule-based scoring engine estimating stay, food, activity, and base transit costs for `Peaceful`, `Adventure`, `Romantic`, `Fun`, `Photography`, and `Food Exploration` moods, with one-click saving into **My Trips**.
- **My Trips & Smart Itinerary**: Full create, edit, and delete workflows with automatic duration and budget calculation, expandable daily plans, activity CRUD, up/down reordering, completion checkboxes, and a bundled two-day Kodaikanal demonstration trip.
- **Multi-Category Bookings & Smart Trip Bundle**: Search and filter interfaces for **Bus** (with optional sample seat preview), **Train** (with direct **IRCTC Official Portal** link and zero fake availability), **Flight** (one-way & round-trip), **Hotel**, and **Activities**, plus a **My Bookings** tracker (Upcoming, Completed, Cancelled), manual booking recording, trip budget linking, and one-click addition to daily itineraries.
- **Crowd Guide (Demonstration Data)**: Green/amber/red segmented bar crowd indicators, hourly sample visitor curves, weekday/weekend comparison, quieter alternative windows, and nearby calm spots.
- **Weather-Based Outfit Assistant & Packing Checklist**: Calls `/api/weather` (server-side proxy keeping `OPENWEATHER_API_KEY` secret) and automatically falls back to clearly labelled sample weather guidance or offline reference values when unavailable. Includes outfit layering tips and an offline checklist persisted in IndexedDB.
- **Emergency Travel Buddy**: Verification notice, direct `tel:` links, user-initiated device Share / Clipboard SOS & trip detail drafts (never pretends a message was sent automatically), regional India/Tamil Nadu helpline directory, sample nearby emergency services, and offline CRUD for trusted contacts.
- **Trip Memory Journal**: Private local journal supporting compressed photo uploads, gallery and chronological timeline views, lightbox reader, search, edit, and delete.
- **Offline Trip Mode & PWA**: Web App Manifest (`public/manifest.json`), service worker (`public/sw.js`) with asset precaching, IndexedDB persistence (`TravelLiteDB`), LocalStorage preferences, real storage summary, JSON backup export, and in-app install prompt support.

## Data Honesty Notice

- Unless `OPENWEATHER_API_KEY` is configured on the server, weather forecasts are clearly labelled **sample weather**.
- Crowd levels, hourly patterns, travel fares, bus seat layouts, and booking catalog items are **demonstration data** and are never presented as live availability or confirmed tickets.
- TravelLite **does not collect or store payment card details** and does not simulate payment authorization. Official provider links open in a new tab for real reservations.
- Emergency numbers and nearby facility listings must be verified locally before travel.

## Project Structure

```text
public/
  manifest.json, sw.js, icon.svg, pwa-*.png, apple-touch-icon.png
server.ts               # Express server with secure /api/weather proxy & Vite middleware
src/
  components/           # Navbar, BottomNavigation, DestinationCard, TripCard, WeatherCard, BudgetCard, MoodSelector, CrowdIndicator, PackingChecklist, BookingDraftModal, DestinationArtwork, DestinationDetailModal, PWAInstallButton, Toast
  pages/                # Home, Explore, MoodPlanner, SurpriseMe, MyTrips, TripDetails, Bookings, CrowdPredictor, WeatherAssistant, EmergencyBuddy, Memories, Profile
  services/             # storageService (IndexedDB), weatherService, destinationService, mapService
  hooks/                # useOffline, usePWAInstall, useTrips, useMemories, useBookings
  data/                 # destinations (14 sample places), sampleTrips (trips, memories, contacts, booking catalogs)
  types/                # index.ts
  utils/                # budgetCalculator.ts, dateUtils.ts
```

## Setup & Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` if you want to enable optional live weather via OpenWeatherMap:
   ```env
   OPENWEATHER_API_KEY="your_server_side_key_here"
   VITE_MAP_PROVIDER="openstreetmap"
   ```
3. Start the development server on port `3000`:
   ```bash
   npm run dev
   ```
4. Build and run for production:
   ```bash
   npm run build
   npm start
   ```
