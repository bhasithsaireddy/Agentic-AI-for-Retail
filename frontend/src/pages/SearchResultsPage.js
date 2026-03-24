import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import ProductCard from '../components/ProductCard';
import Pagination from '../components/Pagination';
import FilterSidebar from '../components/FilterSidebar';
import './SearchResultsPage.css';

import { API_BASE } from '../config';

const API = `${API_BASE}/api`;

const SORT_OPTIONS = [
  { value: 'relevance', label: 'Most Relevant' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Best Rated' },
  { value: 'reviews', label: 'Most Reviews' },
];

export default function SearchResultsPage() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q') || '';

  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Filters
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('relevance');
  const [perPage, setPerPage] = useState(20);
  const [filters, setFilters] = useState({ category: '', min_price: '', max_price: '', min_rating: '' });
  const [viewMode, setViewMode] = useState('grid');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const totalPages = Math.ceil(total / perPage);

  const fetchResults = useCallback(async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const params = {
        search: query,
        page,
        per_page: perPage,
        sort_by: sort === 'relevance' ? '' : sort,
        ...filters,
      };
      // Remove empty params
      Object.keys(params).forEach((k) => { if (!params[k]) delete params[k]; });
      const res = await axios.get(`${API}/products`, { params });
      setProducts(res.data.products || []);
      setTotal(res.data.total || 0);
    } catch (e) {
      setError('Failed to load search results. Please try again.');
      setProducts([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [query, page, sort, perPage, filters]);

  useEffect(() => {
    fetchResults();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [fetchResults]);

  // Reset page when query changes
  useEffect(() => {
    setPage(1);
    setFilters({ category: '', min_price: '', max_price: '', min_rating: '' });
  }, [query]);

  const handleFiltersChange = (newFilters) => {
    setFilters(newFilters);
    setPage(1);
  };

  const handleClearFilters = () => {
    setFilters({ category: '', min_price: '', max_price: '', min_rating: '' });
    setSort('relevance');
    setPage(1);
  };

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  return (
    <div className="search-results-page">
      <div className="container">
        {/* Search header */}
        <div className="search-results-header">
          <div className="search-results-title">
            {loading ? (
              <span className="searching-text">Searching for <strong>"{query}"</strong>…</span>
            ) : error ? (
              <span className="error-text">⚠️ Something went wrong</span>
            ) : (
              <>
                {total > 0 ? (
                  <span>
                    Showing <strong>{total.toLocaleString()}</strong> results for{' '}
                    <span className="search-query">"{query}"</span>
                  </span>
                ) : (
                  <span>No results found for <span className="search-query">"{query}"</span></span>
                )}
              </>
            )}
          </div>
        </div>

        {/* Suggestions when no results */}
        {!loading && !error && total === 0 && (
          <div className="no-results-box card">
            <div style={{ fontSize: 64, marginBottom: 12 }}>🔍</div>
            <h2>No results found</h2>
            <p>We couldn't find anything matching <strong>"{query}"</strong>.</p>
            <ul className="search-tips">
              <li>Check your spelling</li>
              <li>Try more general terms</li>
              <li>Try different keywords</li>
            </ul>
            <div className="no-results-actions">
              <Link to="/products" className="btn btn-primary">Browse All Products</Link>
              <Link to="/" className="btn btn-outline">Go to Home</Link>
            </div>
          </div>
        )}

        {(loading || total > 0) && (
          <div className="search-layout">
            {/* Sidebar */}
            <FilterSidebar
              filters={filters}
              onFiltersChange={handleFiltersChange}
              totalProducts={total}
              isOpen={sidebarOpen}
              onClose={() => setSidebarOpen(false)}
            />

            {/* Main */}
            <div className="search-main">
              {/* Toolbar */}
              <div className="search-toolbar card">
                <button
                  className="filter-toggle-btn"
                  onClick={() => setSidebarOpen(true)}
                >
                  ☰ Filters {activeFilterCount > 0 && <span className="filter-badge">{activeFilterCount}</span>}
                </button>

                <div className="toolbar-right">
                  <div className="view-toggle">
                    <button
                      className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                      onClick={() => setViewMode('grid')} title="Grid view"
                    >⊞</button>
                    <button
                      className={`view-btn ${viewMode === 'list' ? 'active' : ''}`}
                      onClick={() => setViewMode('list')} title="List view"
                    >≡</button>
                  </div>

                  <select
                    className="sort-select"
                    value={sort}
                    onChange={(e) => { setSort(e.target.value); setPage(1); }}
                  >
                    {SORT_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>

                  <select
                    className="per-page-select"
                    value={perPage}
                    onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
                  >
                    <option value={20}>20 / page</option>
                    <option value={40}>40 / page</option>
                    <option value={60}>60 / page</option>
                  </select>
                </div>
              </div>

              {/* Active filter pills */}
              {(activeFilterCount > 0 || sort !== 'relevance') && (
                <div className="active-filters">
                  {filters.category && (
                    <span className="filter-pill">
                      {filters.category}
                      <button onClick={() => { setFilters({ ...filters, category: '' }); setPage(1); }}>✕</button>
                    </span>
                  )}
                  {(filters.min_price || filters.max_price) && (
                    <span className="filter-pill">
                      {filters.min_price ? `₹${filters.min_price}` : '₹0'} – {filters.max_price ? `₹${filters.max_price}` : '∞'}
                      <button onClick={() => { setFilters({ ...filters, min_price: '', max_price: '' }); setPage(1); }}>✕</button>
                    </span>
                  )}
                  {filters.min_rating && (
                    <span className="filter-pill">
                      ⭐ {filters.min_rating}+ stars
                      <button onClick={() => { setFilters({ ...filters, min_rating: '' }); setPage(1); }}>✕</button>
                    </span>
                  )}
                  {sort !== 'relevance' && (
                    <span className="filter-pill">
                      Sort: {SORT_OPTIONS.find(o => o.value === sort)?.label}
                      <button onClick={() => setSort('relevance')}>✕</button>
                    </span>
                  )}
                  <button className="clear-filters-link" onClick={handleClearFilters}>Clear all</button>
                </div>
              )}

              {/* Products grid/list */}
              {loading ? (
                <div className={viewMode === 'grid' ? 'products-grid' : 'products-list'}>
                  {Array(8).fill(0).map((_, i) => (
                    <div key={i} className="skeleton skeleton-card" />
                  ))}
                </div>
              ) : (
                <div className={viewMode === 'grid' ? 'products-grid' : 'products-list'}>
                  {products.map((p) => (
                    <ProductCard key={p.asin} product={p} layout={viewMode} />
                  ))}
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && !loading && (
                <Pagination
                  currentPage={page}
                  totalPages={totalPages}
                  onPageChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
