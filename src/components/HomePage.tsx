import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Mail,
  MapPin,
  Phone,
  Scale,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type { Category, Product, Supplier } from '../types';
import { formatCurrencyINR } from '../lib/domain';
import { MaterialImage } from './MaterialImage';
import type { AppView } from './Navbar';

interface HomePageProps {
  products: Product[];
  categories: Array<Category & { product_count: number }>;
  suppliers: Array<Supplier & { offered_products_count: number }>;
  onNavigate: (view: AppView) => void;
  onSearchSubmit: (query: string) => void;
  onCompareProduct: (productId: number) => void;
  onBookProduct: (productId: number, supplierId?: number) => void;
  onSelectCategory: (categoryId: number) => void;
}

export function HomePage({
  products,
  categories,
  suppliers,
  onNavigate,
  onSearchSubmit,
  onCompareProduct,
  onBookProduct,
  onSelectCategory,
}: HomePageProps) {
  const [heroSearch, setHeroSearch] = useState('');

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    onSearchSubmit(heroSearch);
  };

  // Highlight 6 representative construction materials across key categories
  const featuredProducts = products.slice(0, 6);

  return (
    <main>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-900 text-white">
        <div className="mx-auto grid max-w-7xl items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-center px-4 py-14 sm:px-6 lg:col-span-7 lg:px-8 lg:py-20">
            <p className="text-xs font-medium tracking-wide text-orange-400">
              Supplier Price Comparison · Direct Yard Booking · Stage-Based Tracking
            </p>
            <h1 className="mt-3 max-w-2xl font-display text-3xl font-bold leading-tight tracking-tight text-white [text-wrap:balance] sm:text-4xl lg:text-5xl">
              Build Your Dream with the Right Materials at the Right Price
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Compare construction materials, find trusted suppliers, book online and get materials
              delivered to your doorstep.
            </p>

            {/* Search Bar */}
            <form
              onSubmit={handleHeroSearch}
              className="mt-8 flex max-w-xl flex-col gap-2 sm:flex-row"
            >
              <label htmlFor="hero-material-search" className="sr-only">
                Search construction materials
              </label>
              <div className="relative flex-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="hero-material-search"
                  type="text"
                  value={heroSearch}
                  onChange={(e) => setHeroSearch(e.target.value)}
                  placeholder="Search cement, TMT steel, bricks, M-sand, tiles..."
                  className="h-12 w-full rounded-lg border border-slate-700 bg-slate-800/90 pl-10 pr-4 text-sm text-white placeholder:text-slate-400 focus:border-orange-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-12 items-center justify-center rounded-lg bg-orange-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-orange-500 whitespace-nowrap shrink-0"
              >
                Search Materials
              </button>
            </form>

            {/* Primary & Secondary CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('materials')}
                className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                Explore Materials
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('compare')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:border-slate-400 hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Scale className="h-4 w-4 text-orange-400" />
                Compare Prices
              </button>
            </div>
          </div>

          <div className="flex items-center px-4 pb-10 sm:px-6 lg:col-span-5 lg:py-12 lg:pl-0 lg:pr-8">
            <div className="relative h-64 w-full overflow-hidden rounded-2xl border border-slate-800 shadow-2xl sm:h-80 lg:h-full lg:min-h-[380px]">
              <img
                src="/src/assets/images/hero_construction_site_1796405290313.jpg"
                alt="Organized construction supply yard with cement pallets, bundled TMT steel bars, and masonry bricks"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column summary strip below hero split */}
        <div className="border-t border-slate-800 bg-slate-950/60">
          <div className="mx-auto grid max-w-7xl grid-cols-2 divide-y divide-slate-800 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="px-4 py-4 sm:px-6">
              <div className="font-mono text-xl font-semibold text-white tabular-nums">
                {categories.length}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">Material Categories</div>
            </div>
            <div className="px-4 py-4 sm:px-6">
              <div className="font-mono text-xl font-semibold text-white tabular-nums">
                {suppliers.length}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">Verified Regional Suppliers</div>
            </div>
            <div className="px-4 py-4 sm:px-6">
              <div className="font-mono text-xl font-semibold text-white tabular-nums">
                {products.length}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">Standardized Specifications</div>
            </div>
            <div className="px-4 py-4 sm:px-6">
              <div className="font-mono text-xl font-semibold text-orange-400 tabular-nums">
                5-Stage
              </div>
              <div className="mt-0.5 text-xs text-slate-400">Order & Dispatch Tracking</div>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Materials Section */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Popular Construction Materials
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Demonstration sample rates across regional yards. Compare supplier quotes before
              booking.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('materials')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-orange-600 hover:text-orange-700 whitespace-nowrap shrink-0"
          >
            View all {products.length} materials
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featuredProducts.map((product) => {
            const bestOffer = product.offers.find((o) => o.is_lowest) || product.offers[0];
            return (
              <article
                key={product.product_id}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <MaterialImage
                    src={product.image}
                    alt={`${product.product_name} by ${product.brand}`}
                    category={product.category_name}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                      <span>{product.category_name}</span>
                      <span aria-hidden="true">·</span>
                      <span>{product.brand}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900">
                      {product.product_name}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
                      {product.description}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <span className="text-xs text-slate-500">Lowest sample rate</span>
                        <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                          {product.lowest_price !== null
                            ? formatCurrencyINR(product.lowest_price)
                            : 'N/A'}
                          <span className="ml-1 font-sans text-xs font-normal text-slate-500">
                            / {product.unit}
                          </span>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-emerald-700">
                        {product.supplier_count} suppliers
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onCompareProduct(product.product_id)}
                        className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
                      >
                        Compare Prices
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onBookProduct(product.product_id, bestOffer?.supplier_id)
                        }
                        className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-600 whitespace-nowrap"
                      >
                        Book Now
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Category Directory Strip */}
        <div className="mt-12 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Browse by Material Category
            </h3>
            <span className="text-xs text-slate-500">
              Select a category to filter catalog and supplier pricing
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((cat) => (
              <button
                key={cat.category_id}
                type="button"
                onClick={() => onSelectCategory(cat.category_id)}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-orange-500 hover:bg-orange-50/50 hover:text-slate-900"
              >
                <span className="truncate">{cat.category_name}</span>
                <span className="ml-2 font-mono text-[11px] text-slate-400 tabular-nums">
                  {cat.product_count}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works & Why BuildCompare */}
      <section id="about-section" className="border-y border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              How BuildCompare Works
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Replace phone calls and multiple yard visits with one transparent workflow from price
              comparison to site delivery confirmation.
            </p>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-orange-400">
                <Scale className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
                01. Compare Supplier Rates
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Inspect side-by-side supplier offers for the exact brand and grade you need, with
                the lowest in-stock rate automatically highlighted.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-orange-400">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
                02. Book Online with Server Pricing
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Enter quantity, delivery address, and target site date. Totals are verified against
                saved supplier catalogs and assigned a unique booking ID.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-orange-400">
                <Truck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
                03. Track Stage-by-Stage Delivery
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Follow order progress across five clear stages from Booking Placed to Out for
                Delivery and Delivered directly in your dashboard.
              </p>
            </div>
          </div>

          {/* Why Choose BuildCompare */}
          <div className="mt-12 grid gap-6 border-t border-slate-200 pt-10 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: ShieldCheck,
                title: 'Verified Supplier Catalog',
                text: 'Every supplier entry includes depot city, direct phone contact, and stock status.',
              },
              {
                icon: CheckCircle2,
                title: 'Transparent Unit Math',
                text: 'Clear per-bag, per-bar, and per-ton comparisons with zero hidden calculations.',
              },
              {
                icon: Building2,
                title: 'Built for Builders & Homeowners',
                text: 'Suitable for single-room renovations as well as full RCC structural schedules.',
              },
              {
                icon: Truck,
                title: 'Scheduled Site Dispatch',
                text: 'Specify preferred delivery dates and monitor dispatch updates from your phone.',
              },
            ].map((pillar) => (
              <div key={pillar.title} className="flex items-start gap-3">
                <pillar.icon className="mt-0.5 h-5 w-5 shrink-0 text-orange-600" />
                <div>
                  <h4 className="font-display text-sm font-semibold text-slate-900">
                    {pillar.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{pillar.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Suppliers & Customer Testimonials */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Featured Regional Suppliers
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Sample supplier network stocked across structural and finishing categories.
            </p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {suppliers.slice(0, 4).map((sup) => (
                <div
                  key={sup.supplier_id}
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      {sup.supplier_name}
                    </h3>
                    <span className="text-xs font-medium text-slate-500">{sup.city}</span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">{sup.address}</p>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">{sup.phone}</span>
                    <span>{sup.offered_products_count} materials</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Builder Feedback
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Sample site procurement outcomes using multi-supplier comparison.
            </p>
            <div className="mt-6 space-y-4">
              <blockquote className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-sm leading-relaxed text-slate-700">
                  “Comparing UltraTech and ACC bag rates across four depots saved us ₹15 per bag on
                  a 240-bag roof slab pour without spending half a day calling dealers.”
                </p>
                <footer className="mt-3 text-xs text-slate-500">
                  <span className="font-semibold text-slate-900">Raghavendra Rao</span>
                  <span aria-hidden="true"> · </span>
                  <span>Civil Contractor, Kaveri Residential Works</span>
                </footer>
              </blockquote>
              <blockquote className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-sm leading-relaxed text-slate-700">
                  “Having the booking confirmation ID and dispatch stage visible in one dashboard
                  helped our site supervisor coordinate unloading crews accurately.”
                </p>
                <footer className="mt-3 text-xs text-slate-500">
                  <span className="font-semibold text-slate-900">Meenakshi Iyer</span>
                  <span aria-hidden="true"> · </span>
                  <span>Project Architect, Studio Grid Bengaluru</span>
                </footer>
              </blockquote>
            </div>
          </div>
        </div>
      </section>

      {/* Contact & Footer */}
      <footer className="bg-slate-900 text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-3">
            <div>
              <div className="font-display text-lg font-bold text-white">
                Build<span className="text-orange-500">Compare</span>
              </div>
              <p className="mt-2 max-w-sm text-xs leading-relaxed text-slate-400">
                Construction materials comparison, online booking, and stage-based delivery
                tracking platform. All prices and supplier records shown are demonstration sample
                data.
              </p>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-white">Platform Navigation</h3>
              <ul className="mt-3 space-y-2 text-xs">
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('materials')}
                    className="hover:text-white"
                  >
                    Browse Materials Catalog
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('compare')}
                    className="hover:text-white"
                  >
                    Compare Supplier Prices
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('login')}
                    className="hover:text-white"
                  >
                    Customer & Admin Sign In
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('register')}
                    className="hover:text-white"
                  >
                    Create Customer Account
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-white">Contact Desk</h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-400">
                <li className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-orange-400" />
                  <span>#42 Industrial Supply Corridor, Bengaluru 560058</span>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-orange-400" />
                  <span className="font-mono tabular-nums">+91 80 4120 8890</span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-orange-400" />
                  <span>support@buildcompare.demo</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
            <span>© {new Date().getFullYear()} BuildCompare. Demonstration platform.</span>
            <span>Sample prices & status-based tracking only (no live market or GPS feed).</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
