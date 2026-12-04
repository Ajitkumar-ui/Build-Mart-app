import { useMemo, useState } from 'react';
import { ArrowDownUp, CheckCircle2, Phone, Search } from 'lucide-react';
import type { Category, Product } from '../types';
import {
  compareSupplierOffers,
  formatCurrencyINR,
  type SortDirection,
} from '../lib/domain';
import { MaterialImage } from './MaterialImage';

interface ComparePricesProps {
  products: Product[];
  categories: Array<Category & { product_count: number }>;
  brands: string[];
  initialProductId?: number | null;
  initialSearch?: string;
  onBookOffer: (productId: number, supplierId: number) => void;
}

export function ComparePrices({
  products,
  categories,
  brands,
  initialProductId = null,
  initialSearch = '',
  onBookOffer,
}: ComparePricesProps) {
  const [search, setSearch] = useState(initialSearch);
  const [categoryFilter, setCategoryFilter] = useState<number | 'all'>('all');
  const [brandFilter, setBrandFilter] = useState<string>('All');
  const [sortOrder, setSortOrder] = useState<SortDirection>('lowest');
  const [selectedProductId, setSelectedProductId] = useState<number>(
    initialProductId || products[0]?.product_id || 1
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category_id !== categoryFilter) return false;
      if (brandFilter !== 'All' && p.brand !== brandFilter) return false;
      if (q) {
        const text = `${p.product_name} ${p.brand} ${p.category_name}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, categoryFilter, brandFilter]);

  const activeProduct =
    filteredProducts.find((p) => p.product_id === selectedProductId) ||
    filteredProducts[0] ||
    null;

  const sortedOffers = useMemo(() => {
    if (!activeProduct) return [];
    return compareSupplierOffers(activeProduct.offers, sortOrder);
  }, [activeProduct, sortOrder]);

  const lowestOffer = sortedOffers.find((o) => o.is_lowest);
  const highestPrice =
    sortedOffers.length > 0 ? Math.max(...sortedOffers.map((o) => o.price)) : 0;

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Supplier Price Comparison
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Select a material to compare supplier rates side by side. Prices below are
            demonstration sample figures, not live market quotes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-600">Sort offers:</span>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setSortOrder('lowest')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                sortOrder === 'lowest'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Lowest Price
            </button>
            <button
              type="button"
              onClick={() => setSortOrder('highest')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                sortOrder === 'highest'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Highest Price
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-12">
        <div className="md:col-span-5">
          <label htmlFor="compare-search" className="block text-xs font-medium text-slate-600">
            Search materials
          </label>
          <div className="relative mt-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <input
              id="compare-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Cement, UltraTech, Steel, Bricks..."
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>
        <div className="md:col-span-4">
          <label htmlFor="compare-category" className="block text-xs font-medium text-slate-600">
            Filter by category
          </label>
          <select
            id="compare-category"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.category_id} value={c.category_id}>
                {c.category_name}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <label htmlFor="compare-brand" className="block text-xs font-medium text-slate-600">
            Filter by brand
          </label>
          <select
            id="compare-brand"
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
          >
            <option value="All">All Brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Split: Material List (Left) + Comparison Matrix (Right) */}
      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Material Selector */}
        <aside className="lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Select Material ({filteredProducts.length})
              </h2>
            </div>
            <div className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto">
              {filteredProducts.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No materials match your current filters.
                </div>
              ) : (
                filteredProducts.map((p) => {
                  const selected = activeProduct?.product_id === p.product_id;
                  return (
                    <button
                      key={p.product_id}
                      type="button"
                      onClick={() => setSelectedProductId(p.product_id)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                        selected
                          ? 'bg-orange-50/80 text-slate-900'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-slate-900">
                          {p.product_name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {p.brand} · {p.category_name}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                          {p.lowest_price !== null ? formatCurrencyINR(p.lowest_price) : '—'}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {p.supplier_count} offers
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        {/* Active Material Comparison Matrix */}
        <section className="lg:col-span-8">
          {!activeProduct ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
              Select a material from the list to compare supplier prices.
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white">
              {/* Selected Material Header */}
              <div className="flex flex-col gap-5 border-b border-slate-200 p-6 sm:flex-row sm:items-center">
                <div className="h-24 w-32 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  <MaterialImage
                    src={activeProduct.image}
                    alt={activeProduct.product_name}
                    category={activeProduct.category_name}
                    className="h-full w-full"
                  />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-medium text-slate-500">
                    {activeProduct.category_name} · Brand: {activeProduct.brand} · Unit:{' '}
                    {activeProduct.unit}
                  </div>
                  <h2 className="mt-1 font-display text-xl font-bold text-slate-900">
                    {activeProduct.product_name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">{activeProduct.description}</p>
                </div>
              </div>

              {/* Savings Summary Bar */}
              {lowestOffer && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-emerald-50/70 px-6 py-3">
                  <div className="flex items-center gap-2 text-sm text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                    <span>
                      Lowest available sample rate:{' '}
                      <strong className="font-mono tabular-nums">
                        {formatCurrencyINR(lowestOffer.price)}
                      </strong>{' '}
                      per {activeProduct.unit} from{' '}
                      <strong>{lowestOffer.supplier_name}</strong>
                    </span>
                  </div>
                  {highestPrice > lowestOffer.price && (
                    <span className="font-mono text-xs font-semibold text-emerald-800 tabular-nums">
                      Save up to {formatCurrencyINR(highestPrice - lowestOffer.price)} / unit vs
                      highest quote
                    </span>
                  )}
                </div>
              )}

              {/* Comparison Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Supplier</th>
                      <th className="px-5 py-3 font-semibold">Brand</th>
                      <th className="px-5 py-3 font-semibold">Availability</th>
                      <th className="px-5 py-3 text-right font-semibold">
                        <button
                          type="button"
                          onClick={() =>
                            setSortOrder((prev) => (prev === 'lowest' ? 'highest' : 'lowest'))
                          }
                          className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-900"
                        >
                          Price / {activeProduct.unit}
                          <ArrowDownUp className="h-3.5 w-3.5" />
                        </button>
                      </th>
                      <th className="px-5 py-3 text-right font-semibold">Select Supplier</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sortedOffers.map((offer) => {
                      const isOut = offer.availability === 'Out of Stock';
                      return (
                        <tr
                          key={offer.id}
                          className={`transition-colors ${
                            offer.is_lowest
                              ? 'bg-emerald-50/40'
                              : isOut
                                ? 'bg-slate-50/60 opacity-75'
                                : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-5 py-4">
                            <div className="font-semibold text-slate-900">
                              {offer.supplier_name}
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                              <span>{offer.supplier_city}</span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                <Phone className="h-3 w-3" />
                                {offer.supplier_phone}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-slate-700">{activeProduct.brand}</td>
                          <td className="px-5 py-4">
                            <span
                              className={`text-xs font-semibold ${
                                offer.availability === 'In Stock'
                                  ? 'text-emerald-700'
                                  : offer.availability === 'Limited Stock'
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                              }`}
                            >
                              {offer.availability}
                            </span>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <div className="font-mono text-base font-bold text-slate-900 tabular-nums">
                              {formatCurrencyINR(offer.price)}
                            </div>
                            {offer.is_lowest ? (
                              <div className="text-[11px] font-semibold text-emerald-700">
                                Lowest Available
                              </div>
                            ) : offer.savings_vs_max > 0 ? (
                              <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                                {formatCurrencyINR(offer.savings_vs_max)} below max
                              </div>
                            ) : null}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              type="button"
                              disabled={isOut}
                              onClick={() =>
                                onBookOffer(activeProduct.product_id, offer.supplier_id)
                              }
                              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                                offer.is_lowest
                                  ? 'bg-orange-600 text-white hover:bg-orange-500'
                                  : 'bg-slate-900 text-white hover:bg-orange-600'
                              } disabled:cursor-not-allowed disabled:bg-slate-300`}
                            >
                              {isOut ? 'Unavailable' : 'Select & Book'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
