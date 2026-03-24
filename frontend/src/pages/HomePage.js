import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import ProductCard from '../components/ProductCard';
import StarRating from '../components/StarRating';
import './HomePage.css';

import { API_BASE } from '../config';

const API = API_BASE;

const HERO_SLIDES = [
  {
    title: 'Top Electronics Deals',
    subtitle: 'Up to 40% off on Laptops, Phones & More',
    cta: 'Shop Electronics',
    category: 'Electronics',
    bg: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
    accent: '#e94560',
    emoji: '💻',
  },
  {
    title: 'Fashion Forward',
    subtitle: 'Trending styles for Men & Women',
    cta: 'Explore Fashion',
    category: 'Clothing Women',
    bg: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
    accent: '#fff',
    emoji: '👗',
  },
  {
    title: 'Home & Kitchen Essentials',
    subtitle: 'Make your home more beautiful',
    cta: 'Shop Home',
    category: 'Home & Kitchen',
    bg: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
    accent: '#fff',
    emoji: '🏠',
  },
  {
    title: 'Sports & Fitness',
    subtitle: 'Stay fit and active with the best gear',
    cta: 'Shop Sports',
    category: 'Sports & Fitness',
    bg: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
    accent: '#1a1a2e',
    emoji: '🏋️',
  },
];

const CATEGORIES = [
  { name: 'Electronics', icon: '💻', color: '#e8f0fe' },
  { name: 'Laptops', icon: '🖥️', color: '#fce8e6' },
  { name: 'Mobiles', icon: '📱', color: '#e6f4ea' },
  { name: 'Clothing Men', icon: '👔', color: '#fef7e0' },
  { name: 'Clothing Women', icon: '👗', color: '#fce8f3' },
  { name: 'Beauty', icon: '💄', color: '#fde8e8' },
  { name: 'Toys & Games', icon: '🧸', color: '#e8f5e9' },
  { name: 'Sports & Fitness', icon: '🏋️', color: '#fff3e0' },
  { name: 'Automotive', icon: '🚗', color: '#e8eaf6' },
  { name: 'Pet Supplies', icon: '🐾', color: '#f3e5f5' },
  { name: 'Home & Kitchen', icon: '🏠', color: '#e0f7fa' },
  { name: 'Health', icon: '💊', color: '#e8f5e9' },
  { name: 'Books', icon: '📚', color: '#fff8e1' },
];

