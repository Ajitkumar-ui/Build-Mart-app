import { useMemo, useState } from 'react';
import { Eye, Scale, Search, X } from 'lucide-react';
import type { Category, Product } from '../types';
import { compareSupplierOffers, formatCurrencyINR } from '../lib/domain';
import { MaterialImage } from './MaterialImage';

interface MaterialsCatalogProps {
  products: Product[];
  categories: Array<Category & { product_count: number }>;
  brands: string[];
  initialSearch?: string;
  initialCategoryId?: number | null;
  onCompareProduct: (productId: number) => void;
  onBookProduct: (productId: number, supplierId?: number) => void;
}

export function MaterialsCatalog({
  products,
  categories,
  brands,
  initialSearch = '',
  initialCategoryId = null,
  onCompareProduct,
  onBookProduct,
}: MaterialsCatalogProps) {
  const [search, setSearch] = useState(initialSearch);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | 'all'>(
    initialCategoryId || 'all'
  );
  const [selectedBrand, setSelectedBrand] = useState<string>('All');
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategoryId !== 'all' && p.category_id !== selectedCategoryId) return false;
      if (selectedBrand !== 'All' && p.brand !== selectedBrand) return false;
      if (q) {
        const hay = `${p.product_name} ${p.brand} ${p.category_name} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, selectedCategoryId, selectedBrand]);

  const resetFilters = () => {
    setSearch('');
    setSelectedCategoryId('all');
    setSelectedBrand('All');
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Construction Materials Catalog
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Browse {products.length} standardized materials across {categories.length} categories.
            Prices shown are demonstration sample rates.
          </p>
        </div>
        <div className="text-xs font-medium text-slate-500 font-mono tabular-nums">
          Showing {filteredProducts.length} of {products.length} items
        </div>
      </div>

      {/* Filter Bar */}
      <div className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-12">
        <div className="md:col-span-5">
          <label htmlFor="catalog-search" className="block text-xs font-medium text-slate-600">
            Search material or brand
          </label>
          <div className="relative mt-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <input
              id="catalog-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g. UltraTech, TMT, Bricks, M-Sand..."
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="md:col-span-4">
          <label htmlFor="catalog-category" className="block text-xs font-medium text-slate-600">
            Category
          </label>
          <select
            id="catalog-category"
            value={selectedCategoryId}
            onChange={(e) =>
              setSelectedCategoryId(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-orange-500 focus:outline-none"
          >
            <option value="all">All Categories ({categories.length})</option>
            {categories.map((c) => (
              <option key={c.category_id} value={c.category_id}>
                {c.category_name} ({c.product_count})
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="catalog-brand" className="block text-xs font-medium text-slate-600">
            Brand
          </label>
          <select
            id="catalog-brand"
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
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

      {/* Category Quick Filter Tabs */}
      <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
        <button
          type="button"
          onClick={() => setSelectedCategoryId('all')}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            selectedCategoryId === 'all'
              ? 'bg-slate-900 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat.category_id}
            type="button"
            onClick={() => setSelectedCategoryId(cat.category_id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              selectedCategoryId === cat.category_id
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {cat.category_name}
          </button>
        ))}
      </div>

      {/* Empty State */}
      {filteredProducts.length === 0 ? (
        <div className="mt-10 rounded-xl border border-slate-200 bg-white p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            No matching construction materials found
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Adjust your search term, category, or brand filter to view available supplies.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((product) => {
            const bestOffer = product.offers.find((o) => o.is_lowest) || product.offers[0];
            const inStockCount = product.offers.filter(
              (o) => o.availability !== 'Out of Stock'
            ).length;

            return (
              <article
                key={product.product_id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <MaterialImage
                    src={product.image}
                    alt={`${product.product_name} (${product.brand})`}
                    category={product.category_name}
                    className="h-full w-full"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span>
                        {product.category_name} · {product.brand}
                      </span>
                      <span
                        className={
                          inStockCount > 0 ? 'font-medium text-emerald-700' : 'text-red-700'
                        }
                      >
                        {inStockCount > 0 ? 'In Stock' : 'Out of Stock'}
                      </span>
                    </div>

                    <h2 className="mt-1.5 font-display text-base font-semibold text-slate-900">
                      {product.product_name}
                    </h2>
                    <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
                      {product.description}
                    </p>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <div className="text-xs text-slate-500">
                          {bestOffer ? `Best via ${bestOffer.supplier_name}` : 'No supplier quotes'}
                        </div>
                        <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                          {product.lowest_price !== null
                            ? formatCurrencyINR(product.lowest_price)
                            : 'N/A'}
                          <span className="ml-1 font-sans text-xs font-normal text-slate-500">
                            / {product.unit}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDetailProduct(product)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Details
                      </button>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onCompareProduct(product.product_id)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Scale className="h-3.5 w-3.5 text-orange-600" />
                        Compare ({product.supplier_count})
                      </button>
                      <button
                        type="button"
                        disabled={!bestOffer || bestOffer.availability === 'Out of Stock'}
                        onClick={() => onBookProduct(product.product_id, bestOffer?.supplier_id)}
                        className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-slate-300 whitespace-nowrap"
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
      )}

      {/* Product Details Modal */}
      {detailProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <div>
                <div className="text-xs font-medium text-slate-500">
                  {detailProduct.category_name} · {detailProduct.brand} · Unit:{' '}
                  {detailProduct.unit}
                </div>
                <h2
                  id="product-modal-title"
                  className="mt-1 font-display text-xl font-bold text-slate-900"
                >
                  {detailProduct.product_name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close product details"
                onClick={() => setDetailProduct(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6">
              <div className="grid gap-6 sm:grid-cols-12">
                <div className="aspect-[4/3] overflow-hidden rounded-xl bg-slate-100 sm:col-span-5">
                  <MaterialImage
                    src={detailProduct.image}
                    alt={detailProduct.product_name}
                    category={detailProduct.category_name}
                    className="h-full w-full"
                  />
                </div>
                <div className="sm:col-span-7">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Specification
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    {detailProduct.description}
                  </p>
                  <p className="mt-3 text-xs text-slate-500">
                    Measurement unit: <strong className="text-slate-800">{detailProduct.unit}</strong>{' '}
                    · Demonstration sample pricing across {detailProduct.supplier_count} suppliers.
                  </p>
                </div>
              </div>

              <h3 className="mt-6 font-display text-sm font-semibold text-slate-900">
                Available Supplier Quotes
              </h3>
              <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Supplier</th>
                      <th className="px-4 py-2.5 font-semibold">City</th>
                      <th className="px-4 py-2.5 font-semibold">Availability</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Sample Price</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {compareSupplierOffers(detailProduct.offers, 'lowest').map((offer) => (
                      <tr key={offer.id} className={offer.is_lowest ? 'bg-emerald-50/50' : ''}>
                        <td className="px-4 py-3 font-medium text-slate-900">
                          {offer.supplier_name}
                          {offer.is_lowest && (
                            <span className="ml-2 text-xs font-semibold text-emerald-700">
                              Lowest Price
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{offer.supplier_city}</td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-700">
                          {offer.availability}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                          {formatCurrencyINR(offer.price)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={offer.availability === 'Out of Stock'}
                            onClick={() => {
                              setDetailProduct(null);
                              onBookProduct(detailProduct.product_id, offer.supplier_id);
                            }}
                            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-slate-300"
                          >
                            Book
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
