import React, { useState } from 'react';
import './FilterSidebar.css';

const CATEGORIES = [
  'Electronics', 'Laptops', 'Mobiles', 'Clothing Men', 'Clothing Women',
  'Beauty', 'Toys & Games', 'Sports & Fitness', 'Automotive',
  'Pet Supplies', 'Home & Kitchen', 'Health', 'Books',
];

const PRICE_RANGES = [
  { label: 'Under ₹500', min: 0, max: 500 },
  { label: '₹500 – ₹1,000', min: 500, max: 1000 },
  { label: '₹1,000 – ₹5,000', min: 1000, max: 5000 },
  { label: '₹5,000 – ₹20,000', min: 5000, max: 20000 },
  { label: '₹20,000 – ₹50,000', min: 20000, max: 50000 },
  { label: 'Above ₹50,000', min: 50000, max: null },
];

const RATINGS = [4.5, 4.0, 3.5, 3.0];

export default function FilterSidebar({ filters, onChange, productCount }) {
  const [customMin, setCustomMin] = useState('');
  const [customMax, setCustomMax] = useState('');

  const handleCategory = (cat) => {
    onChange({ ...filters, category: filters.category === cat ? null : cat, page: 1 });
  };

  const handlePriceRange = (range) => {
    const isActive = filters.min_price === range.min && filters.max_price === range.max;
    if (isActive) {
      onChange({ ...filters, min_price: null, max_price: null, page: 1 });
    } else {
      onChange({ ...filters, min_price: range.min, max_price: range.max, page: 1 });
    }
  };

  const handleRating = (r) => {
    onChange({ ...filters, min_rating: filters.min_rating === r ? null : r, page: 1 });
  };

  const handleCustomPrice = () => {
    const min = customMin ? parseFloat(customMin) : null;
    const max = customMax ? parseFloat(customMax) : null;
    onChange({ ...filters, min_price: min, max_price: max, page: 1 });
  };

  const handleClearAll = () => {
    setCustomMin('');
    setCustomMax('');
    onChange({ category: filters.category, page: 1 });
  };

  const hasActiveFilters = filters.min_price != null || filters.max_price != null || filters.min_rating != null;

  return (
    <aside className="filter-sidebar card">
      <div className="filter-header">
        <h3 className="filter-title">Filters</h3>
        {hasActiveFilters && (
          <button className="filter-clear-btn" onClick={handleClearAll}>Clear All</button>
        )}
      </div>

      {productCount !== undefined && (
        <p className="filter-count">{productCount.toLocaleString('en-IN')} products found</p>
      )}

      {/* Categories */}
      <div className="filter-section">
        <h4 className="filter-section-title">Category</h4>
        <div className="filter-options">
          {CATEGORIES.map(cat => (
            <label key={cat} className={`filter-option${filters.category === cat ? ' active' : ''}`}>
              <input
                type="radio"
                name="category"
                checked={filters.category === cat}
                onChange={() => handleCategory(cat)}
              />
              <span className="filter-option-label">{cat}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <div className="filter-section">
        <h4 className="filter-section-title">Price Range</h4>
        <div className="filter-options">
          {PRICE_RANGES.map((range, i) => {
            const isActive = filters.min_price === range.min && filters.max_price === range.max;
            return (
              <label key={i} className={`filter-option${isActive ? ' active' : ''}`}>
                <input
                  type="radio"
                  name="price"
                  checked={isActive}
                  onChange={() => handlePriceRange(range)}
                />
                <span className="filter-option-label">{range.label}</span>
              </label>
            );
          })}
        </div>
        {/* Custom price */}
        <div className="filter-custom-price">
          <span className="filter-section-title" style={{ fontSize: 12, marginBottom: 8, display: 'block' }}>Custom Range</span>
          <div className="custom-price-inputs">
            <input
              type="number"
              placeholder="Min ₹"
              value={customMin}
              onChange={e => setCustomMin(e.target.value)}
              className="custom-price-input"
            />
            <span>–</span>
            <input
              type="number"
              placeholder="Max ₹"
              value={customMax}
              onChange={e => setCustomMax(e.target.value)}
              className="custom-price-input"
            />
          </div>
          <button className="btn btn-sm btn-primary btn-block" style={{ marginTop: 8 }} onClick={handleCustomPrice}>
            Apply
          </button>
        </div>
      </div>

      {/* Rating */}
      <div className="filter-section">
        <h4 className="filter-section-title">Customer Rating</h4>
        <div className="filter-options">
          {RATINGS.map(r => (
            <label key={r} className={`filter-option${filters.min_rating === r ? ' active' : ''}`}>
              <input
                type="radio"
                name="rating"
                checked={filters.min_rating === r}
                onChange={() => handleRating(r)}
              />
              <span className="filter-option-label rating-option">
                <span className="stars-display">
                  {[1,2,3,4,5].map(s => (
                    <span key={s} style={{ color: s <= r ? '#ff9f00' : '#e0e0e0', fontSize: 14 }}>★</span>
                  ))}
                </span>
                <span>{r}+ Stars</span>
              </span>
            </label>
          ))}
        </div>
      </div>
    </aside>
  );
}
