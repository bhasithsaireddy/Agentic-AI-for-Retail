import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { API_BASE } from '../config';
import './Header.css';

const API = API_BASE;

const CATEGORIES = [
  { name: 'Electronics', icon: '💻' },
  { name: 'Laptops', icon: '🖥️' },
  { name: 'Mobiles', icon: '📱' },
  { name: 'Clothing Men', icon: '👔' },
  { name: 'Clothing Women', icon: '👗' },
  { name: 'Beauty', icon: '💄' },
  { name: 'Toys & Games', icon: '🧸' },
  { name: 'Sports & Fitness', icon: '🏋️' },
  { name: 'Automotive', icon: '🚗' },
  { name: 'Pet Supplies', icon: '🐾' },
  { name: 'Home & Kitchen', icon: '🏠' },
  { name: 'Health', icon: '💊' },
  { name: 'Books', icon: '📚' },
];

export default function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const { totalItems } = useCart();
  const { totalWishlist } = useWishlist();
  const { user, logout } = useAuth();

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const searchRef = useRef(null);
  const categoryRef = useRef(null);
  const userMenuRef = useRef(null);
  const debounceRef = useRef(null);

  // Shadow on scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close dropdowns on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setCategoryMenuOpen(false);
    setShowSuggestions(false);
  }, [location]);

  // Click outside to close
  useEffect(() => {
    const handler = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
      if (categoryRef.current && !categoryRef.current.contains(e.target)) {
        setCategoryMenuOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Debounced autocomplete
  const fetchSuggestions = useCallback(async (q) => {
    if (!q.trim() || q.length < 2) { setSuggestions([]); return; }
    setIsSearching(true);
    try {
      const { data } = await axios.get(`${API}/api/search`, { params: { q, limit: 8 } });
      setSuggestions(data);
    } catch {
      setSuggestions([]);
    } finally {
      setIsSearching(false);
    }
  }, []);

  const handleQueryChange = (e) => {
    const val = e.target.value;
    setQuery(val);
    setShowSuggestions(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(val), 300);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setShowSuggestions(false);
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  const handleSuggestionClick = (item) => {
    setQuery(item.title);
    setShowSuggestions(false);
    navigate(`/products/${item.asin}`);
  };

  const handleCategorySelect = (cat) => {
    setCategoryMenuOpen(false);
    navigate(`/category/${encodeURIComponent(cat)}`);
  };

  return (
    <header className={`header${scrolled ? ' header-scrolled' : ''}`}>
      {/* Top announcement bar */}
      <div className="header-announcement">
        <span>🚚 Free delivery on orders over ₹499 &nbsp;|&nbsp; 🔄 Easy 30-day returns &nbsp;|&nbsp; 🔒 Secure payments</span>
      </div>

      {/* Main header */}
      <div className="header-main">
        <div className="header-inner">
          {/* Logo */}
          <Link to="/" className="header-logo">
            <span className="logo-icon">🛒</span>
            <span className="logo-text">
              SmartCart <span className="logo-x">AI</span>
            </span>
          </Link>

          {/* Category dropdown */}
          <div className="header-category-wrap" ref={categoryRef}>
            <button
              className="header-category-btn"
              onClick={() => setCategoryMenuOpen(!categoryMenuOpen)}
            >
              <span>All Categories</span>
              <svg width="10" height="6" viewBox="0 0 10 6" fill="none">
                <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            {categoryMenuOpen && (
              <div className="category-dropdown">
                <div className="category-dropdown-grid">
                  {CATEGORIES.map(cat => (
                    <button
                      key={cat.name}
                      className="category-dropdown-item"
                      onClick={() => handleCategorySelect(cat.name)}
                    >
                      <span className="cat-icon">{cat.icon}</span>
                      <span>{cat.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Search bar */}
          <div className="header-search-wrap" ref={searchRef}>
            <form className="header-search" onSubmit={handleSearch}>
              <input
                type="text"
                placeholder="Search for products, brands and more..."
                value={query}
                onChange={handleQueryChange}
                onFocus={() => query.length >= 2 && setShowSuggestions(true)}
                className="header-search-input"
              />
              <button type="submit" className="header-search-btn" aria-label="Search">
                {isSearching ? (
                  <span className="search-spinner" />
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
                  </svg>
                )}
              </button>
            </form>

            {/* Autocomplete dropdown */}
            {showSuggestions && suggestions.length > 0 && (
              <div className="search-suggestions">
                {suggestions.map((item, i) => (
                  <button key={i} className="suggestion-item" onClick={() => handleSuggestionClick(item)}>
                    <div className="suggestion-img-wrap">
                      {item.image_url ? (
                        <img src={item.image_url} alt="" className="suggestion-img" onError={e => { e.target.style.display='none'; }} />
                      ) : (
                        <div className="suggestion-img-placeholder">🛍️</div>
                      )}
                    </div>
                    <div className="suggestion-info">
                      <span className="suggestion-title">{item.title.slice(0, 60)}{item.title.length > 60 ? '...' : ''}</span>
                      <div className="suggestion-meta">
                        <span className="suggestion-cat">{item.category}</span>
                        <span className="suggestion-price">₹{item.price_inr?.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </button>
                ))}
                <button
                  className="suggestion-see-all"
                  onClick={handleSearch}
                >
                  See all results for "{query}"
                </button>
              </div>
            )}
          </div>

          {/* Right actions */}
          <div className="header-actions">
            <Link to="/wishlist" className="header-action-btn" title="Wishlist">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
              {totalWishlist > 0 && <span className="action-badge">{totalWishlist}</span>}
              <span className="action-label hide-mobile">Wishlist</span>
            </Link>

            <Link to="/cart" className="header-action-btn header-cart-btn" title="Cart">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
              </svg>
              {totalItems > 0 && <span className="action-badge cart-badge">{totalItems}</span>}
              <span className="action-label hide-mobile">Cart</span>
            </Link>

            {/* Auth: user menu or login */}
            {user ? (
              <div className="header-user-wrap" ref={userMenuRef}>
                <button
                  className="header-action-btn header-user-btn"
                  onClick={() => setUserMenuOpen((o) => !o)}
                  title={user.username}
                >
                  <span className="user-avatar-icon">{user.avatar_emoji || '👤'}</span>
                  <span className="action-label hide-mobile">{user.username}</span>
                  <svg width="10" height="6" viewBox="0 0 10 6" fill="none" style={{marginLeft:2}}>
                    <path d="M1 1l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </button>
                {userMenuOpen && (
                  <div className="user-dropdown">
                    <div className="user-dropdown-header">
                      <span className="user-dropdown-avatar">{user.avatar_emoji || '👤'}</span>
                      <div>
                        <p className="user-dropdown-name">{user.username}</p>
                        <p className="user-dropdown-email">{user.email}</p>
                      </div>
                    </div>
                    <Link to="/orders" className="user-dropdown-item" onClick={() => setUserMenuOpen(false)}>
                      📦 My Orders
                    </Link>
                    <button
                      className="user-dropdown-item user-dropdown-logout"
                      onClick={() => { logout(); setUserMenuOpen(false); navigate('/'); }}
                    >
                      🚪 Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link to="/login" className="header-action-btn" title="Login">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
                </svg>
                <span className="action-label hide-mobile">Login</span>
              </Link>
            )}
          </div>

          {/* Mobile menu toggle */}
          <button
            className="mobile-menu-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Menu"
          >
            {mobileMenuOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {/* Category nav bar */}
      <nav className="header-nav">
        <div className="header-nav-inner">
          <Link to="/" className={`nav-link${location.pathname === '/' ? ' active' : ''}`}>Home</Link>
          {CATEGORIES.slice(0, 8).map(cat => (
            <Link
              key={cat.name}
              to={`/category/${encodeURIComponent(cat.name)}`}
              className={`nav-link${location.pathname === `/category/${encodeURIComponent(cat.name)}` ? ' active' : ''}`}
            >
              {cat.icon} {cat.name}
            </Link>
          ))}
          <Link to="/products" className="nav-link nav-link-all">View All →</Link>
        </div>
      </nav>

      {/* Mobile overlay menu */}
      {mobileMenuOpen && (
        <div className="mobile-menu">
          <form className="mobile-search" onSubmit={handleSearch}>
            <input
              type="text"
              placeholder="Search products..."
              value={query}
              onChange={handleQueryChange}
            />
            <button type="submit">🔍</button>
          </form>
          <div className="mobile-menu-links">
            {CATEGORIES.map(cat => (
              <button
                key={cat.name}
                className="mobile-menu-link"
                onClick={() => { handleCategorySelect(cat.name); setMobileMenuOpen(false); }}
              >
                <span>{cat.icon}</span> {cat.name}
              </button>
            ))}
          </div>
          <div className="mobile-menu-bottom">
            <Link to="/wishlist" className="mobile-btn" onClick={() => setMobileMenuOpen(false)}>
              ❤️ Wishlist {totalWishlist > 0 && `(${totalWishlist})`}
            </Link>
            <Link to="/cart" className="mobile-btn" onClick={() => setMobileMenuOpen(false)}>
              🛒 Cart {totalItems > 0 && `(${totalItems})`}
            </Link>
            {user ? (
              <>
                <Link to="/orders" className="mobile-btn" onClick={() => setMobileMenuOpen(false)}>
                  📦 My Orders
                </Link>
                <button className="mobile-btn" onClick={() => { logout(); setMobileMenuOpen(false); navigate('/'); }}>
                  🚪 Sign Out ({user.username})
                </button>
              </>
            ) : (
              <Link to="/login" className="mobile-btn" onClick={() => setMobileMenuOpen(false)}>
                👤 Login / Register
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
