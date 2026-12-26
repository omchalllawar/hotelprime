import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Car,
  Clock,
  ConciergeBell,
  Mail,
  MapPin,
  Menu,
  Phone,
  Sparkles,
  Star,
  Users,
  Waves,
  X,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import { PUBLIC_PAGE_PATHS, type PublicPage } from '../lib/router.ts';
import { addDaysIso, calculateNights, formatCurrency, todayIsoDate } from '../shared/domain.ts';
import type { PublicUser } from '../shared/types.ts';
import { Modal, ResilientImage, btnPrimary, btnSecondary, inputClass, labelClass } from './Ui.tsx';

interface CatalogMenuItem {
  id: number;
  categoryId?: number;
  name: string;
  description: string;
  price: number;
  isVeg: boolean;
  categoryName: string;
}

interface CatalogData {
  hotel: {
    name: string;
    tagline: string;
    heroImage: string;
    diningImage: string;
    spaImage: string;
    address: string;
    phone: string;
    email: string;
    checkInTime: string;
    checkOutTime: string;
  };
  roomTypes: Array<{
    id: number;
    name: string;
    slug: string;
    basePrice: number;
    maxGuests: number;
    bedConfig: string;
    areaSqft: number;
    description: string;
    imageUrl: string;
    totalCount: number;
    availableCount: number;
    amenities: Array<{ id: number; name: string; category: string }>;
  }>;
  reviews: Array<{
    id: number;
    rating: number;
    title: string;
    comment: string;
    customerName: string;
    roomTypeName: string;
    createdAt: string;
  }>;
  signatureMenu: CatalogMenuItem[];
  foodCategories?: Array<{ id: number; name: string }>;
  fullMenu?: CatalogMenuItem[];
  stats: {
    totalSuites: number;
    avgRating: number;
    reviewCount: number;
  };
}

interface AvailableRoomResult {
  id: number;
  roomNumber: string;
  roomTypeId: number;
  roomTypeName: string;
  floor: number;
  capacity: number;
  pricePerNight: number;
  description: string;
  imageUrl: string;
  nights: number;
  estimatedRoomTotal: number;
  amenities: Array<{ id: number; name: string }>;
}

const PUBLIC_NAV: Array<{ page: PublicPage; label: string }> = [
  { page: 'home', label: 'Home' },
  { page: 'suites', label: 'Suites' },
  { page: 'dining', label: 'Dining' },
  { page: 'experiences', label: 'Experiences' },
  { page: 'reviews', label: 'Reviews' },
  { page: 'contact', label: 'Contact' },
];

