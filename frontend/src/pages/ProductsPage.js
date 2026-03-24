import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import ProductCard from '../components/ProductCard';
import FilterSidebar from '../components/FilterSidebar';
import Pagination from '../components/Pagination';
import './ProductsPage.css';

import { API_BASE } from '../config';

const API = API_BASE;

const SORT_OPTIONS = [
  { value: 'popularity', label: '🏆 Popularity' },
  { value: 'rating', label: '⭐ Rating' },
  { value: 'reviews', label: '💬 Most Reviewed' },
  { value: 'price_asc', label: '💰 Price: Low to High' },
  { value: 'price_desc', label: '💸 Price: High to Low' },
];

const PER_PAGE_OPTIONS = [20, 40, 60];

export default function ProductsPage() {
  const { category: urlCategory } = useParams();
  const [searchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid'); // grid | list

  const [filters, setFilters] = useState({
    category: urlCategory ? decodeURIComponent(urlCategory) : null,
    min_price: null,
    max_price: null,
    min_rating: null,
    page: 1,
    per_page: 20,
    sort_by: searchParams.get('sort_by') || 'popularity',
  });

  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Sync category from URL param
  useEffect(() => {
    if (urlCategory) {
      setFilters(prev => ({
        ...prev,
        category: decodeURIComponent(urlCategory),
        page: 1,
      }));
    }
  }, [urlCategory]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page: filters.page, per_page: filters.per_page, sort_by: filters.sort_by };
      if (filters.category) params.category = filters.category;
      if (filters.min_price != null) params.min_price = filters.min_price;
      if (filters.max_price != null) params.max_price = filters.max_price;
      if (filters.min_rating != null) params.min_rating = filters.min_rating;
      if (searchParams.get('q')) params.search = searchParams.get('q');

      const { data } = await axios.get(`${API}/api/products`, { params });
      setProducts(data.products || []);
      setTotal(data.total || 0);
      setTotalPages(data.total_pages || 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Failed to fetch products:', err);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [filters, searchParams]);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  const handleFiltersChange = (newFilters) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  };

  const handleSortChange = (e) => {
    setFilters(prev => ({ ...prev, sort_by: e.target.value, page: 1 }));
  };

  const handlePerPageChange = (pp) => {
    setFilters(prev => ({ ...prev, per_page: pp, page: 1 }));
  };

  const handlePageChange = (p) => {
    setFilters(prev => ({ ...prev, page: p }));
  };

  const activeCategory = filters.category;
  const searchQ = searchParams.get('q');

  return (
    <div className="products-page">
      {/* Breadcrumb */}
      <div className="container">
        <div className="breadcrumb">
          <Link to="/">Home</Link>
          <span className="breadcrumb-sep">›</span>
          <span>Products</span>
          {activeCategory && (
            <>
              <span className="breadcrumb-sep">›</span>
              <span>{activeCategory}</span>
            </>
          )}
          {searchQ && (
            <>
              <span className="breadcrumb-sep">›</span>
              <span>Search: "{searchQ}"</span>
            </>
          )}
        </div>
      </div>

      <div className="container products-layout">
        {/* Filter sidebar - desktop */}
        <div className={`products-sidebar${showMobileFilters ? ' mobile-open' : ''}`}>
          <FilterSidebar
            filters={filters}
            onChange={handleFiltersChange}
            productCount={total}
          />
        </div>

        {/* Mobile filter overlay */}
        {showMobileFilters && (
          <div className="mobile-filter-overlay" onClick={() => setShowMobileFilters(false)} />
        )}

        {/* Products area */}
        <div className="products-main">
          {/* Toolbar */}
          <div className="products-toolbar card">
            <div className="toolbar-left">
              <button
                className="btn btn-sm btn-outline mobile-filter-btn"
                onClick={() => setShowMobileFilters(!showMobileFilters)}
              >
                🔧 Filters
              </button>
              {total > 0 && (
                <span className="toolbar-count">
                  Showing <strong>{((filters.page - 1) * filters.per_page) + 1}–{Math.min(filters.page * filters.per_page, total)}</strong> of <strong>{total.toLocaleString('en-IN')}</strong> products
                </span>
              )}
            </div>
            <div className="toolbar-right">
              <div className="view-toggle">
                <button
                  className={`view-btn${viewMode === 'grid' ? ' active' : ''}`}
                  onClick={() => setViewMode('grid')}
                  title="Grid view"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                    <rect x="0" y="0" width="6" height="6" rx="1"/>
                    <rect x="10" y="0" width="6" height="6" rx="1"/>
                    <rect x="0" y="10" width="6" height="6" rx="1"/>
                    <rect x="10" y="10" width="6" height="6" rx="1"/>
                  </svg>
                </button>
                <button
                  className={`view-btn${viewMode === 'list' ? ' active' : ''}`}
                  onClick={() => setViewMode('list')}
                  title="List view"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                    <rect x="0" y="1" width="16" height="3" rx="1"/>
                    <rect x="0" y="7" width="16" height="3" rx="1"/>
                    <rect x="0" y="13" width="16" height="3" rx="1"/>
                  </svg>
                </button>
              </div>
              <select className="sort-select" value={filters.sort_by} onChange={handleSortChange}>
                {SORT_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              <div className="per-page-btns hide-mobile">
                <span className="per-page-label">Show:</span>
                {PER_PAGE_OPTIONS.map(pp => (
                  <button
                    key={pp}
                    className={`per-page-btn${filters.per_page === pp ? ' active' : ''}`}
                    onClick={() => handlePerPageChange(pp)}
                  >
                    {pp}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Active filter pills */}
          {(filters.min_price != null || filters.max_price != null || filters.min_rating != null) && (
            <div className="active-filters">
              {filters.min_price != null && (
                <span className="filter-pill">
                  Min ₹{filters.min_price?.toLocaleString('en-IN')}
                  <button onClick={() => setFilters(prev => ({ ...prev, min_price: null, page: 1 }))}>✕</button>
                </span>
              )}
              {filters.max_price != null && (
                <span className="filter-pill">
                  Max ₹{filters.max_price?.toLocaleString('en-IN')}
                  <button onClick={() => setFilters(prev => ({ ...prev, max_price: null, page: 1 }))}>✕</button>
                </span>
              )}
              {filters.min_rating != null && (
                <span className="filter-pill">
                  ⭐ {filters.min_rating}+ Stars
                  <button onClick={() => setFilters(prev => ({ ...prev, min_rating: null, page: 1 }))}>✕</button>
                </span>
              )}
            </div>
          )}

          {/* Category header */}
          {activeCategory && (
            <div className="category-header card">
              <h1 className="category-page-title">
                {activeCategory}
              </h1>
              <p className="category-page-subtitle">
                Explore our wide range of {activeCategory} products
              </p>
            </div>
          )}

          {/* Loading */}
          {loading ? (
            <div className={viewMode === 'grid' ? 'products-grid' : 'products-list'}>
              {[...Array(12)].map((_, i) => (
                <div key={i} className="product-skeleton card">
                  <div className="skeleton" style={{ height: 200 }} />
                  <div style={{ padding: 12 }}>
                    <div className="skeleton" style={{ height: 12, marginBottom: 8, width: '60%' }} />
                    <div className="skeleton" style={{ height: 14, marginBottom: 6 }} />
                    <div className="skeleton" style={{ height: 14, marginBottom: 6, width: '80%' }} />
                    <div className="skeleton" style={{ height: 16, width: '40%' }} />
                  </div>
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="empty-state card">
              <span className="empty-state-icon">🔍</span>
              <h3>No products found</h3>
              <p>Try adjusting your filters or search for something else.</p>
              <button className="btn btn-primary" onClick={() => handleFiltersChange({ min_price: null, max_price: null, min_rating: null, page: 1 })}>
                Clear Filters
              </button>
            </div>
          ) : (
            <>
              <div className={viewMode === 'grid' ? 'products-grid' : 'products-list'}>
                {products.map(p => (
                  <ProductCard key={p.asin} product={p} layout={viewMode} />
                ))}
              </div>
              <Pagination page={filters.page} totalPages={totalPages} onPageChange={handlePageChange} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
