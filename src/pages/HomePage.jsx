import { ArrowRight, CheckCircle2, Search, ShieldCheck, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiClient, extractApiError } from '../services/api';
import { formatPKR, SERVICE_AREAS, SERVICE_CATEGORIES } from '../utils/types';

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [areaFilter, setAreaFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [toolsImgFailed, setToolsImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchProviders = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await apiClient.get('/providers', {
          params: {
            category: categoryFilter !== 'All' ? categoryFilter : undefined,
            area: areaFilter !== 'All' ? areaFilter : undefined,
            search: searchQuery.trim() || undefined,
          },
        });
        if (active) setProviders(res.data.providers);
      } catch (err) {
        if (active) setError(extractApiError(err));
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchProviders();
    return () => {
      active = false;
    };
  }, [categoryFilter, areaFilter, searchQuery]);

  const handleBookTechnician = (provider) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    if (user.role !== 'customer') {
      navigate('/customer');
      return;
    }
    navigate('/customer', {
      state: {
        preferredProviderUserId: provider.userId,
        category: provider.category,
        area: provider.area,
        estimatedAmount: provider.baseRate,
      },
    });
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-teal-700">
                Lahore · Karachi · Islamabad Verified Technicians
              </p>
              <h1
                className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12]"
                style={{ textWrap: 'balance' }}
              >
                Reliable home &amp; technical services, tracked from request to receipt.
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                Book background-verified AC technicians, electricians, plumbers, and appliance
                specialists. Follow every status update automatically and settle invoices through
                your Sahulat Wallet.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to={user?.role === 'provider' ? '/provider' : user?.role === 'admin' ? '/admin' : '/customer'}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <span>
                    {user?.role === 'provider'
                      ? 'Open Provider Portal'
                      : user?.role === 'admin'
                        ? 'Open Admin Console'
                        : 'Book a Service'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#directory"
                  className="px-5 py-3 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Browse Verified Providers
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/sahulat_hero_technician_1796536436257.jpg"
                    alt="Verified Sahulat HVAC technician inspecting a residential climate control unit"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-slate-100">
                    <Wrench className="w-10 h-10 text-teal-700 mb-3" />
                    <p className="text-sm font-semibold text-slate-800">
                      Sahulat Certified Service Specialists
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Capability Strip */}
          <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">01. Verified Credentials</h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Every provider uploads CNIC and trade certificates reviewed by an administrator before accepting jobs.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">02. Immutable Tracking</h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Bookings receive an <span className="font-mono">SH-2026</span> tracking code with append-only status history.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">03. Smart Polling Updates</h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Efficient REST polling refreshes statuses and notifications every 5 seconds and pauses when inactive.
              </p>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">04. Protected Wallet Receipts</h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Simulated Sahulat Wallet payments enforce balance checks and idempotency keys to prevent double charges.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Verified Providers Directory */}
      <section id="directory" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Verified Service Providers
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Filter approved technicians by trade category, neighborhood, or specialty.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-auto">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search technician or skill..."
                aria-label="Search providers"
                className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 w-full sm:w-56"
              />
            </div>

            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              aria-label="Filter by neighborhood"
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600 w-full sm:w-auto"
            >
              <option value="All">All Areas</option>
              {SERVICE_AREAS.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Segmented Filter Tabs */}
        <div className="mt-6 flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit max-w-full overflow-x-auto">
          {['All', ...SERVICE_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-6 p-4 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-56 bg-white border border-slate-200 rounded-xl p-6 animate-pulse"
              />
            ))}
          </div>
        ) : providers.length === 0 ? (
          <div className="mt-6 bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-sm font-semibold text-slate-900">
              No verified providers match your filter
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Try clearing your search or selecting &ldquo;All Areas&rdquo; to view all technicians.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('All');
                setAreaFilter('All');
                setSearchQuery('');
              }}
              className="mt-4 px-4 py-2 text-xs font-semibold text-teal-700 border border-teal-200 rounded-lg hover:bg-teal-50 cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {providers.map((provider) => (
              <article
                key={provider._id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {provider.avatarUrl ? (
                        <img
                          src={provider.avatarUrl}
                          alt={provider.fullName}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-sm font-semibold text-slate-700 shrink-0">
                          {provider.fullName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-slate-900 truncate">
                          {provider.fullName}
                        </h3>
                        <p className="text-xs text-slate-500 truncate">
                          {provider.category} · {provider.area}
                        </p>
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1 text-xs font-medium text-teal-800 shrink-0">
                      <ShieldCheck className="w-4 h-4 text-teal-700" />
                      <span>Verified</span>
                    </div>
                  </div>

                  <p className="mt-4 text-sm text-slate-600 leading-relaxed line-clamp-3">
                    {provider.bio || 'Experienced home maintenance specialist available for scheduled visits.'}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                  <div className="text-xs text-slate-600 tabular-nums">
                    <span className="font-mono font-semibold text-slate-900">
                      {formatPKR(provider.baseRate)}
                    </span>
                    <span className="mx-1.5 text-slate-400">·</span>
                    <span>{provider.experienceYears} yrs exp</span>
                    <span className="mx-1.5 text-slate-400">·</span>
                    <span>{provider.completedJobs} jobs</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleBookTechnician(provider)}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Book Now
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Quality Standards Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        <div className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5">
            <div className="aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
              {!toolsImgFailed ? (
                <img
                  src="/src/assets/images/sahulat_craft_tools_1796536436289.jpg"
                  alt="Diagnostic multimeter, insulated tools, and brass plumbing fittings"
                  referrerPolicy="no-referrer"
                  onError={() => setToolsImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6 text-sm text-slate-500">
                  Standardized Technician Tooling
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <h2 className="text-xl font-bold text-slate-900">
              How Sahulat protects both homeowners and technicians
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Every job follows a strict role-checked workflow so customers know who is arriving and
              providers only accept verified, funded requests.
            </p>
            <ul className="mt-5 space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
                <span>
                  Document verification via Multer &amp; Cloudinary before a provider unlocks job alerts.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
                <span>
                  Append-only booking history from <span className="font-medium">Requested</span>{' '}
                  through <span className="font-medium">Completed</span> with timestamped audit notes.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
                <span>
                  Idempotent simulated wallet settlement generating downloadable PKR payment receipts.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