export function PublicWebsite({
  page,
  user,
  onNavigate,
  onNotify,
}: {
  page: PublicPage;
  user: PublicUser | null;
  onNavigate: (path: string) => void;
  onNotify: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Availability search state (shared seamlessly from Home -> Suites)
  const [checkIn, setCheckIn] = useState(todayIsoDate());
  const [checkOut, setCheckOut] = useState(addDaysIso(todayIsoDate(), 2));
  const [guests, setGuests] = useState(2);
  const [selectedTypeId, setSelectedTypeId] = useState<string>('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<AvailableRoomResult[] | null>(null);
  const [searchError, setSearchError] = useState('');

  // Room booking modal
  const [bookingRoom, setBookingRoom] = useState<AvailableRoomResult | null>(null);
  const [specialRequests, setSpecialRequests] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);

  // Dining category filter
  const [menuCategory, setMenuCategory] = useState<string>('ALL');

  // Contact form
  const [contact, setContact] = useState({ name: '', email: '', subject: '', message: '' });
  const [contactBusy, setContactBusy] = useState(false);
  const [contactSent, setContactSent] = useState(false);

  const loadCatalog = useCallback(() => {
    api
      .get<CatalogData>('/api/public/catalog')
      .then(setCatalog)
      .catch(() => onNotify('error', 'Unable to load hotel catalog right now.'));
  }, [onNotify]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const goTo = (path: string) => {
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  const runAvailabilitySearch = async (e?: React.FormEvent, overrideTypeId?: string) => {
    e?.preventDefault();
    setSearchError('');
    if (calculateNights(checkIn, checkOut) <= 0) {
      setSearchError('Check-out date must be after check-in date.');
      return;
    }
    setSearching(true);
    try {
      const typeParam = overrideTypeId !== undefined ? overrideTypeId : selectedTypeId;
      const qs = new URLSearchParams({
        checkIn,
        checkOut,
        guests: String(guests),
      });
      if (typeParam) qs.set('roomTypeId', typeParam);
      const data = await api.get<{ rooms: AvailableRoomResult[] }>(`/api/public/availability?${qs}`);
      setSearchResults(data.rooms);
      if (page !== 'suites') {
        onNavigate('/suites');
      } else {
        window.setTimeout(() => {
          document.getElementById('availability-results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Availability search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingRoom) return;
    if (!user) {
      setBookingRoom(null);
      onNavigate('/register');
      onNotify('info', 'Please create a guest account or sign in to confirm your reservation.');
      return;
    }
    setBookingBusy(true);
    try {
      const res = await api.post<{ booking: { bookingCode: string } }>('/api/bookings', {
        roomId: bookingRoom.id,
        checkInDate: checkIn,
        checkOutDate: checkOut,
        numGuests: guests,
        specialRequests,
      });
      onNotify('success', `Reservation ${res.booking.bookingCode} confirmed for Room ${bookingRoom.roomNumber}.`);
      setBookingRoom(null);
      setSpecialRequests('');
      loadCatalog();
      await runAvailabilitySearch();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not complete reservation.');
    } finally {
      setBookingBusy(false);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactBusy(true);
    try {
      await api.post('/api/public/contact', contact);
      setContactSent(true);
      setContact({ name: '', email: '', subject: '', message: '' });
      onNotify('success', 'Inquiry sent to our concierge desk.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Please check your inquiry fields.');
    } finally {
      setContactBusy(false);
    }
  };

  const handleHeaderAuthClick = () => {
    if (!user) {
      goTo('/login');
    } else if (user.role === 'CUSTOMER') {
      goTo('/customer/bookings');
    } else {
      goTo('/admin/dashboard');
    }
  };

  const headerCtaLabel = !user
    ? 'Guest Login'
    : user.role === 'CUSTOMER'
      ? 'My Stays'
      : 'Admin Portal';

  if (!catalog) {
    return (
      <div className="min-h-screen bg-[#070B14] flex items-center justify-center">
        <div className="text-center space-y-3">
          <p className="font-display text-2xl font-bold text-white tracking-tight">HotelPrime</p>
          <p className="text-xs text-slate-400">Loading residences and live availability…</p>
        </div>
      </div>
    );
  }

  const menuItems = catalog.fullMenu?.length ? catalog.fullMenu : catalog.signatureMenu;
  const menuCategories = catalog.foodCategories?.length
    ? catalog.foodCategories.map((c) => c.name)
    : Array.from(new Set(menuItems.map((m) => m.categoryName)));
  const filteredMenu =
    menuCategory === 'ALL' ? menuItems : menuItems.filter((m) => m.categoryName === menuCategory);

  const searchStrip = (
    <form
      onSubmit={(e) => runAvailabilitySearch(e)}
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-4 rounded-2xl border border-slate-700/80 bg-[#0F1629]/95 backdrop-blur-md"
    >
      <div>
        <label htmlFor="search-checkin" className="block text-xs font-medium text-slate-400 mb-1">
          Check-in
        </label>
        <input
          id="search-checkin"
          type="date"
          className={inputClass}
          value={checkIn}
          min={todayIsoDate()}
          onChange={(e) => setCheckIn(e.target.value)}
          required
        />
      </div>
      <div>
        <label htmlFor="search-checkout" className="block text-xs font-medium text-slate-400 mb-1">
          Check-out
        </label>
        <input
          id="search-checkout"
          type="date"
          className={inputClass}
          value={checkOut}
          min={addDaysIso(checkIn, 1)}
          onChange={(e) => setCheckOut(e.target.value)}
          required
        />
      </div>
      <div>
        <label htmlFor="search-guests" className="block text-xs font-medium text-slate-400 mb-1">
          Guests
        </label>
        <select
          id="search-guests"
          className={inputClass}
          value={guests}
          onChange={(e) => setGuests(Number(e.target.value))}
        >
          {[1, 2, 3, 4].map((g) => (
            <option key={g} value={g}>
              {g} {g === 1 ? 'Guest' : 'Guests'}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="search-type" className="block text-xs font-medium text-slate-400 mb-1">
          Suite Category
        </label>
        <select
          id="search-type"
          className={inputClass}
          value={selectedTypeId}
          onChange={(e) => setSelectedTypeId(e.target.value)}
        >
          <option value="">All Categories</option>
          {catalog.roomTypes.map((rt) => (
            <option key={rt.id} value={String(rt.id)}>
              {rt.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-end">
        <button type="submit" disabled={searching} className={`${btnPrimary} w-full h-[38px]`}>
          {searching ? 'Checking…' : 'Check Availability'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </form>
  );

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col">
      {/* Shared Top Bar with real multi-page navigation */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-800/80 bg-[#070B14]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-6 flex items-center justify-between gap-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              goTo('/');
            }}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            HotelPrime
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium" aria-label="Main Navigation">
            {PUBLIC_NAV.map((item) => {
              const path = PUBLIC_PAGE_PATHS[item.page];
              const active = page === item.page;
              return (
                <a
                  key={item.page}
                  href={path}
                  onClick={(e) => {
                    e.preventDefault();
                    goTo(path);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-white border-violet-500'
                      : 'text-slate-400 hover:text-white border-transparent'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleHeaderAuthClick}
              className={`${btnPrimary} text-xs py-2 px-4`}
            >
              {headerCtaLabel}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Page Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-slate-800 bg-[#0A101F] px-6 py-4 space-y-2">
            {PUBLIC_NAV.map((item) => {
              const path = PUBLIC_PAGE_PATHS[item.page];
              const active = page === item.page;
              return (
                <a
                  key={item.page}
                  href={path}
                  onClick={(e) => {
                    e.preventDefault();
                    goTo(path);
                  }}
                  className={`block py-2 px-3 rounded-lg text-sm font-medium ${
                    active ? 'bg-violet-600/20 text-white' : 'text-slate-300 hover:bg-slate-800/50'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            <div className="pt-2 mt-2 border-t border-slate-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => goTo('/register')}
                className="text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                Register Guest
              </button>
              <button
                type="button"
                onClick={() => goTo('/admin/login')}
                className="text-xs text-violet-300 hover:text-white cursor-pointer"
              >
                Staff Portal Login
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Dedicated Page Content */}
      <main className="flex-1">
        {page === 'home' && (
          <>
            <section className="relative min-h-[580px] lg:min-h-[640px] flex items-end">
              <div className="absolute inset-0 overflow-hidden">
                <ResilientImage
                  src={catalog.hotel.heroImage}
                  alt="HotelPrime luxury grand entrance illuminated at twilight"
                  className="w-full h-full object-cover object-center"
                  fallbackTitle="HotelPrime"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070B14] via-[#070B14]/60 to-[#070B14]/25" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#070B14]/90 via-[#070B14]/45 to-transparent" />
              </div>

              <div className="relative w-full max-w-7xl mx-auto px-6 pt-24 pb-12 lg:pb-16">
                <div className="max-w-2xl">
                  <p className="text-xs font-medium text-violet-300 tracking-wide mb-3">
                    Nariman Point, Mumbai · {catalog.stats.totalSuites} Suites · {catalog.stats.avgRating} Guest Rating
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl lg:text-[56px] font-bold text-white leading-[1.08] tracking-tight">
                    Quiet luxury, reserved in seconds.
                  </h1>
                  <p className="mt-4 text-base text-slate-300 leading-relaxed max-w-xl">
                    Skyline suites, candlelit tasting menus, and a rooftop infinity pool overlooking the Arabian Sea — backed by real-time availability and instant GST folio invoicing.
                  </p>
                </div>

                <div className="mt-10">{searchStrip}</div>
                {searchError && <p className="mt-2 text-xs text-red-400">{searchError}</p>}
              </div>
            </section>

            {/* Concise Visual Directory linking to each dedicated page */}
            <section className="max-w-7xl mx-auto px-6 py-16">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                <div>
                  <h2 className="text-2xl font-semibold text-white tracking-tight">Explore HotelPrime</h2>
                  <p className="text-sm text-slate-400 mt-1">
                    Select any destination below to view its dedicated page.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {[
                  {
                    title: 'Suites & Residences',
                    subtitle: `${catalog.stats.totalSuites} rooms across 5 architectural tiers`,
                    image: catalog.roomTypes[4]?.imageUrl || catalog.hotel.heroImage,
                    path: '/suites',
                    cta: 'View Suites',
                  },
                  {
                    title: 'Velvet Lounge Dining',
                    subtitle: `${menuItems.length} seasonal dishes & 24-hour room service`,
                    image: catalog.hotel.diningImage,
                    path: '/dining',
                    cta: 'View Menu',
                  },
                  {
                    title: 'Pool & Private Spa',
                    subtitle: 'Skyline infinity pool, steam suites & concierge',
                    image: catalog.hotel.spaImage,
                    path: '/experiences',
                    cta: 'Explore Spa',
                  },
                  {
                    title: 'Guest Perspectives',
                    subtitle: `${catalog.stats.avgRating} / 5 from ${catalog.stats.reviewCount} verified stays`,
                    image: catalog.roomTypes[2]?.imageUrl || catalog.hotel.heroImage,
                    path: '/reviews',
                    cta: 'Read Reviews',
                  },
                ].map((card) => (
                  <button
                    key={card.path}
                    type="button"
                    onClick={() => goTo(card.path)}
                    className="group text-left rounded-2xl border border-slate-800 bg-[#0F1629] overflow-hidden flex flex-col hover:border-violet-500/50 transition-colors cursor-pointer"
                  >
                    <div className="aspect-[4/3] overflow-hidden">
                      <ResilientImage
                        src={card.image}
                        alt={card.title}
                        className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <h3 className="text-base font-semibold text-white">{card.title}</h3>
                      <p className="text-xs text-slate-400 mt-1 flex-1">{card.subtitle}</p>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 group-hover:text-violet-200">
                        {card.cta}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}

        {page === 'suites' && (
          <div className="max-w-7xl mx-auto px-6 py-12 space-y-12">
            <div>
              <p className="text-xs font-medium text-violet-300 mb-2">Accommodations</p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
                Suites & Residences
              </h1>
              <p className="text-sm text-slate-400 mt-2 max-w-2xl leading-relaxed">
                Five architectural room tiers tailored for quiet business trips, extended stays, and penthouse evenings above the city skyline.
              </p>
            </div>

            <div>
              {searchStrip}
              {searchError && <p className="mt-2 text-xs text-red-400">{searchError}</p>}
            </div>

            {searchResults !== null && (
              <section id="availability-results" className="pb-12 border-b border-slate-800/80">
                <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-2xl font-semibold text-white tracking-tight">
                      {searchResults.length} {searchResults.length === 1 ? 'room' : 'rooms'} available
                    </h2>
                    <p className="text-sm text-slate-400 mt-1 font-mono tabular-nums">
                      {checkIn} to {checkOut} · {calculateNights(checkIn, checkOut)} nights · {guests} guests
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSearchResults(null)}
                    className="text-xs text-slate-400 hover:text-white underline underline-offset-4 cursor-pointer"
                  >
                    Clear search
                  </button>
                </div>

                {searchResults.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-800 bg-[#0F1629]/60 p-10 text-center">
                    <p className="text-sm text-slate-200 font-medium">No suites match those dates and guest count.</p>
                    <p className="text-xs text-slate-400 mt-1">Try adjusting check-in/out dates or selecting another suite tier.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {searchResults.map((r) => (
                      <article
                        key={r.id}
                        className="rounded-2xl border border-slate-800 bg-[#0F1629] overflow-hidden flex flex-col"
                      >
                        <div className="aspect-[4/3] overflow-hidden">
                          <ResilientImage
                            src={r.imageUrl}
                            alt={`${r.roomTypeName} Room ${r.roomNumber}`}
                            className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                          />
                        </div>
                        <div className="p-5 flex-1 flex flex-col">
                          <p className="text-xs text-slate-400">
                            Room {r.roomNumber} · Floor {r.floor} · Up to {r.capacity} guests
                          </p>
                          <h3 className="text-lg font-semibold text-white mt-1">{r.roomTypeName}</h3>
                          <p className="text-xs text-slate-400 mt-2 leading-relaxed flex-1">{r.description}</p>
                          <div className="flex items-end justify-between gap-3 pt-4 mt-4 border-t border-slate-800/80">
                            <div>
                              <p className="text-lg font-mono font-semibold tabular-nums text-white">
                                {formatCurrency(r.estimatedRoomTotal)}
                              </p>
                              <p className="text-xs text-slate-400 font-mono tabular-nums">
                                {formatCurrency(r.pricePerNight)} / night · {r.nights}n
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setBookingRoom(r)}
                              className={`${btnPrimary} text-xs px-3.5 py-2`}
                            >
                              Book Stay
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {catalog.roomTypes.map((rt, idx) => (
                <article
                  key={rt.id}
                  className={`rounded-2xl border border-slate-800 bg-[#0F1629] overflow-hidden flex flex-col ${
                    idx === 4 ? 'md:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  <div className={`${idx === 4 ? 'aspect-[16/9] lg:aspect-[21/9]' : 'aspect-[4/3]'} overflow-hidden`}>
                    <ResilientImage
                      src={rt.imageUrl}
                      alt={`${rt.name} interior view`}
                      className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <span>
                        {rt.areaSqft} sq ft · {rt.bedConfig} · {rt.maxGuests} guests
                      </span>
                      <span className={rt.availableCount > 0 ? 'text-emerald-400 font-medium' : 'text-amber-400 font-medium'}>
                        {rt.availableCount} open
                      </span>
                    </div>
                    <h3 className="text-xl font-semibold text-white mt-2">{rt.name}</h3>
                    <p className="text-sm text-slate-400 mt-2 leading-relaxed flex-1">{rt.description}</p>
                    <p className="text-xs text-slate-500 mt-3">
                      {rt.amenities.map((a) => a.name).join(' · ')}
                    </p>
                    <div className="flex items-center justify-between gap-4 pt-5 mt-5 border-t border-slate-800/80">
                      <div>
                        <span className="text-lg font-mono font-semibold tabular-nums text-white">
                          {formatCurrency(rt.basePrice)}
                        </span>
                        <span className="text-xs text-slate-400"> / night</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTypeId(String(rt.id));
                          runAvailabilitySearch(undefined, String(rt.id));
                        }}
                        className={`${btnSecondary} text-xs py-2 px-3.5`}
                      >
                        Check Dates
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {page === 'dining' && (
          <div className="max-w-7xl mx-auto px-6 py-12 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
              <div>
                <p className="text-xs font-medium text-violet-300 mb-2">Evening Gastronomy</p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
                  Velvet Lounge & 24-Hour Room Dining
                </h1>
                <p className="text-sm text-slate-400 mt-3 leading-relaxed max-w-xl">
                  Seasonal small plates, cellar pairings, and slow-simmered heritage classics prepared to order. In-house guests may post any dining check directly to their room folio.
                </p>
                <div className="mt-6 flex flex-wrap gap-6 text-xs text-slate-300">
                  <div>
                    <p className="font-mono text-base font-semibold text-white">7:00 AM – 11:30 PM</p>
                    <p className="text-slate-400 mt-0.5">Velvet Lounge Dining</p>
                  </div>
                  <div>
                    <p className="font-mono text-base font-semibold text-white">24 Hours</p>
                    <p className="text-slate-400 mt-0.5">In-Suite Dining Service</p>
                  </div>
                </div>
                <div className="mt-7 flex gap-3">
                  <button type="button" onClick={() => goTo('/contact')} className={btnPrimary}>
                    Reserve a Table
                  </button>
                  <button type="button" onClick={() => goTo('/suites')} className={btnSecondary}>
                    Explore Suites
                  </button>
                </div>
              </div>

              <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-slate-800">
                <ResilientImage
                  src={catalog.hotel.diningImage}
                  alt="HotelPrime fine-dining lounge and amber marble bar at night"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Full Categorized Menu */}
            <section className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <h2 className="text-2xl font-semibold text-white tracking-tight">Full Dining Menu</h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setMenuCategory('ALL')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                      menuCategory === 'ALL'
                        ? 'bg-violet-600 text-white border-violet-500'
                        : 'bg-[#0F1629] text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    All Courses
                  </button>
                  {menuCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setMenuCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        menuCategory === cat
                          ? 'bg-violet-600 text-white border-violet-500'
                          : 'bg-[#0F1629] text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredMenu.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-xl border border-slate-800 bg-[#0F1629] p-5 flex items-start justify-between gap-4"
                  >
                    <div>
                      <p className="text-[11px] font-medium text-violet-300 mb-1">
                        {item.categoryName} · {item.isVeg ? 'Vegetarian' : 'Signature'}
                      </p>
                      <h3 className="text-sm font-semibold text-white">{item.name}</h3>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.description}</p>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-semibold text-white shrink-0">
                      {formatCurrency(item.price)}
                    </span>
                  </article>
                ))}
              </div>
            </section>
          </div>
        )}

        {page === 'experiences' && (
          <div className="max-w-7xl mx-auto px-6 py-12 space-y-12">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
              <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-slate-800 order-2 lg:order-1">
                <ResilientImage
                  src={catalog.hotel.spaImage}
                  alt="HotelPrime rooftop infinity pool overlooking twilight skyline"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="order-1 lg:order-2">
                <p className="text-xs font-medium text-blue-300 mb-2">Rooftop Sanctuary</p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
                  Skyline Infinity Pool & Private Spa
                </h1>
                <p className="text-sm text-slate-400 mt-3 leading-relaxed">
                  Heated twilight pool terrace suspended above the harbor line, private steam suites, holistic aromatherapy treatments, and a dedicated executive concierge desk open around the clock.
                </p>
                <div className="mt-8 grid grid-cols-3 gap-6 pt-6 border-t border-slate-800/80">
                  <div>
                    <p className="font-mono text-xl font-semibold tabular-nums text-white">24/7</p>
                    <p className="text-xs text-slate-400 mt-1">Concierge & Butler</p>
                  </div>
                  <div>
                    <p className="font-mono text-xl font-semibold tabular-nums text-white">{catalog.hotel.checkInTime}</p>
                    <p className="text-xs text-slate-400 mt-1">Standard Check-in</p>
                  </div>
                  <div>
                    <p className="font-mono text-xl font-semibold tabular-nums text-white">{catalog.hotel.checkOutTime}</p>
                    <p className="text-xs text-slate-400 mt-1">Express Check-out</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: Waves,
                  title: 'Heated Infinity Pool',
                  desc: 'Open 6:00 AM to 10:30 PM with panoramic Arabian Sea views and private cabanas.',
                },
                {
                  icon: Sparkles,
                  title: 'Ayurvedic Spa Suites',
                  desc: 'Single and couples treatment suites featuring botanical oils and herbal steam therapy.',
                },
                {
                  icon: Car,
                  title: 'Chauffeur Transfers',
                  desc: 'Executive sedan and SUV airport pickups arranged seamlessly through your reservation.',
                },
                {
                  icon: ConciergeBell,
                  title: 'Personal Butler Desk',
                  desc: 'Tailored itinerary planning, garment pressing, private dining setup, and priority check-in.',
                },
              ].map((exp) => {
                const Icon = exp.icon;
                return (
                  <article key={exp.title} className="rounded-2xl border border-slate-800 bg-[#0F1629] p-6">
                    <div className="w-10 h-10 rounded-xl bg-violet-600/15 border border-violet-500/30 flex items-center justify-center mb-4">
                      <Icon className="w-5 h-5 text-violet-300" />
                    </div>
                    <h2 className="text-base font-semibold text-white">{exp.title}</h2>
                    <p className="text-xs text-slate-400 mt-2 leading-relaxed">{exp.desc}</p>
                  </article>
                );
              })}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0A101F] p-8 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-white">Plan your sanctuary stay</h2>
                <p className="text-xs text-slate-400 mt-1">Speak with our concierge to add spa sessions or airport pickup.</p>
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => goTo('/contact')} className={btnSecondary}>
                  Contact Concierge
                </button>
                <button type="button" onClick={() => goTo('/suites')} className={btnPrimary}>
                  Book a Suite
                </button>
              </div>
            </div>
          </div>
        )}

        {page === 'reviews' && (
          <div className="max-w-7xl mx-auto px-6 py-12 space-y-10">
            <div className="flex flex-wrap items-end justify-between gap-6 border-b border-slate-800 pb-8">
              <div>
                <p className="text-xs font-medium text-amber-300 mb-2">Verified Stays</p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
                  Guest Perspectives
                </h1>
                <p className="text-sm text-slate-400 mt-2">
                  Honest reflections from guests who stayed at HotelPrime Nariman Point.
                </p>
              </div>
              <div className="flex items-center gap-5 rounded-2xl border border-slate-800 bg-[#0F1629] px-6 py-4">
                <div>
                  <p className="font-mono text-3xl font-bold text-white tabular-nums">
                    {catalog.stats.avgRating}
                  </p>
                  <p className="text-xs text-slate-400">out of 5.0</p>
                </div>
                <div className="border-l border-slate-800 pl-5">
                  <div className="flex items-center gap-0.5 text-amber-400 mb-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-amber-400" />
                    ))}
                  </div>
                  <p className="text-xs text-slate-300">{catalog.stats.reviewCount} verified reviews</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {catalog.reviews.map((rv) => (
                <article key={rv.id} className="rounded-2xl border border-slate-800 bg-[#0F1629] p-6 flex flex-col">
                  <div className="flex items-center gap-1 text-amber-400 mb-3" aria-label={`${rv.rating} out of 5 stars`}>
                    {Array.from({ length: rv.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                    ))}
                  </div>
                  <h2 className="text-sm font-semibold text-white">{rv.title}</h2>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed flex-1">{rv.comment}</p>
                  <div className="mt-5 pt-4 border-t border-slate-800/80 text-xs text-slate-400">
                    <span className="text-slate-200 font-medium">{rv.customerName}</span> · {rv.roomTypeName}
                  </div>
                </article>
              ))}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0A101F] p-8 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-white">Stayed with us recently?</h2>
                <p className="text-xs text-slate-400 mt-1">Sign in to your Guest Portal to share your experience.</p>
              </div>
              <button type="button" onClick={() => goTo(user?.role === 'CUSTOMER' ? '/customer/bookings' : '/login')} className={btnPrimary}>
                {user?.role === 'CUSTOMER' ? 'Write a Review' : 'Guest Sign In'}
              </button>
            </div>
          </div>
        )}

        {page === 'contact' && (
          <div className="max-w-7xl mx-auto px-6 py-12">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
              <div className="space-y-6">
                <div>
                  <p className="text-xs font-medium text-violet-300 mb-2">Concierge & Front Desk</p>
                  <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
                    Reach our concierge
                  </h1>
                  <p className="text-sm text-slate-400 mt-3 max-w-md leading-relaxed">
                    Arrange private airport transfers, group bookings, corporate rates, or rooftop dining reservations directly with our front desk team.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-[#0F1629] p-6 space-y-4 text-sm text-slate-300">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-4 h-4 text-violet-400 mt-0.5 shrink-0" />
                    <span>{catalog.hotel.address}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-violet-400 shrink-0" />
                    <span className="font-mono">{catalog.hotel.phone}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-violet-400 shrink-0" />
                    <span>{catalog.hotel.email}</span>
                  </div>
                  <div className="flex items-center gap-3 pt-2 border-t border-slate-800/80 text-xs text-slate-400">
                    <Clock className="w-4 h-4 text-violet-400 shrink-0" />
                    <span>Check-in {catalog.hotel.checkInTime} · Check-out {catalog.hotel.checkOutTime}</span>
                  </div>
                </div>
              </div>

              <form
                onSubmit={handleContactSubmit}
                className="rounded-2xl border border-slate-800 bg-[#0F1629] p-6 sm:p-8 space-y-4"
              >
                {contactSent ? (
                  <div className="py-12 text-center space-y-2">
                    <p className="text-base font-semibold text-white">Message received</p>
                    <p className="text-xs text-slate-400">Our reception team will respond shortly.</p>
                    <button type="button" onClick={() => setContactSent(false)} className={`${btnSecondary} mt-4 text-xs`}>
                      Send another inquiry
                    </button>
                  </div>
                ) : (
                  <>
                    <h2 className="text-lg font-semibold text-white mb-1">Send an Inquiry</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="c-name" className={labelClass}>Name</label>
                        <input
                          id="c-name"
                          required
                          className={inputClass}
                          value={contact.name}
                          onChange={(e) => setContact({ ...contact, name: e.target.value })}
                          placeholder="Your name"
                        />
                      </div>
                      <div>
                        <label htmlFor="c-email" className={labelClass}>Email</label>
                        <input
                          id="c-email"
                          type="email"
                          required
                          className={inputClass}
                          value={contact.email}
                          onChange={(e) => setContact({ ...contact, email: e.target.value })}
                          placeholder="you@example.com"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="c-subject" className={labelClass}>Subject</label>
                      <input
                        id="c-subject"
                        required
                        className={inputClass}
                        value={contact.subject}
                        onChange={(e) => setContact({ ...contact, subject: e.target.value })}
                        placeholder="Private dining, chauffeur transfer, corporate stay..."
                      />
                    </div>
                    <div>
                      <label htmlFor="c-message" className={labelClass}>Message</label>
                      <textarea
                        id="c-message"
                        required
                        rows={4}
                        className={inputClass}
                        value={contact.message}
                        onChange={(e) => setContact({ ...contact, message: e.target.value })}
                        placeholder="Tell us how we can tailor your stay."
                      />
                    </div>
                    <button type="submit" disabled={contactBusy} className={btnPrimary}>
                      {contactBusy ? 'Sending…' : 'Send Inquiry'}
                    </button>
                  </>
                )}
              </form>
            </div>
          </div>
        )}
      </main>

      {/* Clean Footer separating Guest & Staff Portals */}
      <footer className="border-t border-slate-800/80 py-10 px-6 bg-[#060911]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-slate-400">
          <div>
            <span className="font-display font-semibold text-slate-200 mr-2">HotelPrime</span>
            <span>Luxury Stays. Smarter Management.</span>
            <p className="text-slate-500 mt-1">© {new Date().getFullYear()} HotelPrime Hospitality</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <button type="button" onClick={() => goTo('/login')} className="hover:text-white transition-colors cursor-pointer">
              Guest Login
            </button>
            <button type="button" onClick={() => goTo('/register')} className="hover:text-white transition-colors cursor-pointer">
              Create Guest Account
            </button>
            <span className="text-slate-700 hidden sm:inline">|</span>
            <button type="button" onClick={() => goTo('/admin/login')} className="text-violet-300 hover:text-violet-200 transition-colors cursor-pointer">
              Staff & Admin Login
            </button>
          </div>
        </div>
      </footer>

      {/* Booking Confirmation Modal */}
      <Modal
        open={!!bookingRoom}
        title={bookingRoom ? `Confirm Reservation — Room ${bookingRoom.roomNumber}` : ''}
        subtitle={bookingRoom ? `${bookingRoom.roomTypeName} · ${checkIn} to ${checkOut}` : ''}
        onClose={() => setBookingRoom(null)}
        maxWidth="max-w-md"
      >
        {bookingRoom && (
          <form onSubmit={handleConfirmBooking} className="space-y-4">
            <div className="flex items-center gap-3 text-xs text-slate-300 border-b border-slate-800 pb-4">
              <Calendar className="w-4 h-4 text-violet-400 shrink-0" />
              <span className="font-mono">{checkIn} → {checkOut}</span>
              <span>·</span>
              <Users className="w-4 h-4 text-violet-400 shrink-0" />
              <span>{guests} guests</span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>{bookingRoom.nights} nights × {formatCurrency(bookingRoom.pricePerNight)}</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {formatCurrency(bookingRoom.estimatedRoomTotal)}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Estimated GST ({bookingRoom.pricePerNight > 7500 ? '18%' : '12%'})</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {formatCurrency(
                    Math.round(
                      bookingRoom.estimatedRoomTotal * (bookingRoom.pricePerNight > 7500 ? 0.18 : 0.12),
                    ),
                  )}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-800 text-sm font-semibold text-white">
                <span>Estimated Total</span>
                <span className="font-mono tabular-nums">
                  {formatCurrency(
                    Math.round(
                      bookingRoom.estimatedRoomTotal * (bookingRoom.pricePerNight > 7500 ? 1.18 : 1.12),
                    ),
                  )}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 pt-1">
                Final GST invoice generated automatically upon confirmation. Pay at desk or via recorded settlement.
              </p>
            </div>

            <div>
              <label htmlFor="bk-req" className={labelClass}>Special Requests</label>
              <textarea
                id="bk-req"
                rows={2}
                className={inputClass}
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
                placeholder="Late arrival, dietary preferences, airport pickup..."
              />
            </div>

            {!user && (
              <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                You will be taken to Guest Registration to confirm this reservation.
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setBookingRoom(null)} className={btnSecondary}>
                Cancel
              </button>
              <button type="submit" disabled={bookingBusy} className={btnPrimary}>
                {bookingBusy ? 'Confirming…' : user ? 'Confirm Booking' : 'Continue to Guest Account'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