export default function HomePage() {
  const navigate = useNavigate();
  const [featured, setFeatured] = useState([]);
  const [trending, setTrending] = useState([]);
  const [deals, setDeals] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeSlide, setActiveSlide] = useState(0);
  const [activeSection, setActiveSection] = useState('electronics');
  const [sectionProducts, setSectionProducts] = useState({});
  useEffect(() => {
    fetchData();
  }, []);

  // Auto-advance hero slider
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide(s => (s + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [featuredRes, trendingRes, dealsRes, newRes, statsRes] = await Promise.all([
        axios.get(`${API}/api/featured`, { params: { limit: 12 } }),
        axios.get(`${API}/api/trending`, { params: { limit: 10 } }),
        axios.get(`${API}/api/deals`, { params: { limit: 12 } }),
        axios.get(`${API}/api/new-arrivals`, { params: { limit: 10 } }),
        axios.get(`${API}/api/stats`),
      ]);
      setFeatured(featuredRes.data);
      setTrending(trendingRes.data);
      setDeals(dealsRes.data);
      setNewArrivals(newRes.data);
      setStats(statsRes.data);
    } catch (err) {
      console.error('Failed to load homepage data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch products by category section
  const fetchSectionProducts = async (cat) => {
    if (sectionProducts[cat]) return;
    try {
      const { data } = await axios.get(`${API}/api/products`, {
        params: { category: cat, per_page: 5, sort_by: 'rating' },
      });
      setSectionProducts(prev => ({ ...prev, [cat]: data.products }));
    } catch {}
  };

  const SECTION_CATEGORIES = ['Electronics', 'Mobiles', 'Clothing Women', 'Beauty', 'Books'];
  useEffect(() => {
    SECTION_CATEGORIES.forEach(cat => fetchSectionProducts(cat));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const slide = HERO_SLIDES[activeSlide];

  return (
    <div className="home-page">
      {/* Hero Slider */}
      <section className="hero-section" style={{ background: slide.bg }}>
        <div className="hero-content">
          <div className="hero-text">
            <span className="hero-badge" style={{ background: slide.accent, color: slide.bg.includes('1a1a2e') ? '#1a1a2e' : '#fff' }}>
              🔥 Limited Time Offer
            </span>
            <h1 className="hero-title">{slide.title}</h1>
            <p className="hero-subtitle">{slide.subtitle}</p>
            <div className="hero-actions">
              <button
                className="btn btn-lg hero-cta"
                style={{ background: slide.accent, color: slide.accent === '#fff' ? '#1a1a2e' : '#fff' }}
                onClick={() => navigate(`/category/${encodeURIComponent(slide.category)}`)}
              >
                {slide.cta} →
              </button>
              <button
                className="btn btn-lg btn-outline-white"
                onClick={() => navigate('/products')}
              >
                View All
              </button>
            </div>
          </div>
          <div className="hero-visual">
            <div className="hero-emoji">{slide.emoji}</div>
          </div>
        </div>

        {/* Slide indicators */}
        <div className="hero-dots">
          {HERO_SLIDES.map((_, i) => (
            <button
              key={i}
              className={`hero-dot${i === activeSlide ? ' active' : ''}`}
              onClick={() => setActiveSlide(i)}
            />
          ))}
        </div>

        {/* Nav arrows */}
        <button className="hero-nav hero-prev" onClick={() => setActiveSlide(s => (s - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}>‹</button>
        <button className="hero-nav hero-next" onClick={() => setActiveSlide(s => (s + 1) % HERO_SLIDES.length)}>›</button>
      </section>

      {/* Stats bar */}
      {stats && (
        <section className="stats-bar">
          <div className="container stats-inner">
            <div className="stat-item">
              <span className="stat-number">{stats.total_products?.toLocaleString('en-IN')}+</span>
              <span className="stat-label">Products</span>
            </div>
            <div className="stat-divider" />
            <div className="stat-item">
              <span className="stat-number">{stats.total_categories}</span>
              <span className="stat-label">Categories</span>
            </div>
            <div className="stat-divider" />
            <div className="stat-item">
              <span className="stat-number">₹{stats.avg_price?.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
              <span className="stat-label">Avg Price</span>
            </div>
            <div className="stat-divider" />
            <div className="stat-item">
              <span className="stat-number">⭐ {stats.avg_rating?.toFixed(1)}</span>
              <span className="stat-label">Avg Rating</span>
            </div>
            <div className="stat-divider" />
            <div className="stat-item">
              <span className="stat-number">{stats.total_reviews?.toLocaleString('en-IN')}+</span>
              <span className="stat-label">Reviews</span>
            </div>
          </div>
        </section>
      )}

      {/* Category Grid */}
      <section className="container home-section">
        <div className="section-header">
          <h2 className="section-title">Shop by <span>Category</span></h2>
          <Link to="/products" className="section-see-all">See All Categories →</Link>
        </div>
        <div className="category-grid">
          {CATEGORIES.map(cat => (
            <Link
              key={cat.name}
              to={`/category/${encodeURIComponent(cat.name)}`}
              className="category-card"
              style={{ background: cat.color }}
            >
              <span className="cat-card-icon">{cat.icon}</span>
              <span className="cat-card-name">{cat.name}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      {!loading && featured.length > 0 && (
        <section className="container home-section">
          <div className="section-header">
            <h2 className="section-title">⭐ <span>Top Rated</span> Products</h2>
            <Link to="/products?sort_by=rating" className="section-see-all">See All →</Link>
          </div>
          <div className="products-grid-home">
            {featured.map(p => <ProductCard key={p.asin} product={p} />)}
          </div>
        </section>
      )}

      {/* Category-browseable section */}
      <section className="container home-section">
        <div className="section-header">
          <h2 className="section-title">Browse by <span>Category</span></h2>
        </div>
        <div className="category-tabs">
          {SECTION_CATEGORIES.map(cat => (
            <button
              key={cat}
              className={`category-tab${activeSection === cat.toLowerCase().replace(' ', '-') ? ' active' : ''}`}
              onClick={() => setActiveSection(cat.toLowerCase().replace(' ', '-'))}
            >
              {CATEGORIES.find(c => c.name === cat)?.icon} {cat}
            </button>
          ))}
        </div>
        <div className="products-grid-home">
          {SECTION_CATEGORIES.map(cat => {
            const slug = cat.toLowerCase().replace(' ', '-');
            if (activeSection !== slug) return null;
            const prods = sectionProducts[cat] || [];
            return prods.map(p => <ProductCard key={p.asin} product={p} />);
          })}
        </div>
        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <Link
            to={`/category/${encodeURIComponent(SECTION_CATEGORIES.find(c => c.toLowerCase().replace(' ', '-') === activeSection) || '')}`}
            className="btn btn-outline"
          >
            See all products in this category
          </Link>
        </div>
      </section>

      {/* Trending + Deals side by side */}
      <section className="container home-section deals-row">
        {/* Trending */}
        {trending.length > 0 && (
          <div className="deals-col card">
            <div className="deals-col-header" style={{ background: 'linear-gradient(90deg, #fe6b8b, #ff8e53)' }}>
              <h3>🔥 Trending Now</h3>
              <Link to="/products?sort_by=reviews">See all</Link>
            </div>
            <div className="deals-list">
              {trending.slice(0, 6).map((p, i) => (
                <Link key={p.asin} to={`/products/${p.asin}`} className="deal-row">
                  <span className="deal-rank">#{i + 1}</span>
                  <div className="deal-img-wrap">
                    {p.image_url ? (
                      <img src={p.image_url} alt={p.title} className="deal-img" onError={e => e.target.style.display='none'} />
                    ) : <span style={{fontSize:20}}>🛍️</span>}
                  </div>
                  <div className="deal-info">
                    <span className="deal-title">{p.title.slice(0, 50)}{p.title.length > 50 ? '...' : ''}</span>
                    <div className="deal-meta">
                      <StarRating rating={p.rating} size="sm" />
                      <span className="deal-price">₹{p.price_inr?.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Best Deals */}
        {deals.length > 0 && (
          <div className="deals-col card">
            <div className="deals-col-header" style={{ background: 'linear-gradient(90deg, #43e97b, #38f9d7)' }}>
              <h3 style={{ color: '#1a1a2e' }}>🏷️ Best Deals</h3>
              <Link to="/products" style={{ color: '#1a1a2e' }}>See all</Link>
            </div>
            <div className="deals-list">
              {deals.slice(0, 6).map((p, i) => (
                <Link key={p.asin} to={`/products/${p.asin}`} className="deal-row">
                  <span className="deal-rank deal-discount">-{p.discount_pct}%</span>
                  <div className="deal-img-wrap">
                    {p.image_url ? (
                      <img src={p.image_url} alt={p.title} className="deal-img" onError={e => e.target.style.display='none'} />
                    ) : <span style={{fontSize:20}}>🛍️</span>}
                  </div>
                  <div className="deal-info">
                    <span className="deal-title">{p.title.slice(0, 50)}{p.title.length > 50 ? '...' : ''}</span>
                    <div className="deal-meta">
                      <span className="deal-price">₹{p.price_inr?.toLocaleString('en-IN')}</span>
                      <span className="deal-original">₹{p.original_price?.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* New Arrivals */}
      {newArrivals.length > 0 && (
        <section className="container home-section">
          <div className="section-header">
            <h2 className="section-title">✨ <span>New Arrivals</span></h2>
            <Link to="/products" className="section-see-all">See All →</Link>
          </div>
          <div className="products-scroll-row">
            {newArrivals.map(p => (
              <div key={p.asin} className="scroll-card-wrap">
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Why Shop With Us */}
      <section className="why-shop-section">
        <div className="container">
          <h2 className="section-title" style={{ textAlign: 'center', marginBottom: 32 }}>
            Why <span>SmartCart AI</span>?
          </h2>
          <div className="why-grid">
            {[
              { icon: '🔒', title: 'Secure Shopping', desc: '256-bit SSL encryption keeps your data safe. 100% secure payments.' },
              { icon: '🚚', title: 'Fast Delivery', desc: 'Get your orders delivered in 2–5 business days anywhere in India.' },
              { icon: '🔄', title: 'Easy Returns', desc: 'Not satisfied? Return within 30 days, no questions asked.' },
              { icon: '💯', title: 'Genuine Products', desc: 'All products are sourced directly from authorized sellers & brands.' },
              { icon: '💬', title: '24/7 Support', desc: 'Our customer support team is available round the clock to help you.' },
              { icon: '💳', title: 'Multiple Payments', desc: 'UPI, credit/debit cards, net banking, EMI and more payment options.' },
            ].map(item => (
              <div key={item.title} className="why-card card">
                <span className="why-icon">{item.icon}</span>
                <h4 className="why-title">{item.title}</h4>
                <p className="why-desc">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Newsletter */}
      <section className="newsletter-section">
        <div className="container newsletter-inner">
          <div className="newsletter-text">
            <h3>📧 Stay Updated!</h3>
            <p>Subscribe to get the best deals, new launches and exclusive offers delivered to your inbox.</p>
          </div>
          <form className="newsletter-form" onSubmit={e => { e.preventDefault(); alert('Thanks for subscribing! 🎉'); }}>
            <input type="email" placeholder="Enter your email address" required />
            <button type="submit" className="btn btn-orange">Subscribe</button>
          </form>
        </div>
      </section>

      {/* Loading skeleton */}
      {loading && (
        <div className="container home-section">
          <div className="products-grid-home">
            {[...Array(8)].map((_, i) => (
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
        </div>
      )}
    </div>
  );
}
