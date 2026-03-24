import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useToast } from '../context/ToastContext';
import ProductCard from '../components/ProductCard';
import StarRating from '../components/StarRating';
import './ProductDetailPage.css';

import { API_BASE } from '../config';

const API = API_BASE;

export default function ProductDetailPage() {
  const { asin } = useParams();
  const navigate = useNavigate();
  const { addToCart, isInCart } = useCart();
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();
  const { showToast } = useToast();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [imgError, setImgError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [pincode, setPincode] = useState('');
  const [deliveryMsg, setDeliveryMsg] = useState('');
  const [activeTab, setActiveTab] = useState('overview');

  const inCart = product && isInCart(product.asin);
  const inWishlist = product && isInWishlist(product.asin);

  useEffect(() => {
    fetchProduct();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [asin]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchProduct = async () => {
    setLoading(true);
    setImgError(false);
    try {
      const { data } = await axios.get(`${API}/api/products/${asin}`);
      setProduct(data);
      setRelated(data.related_products || []);
    } catch (err) {
      console.error('Failed to fetch product:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = () => {
    if (!product) return;
    if (inCart) { navigate('/cart'); return; }
    for (let i = 0; i < quantity; i++) addToCart(product);
    showToast('Added to cart! 🛒', 'success');
  };

  const handleBuyNow = () => {
    if (!product) return;
    if (!inCart) for (let i = 0; i < quantity; i++) addToCart(product);
    navigate('/checkout');
  };

  const handleWishlist = () => {
    if (!product) return;
    if (inWishlist) {
      removeFromWishlist(product.asin);
      showToast('Removed from wishlist', 'info');
    } else {
      addToWishlist(product);
      showToast('Added to wishlist ❤️', 'wishlist');
    }
  };

  const handlePincodeCheck = () => {
    if (pincode.length !== 6) { setDeliveryMsg('Please enter a valid 6-digit pincode.'); return; }
    const days = Math.floor(Math.random() * 4) + 2;
    setDeliveryMsg(`✅ Delivery available! Estimated delivery in ${days} business days.`);
  };

  if (loading) {
    return (
      <div className="container product-detail-page">
        <div className="pd-skeleton">
          <div className="skeleton" style={{ width: '100%', height: 400, borderRadius: 8 }} />
          <div className="pd-skeleton-info">
            <div className="skeleton" style={{ height: 24, marginBottom: 12 }} />
            <div className="skeleton" style={{ height: 16, width: '60%', marginBottom: 8 }} />
            <div className="skeleton" style={{ height: 32, width: '40%', marginBottom: 16 }} />
            <div className="skeleton" style={{ height: 16, marginBottom: 8 }} />
            <div className="skeleton" style={{ height: 16, width: '80%', marginBottom: 8 }} />
            <div className="skeleton" style={{ height: 48 }} />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container">
        <div className="empty-state">
          <span className="empty-state-icon">😔</span>
          <h3>Product not found</h3>
          <p>The product you're looking for doesn't exist or has been removed.</p>
          <Link to="/products" className="btn btn-primary">Browse Products</Link>
        </div>
      </div>
    );
  }

  const savings = product.original_price - product.price_inr;

  return (
    <div className="product-detail-page">
      <div className="container">
        {/* Breadcrumb */}
        <nav className="breadcrumb">
          <Link to="/">Home</Link>
          <span className="breadcrumb-sep">›</span>
          <Link to={`/category/${encodeURIComponent(product.category)}`}>{product.category}</Link>
          <span className="breadcrumb-sep">›</span>
          <span>{product.title.slice(0, 50)}{product.title.length > 50 ? '...' : ''}</span>
        </nav>

        {/* Main product layout */}
        <div className="pd-main">
          {/* Image section */}
          <div className="pd-images card">
            <div className="pd-img-main">
              {!imgError && product.image_url ? (
                <img
                  src={product.image_url}
                  alt={product.title}
                  className="pd-main-img"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="pd-img-placeholder">🛍️</div>
              )}
              {product.discount_pct >= 10 && (
                <div className="pd-discount-badge">{product.discount_pct}% OFF</div>
              )}
            </div>
            {/* Thumbnail strip (simulate with same image for demo) */}
            <div className="pd-thumbnails">
              {[product.image_url].filter(Boolean).map((url, i) => (
                <div key={i} className={`pd-thumb active`}>
                  <img src={url} alt="" onError={e => e.target.style.display='none'} />
                </div>
              ))}
            </div>

            {/* Action buttons on image */}
            <div className="pd-img-actions">
              <button className="pd-action-btn" onClick={handleWishlist} title={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}>
                <span style={{ fontSize: 18 }}>{inWishlist ? '❤️' : '🤍'}</span>
                <span>{inWishlist ? 'Wishlisted' : 'Wishlist'}</span>
              </button>
              {product.product_url && (
                <a href={product.product_url} target="_blank" rel="noreferrer" className="pd-action-btn">
                  <span style={{ fontSize: 18 }}>🔗</span>
                  <span>View on Amazon</span>
                </a>
              )}
            </div>
          </div>

          {/* Product info */}
          <div className="pd-info">
            {product.sponsored && (
              <span className="badge badge-primary" style={{ marginBottom: 8, display: 'inline-block' }}>Sponsored</span>
            )}
            <span className="pd-category">{product.category}</span>
            <h1 className="pd-title">{product.title}</h1>

            {/* Rating */}
            <div className="pd-rating-row">
              <StarRating rating={product.rating} showCount count={product.review_count} size="lg" />
              {product.review_count > 0 && (
                <span className="pd-review-link">{product.review_count_raw} ratings</span>
              )}
            </div>

            <hr className="pd-divider" />

            {/* Price */}
            <div className="pd-price-block">
              <div className="pd-price-current">
                <span className="pd-price-label">Price: </span>
                <span className="pd-price-value">₹{product.price_inr?.toLocaleString('en-IN')}</span>
              </div>
              <div className="pd-price-meta">
                <span className="pd-mrp">M.R.P.: <del>₹{product.original_price?.toLocaleString('en-IN')}</del></span>
                <span className="pd-saving-badge">Save ₹{Math.round(savings).toLocaleString('en-IN')} ({product.discount_pct}%)</span>
              </div>
              <p className="pd-tax-note">Inclusive of all taxes</p>
            </div>

            <hr className="pd-divider" />

            {/* Offers */}
            <div className="pd-offers">
              <h4 className="pd-offers-title">Available Offers</h4>
              <ul className="pd-offers-list">
                <li><span className="offer-tag">Bank Offer</span> 10% off on SBI Credit Cards, up to ₹1,000 discount</li>
                <li><span className="offer-tag">Special Price</span> Get extra ₹200 off (price inclusive of cashback/coupon)</li>
                <li><span className="offer-tag">EMI</span> Starting from ₹{Math.round(product.price_inr / 12)}/month at 0% interest</li>
              </ul>
            </div>

            <hr className="pd-divider" />

            {/* Delivery info */}
            <div className="pd-delivery-info">
              {product.delivery_info && (
                <div className="pd-delivery-row">
                  <span className="pd-detail-label">🚚 Delivery</span>
                  <span className="pd-detail-value pd-delivery-date">
                    {product.delivery_info}
                    <span className="delivery-free">Free Delivery</span>
                  </span>
                </div>
              )}
              {/* Pincode checker */}
              <div className="pd-pincode-check">
                <span className="pd-detail-label">📍 Delivery to</span>
                <div className="pincode-form">
                  <input
                    type="text"
                    maxLength={6}
                    placeholder="Enter pincode"
                    value={pincode}
                    onChange={e => { setPincode(e.target.value.replace(/\D/g, '')); setDeliveryMsg(''); }}
                  />
                  <button className="btn btn-sm btn-primary" onClick={handlePincodeCheck}>Check</button>
                </div>
                {deliveryMsg && <p className={`pincode-msg${deliveryMsg.startsWith('✅') ? ' success' : ' error'}`}>{deliveryMsg}</p>}
              </div>
            </div>

            <hr className="pd-divider" />

            {/* Quantity & Add to Cart */}
            <div className="pd-qty-row">
              <span className="pd-detail-label">Quantity:</span>
              <div className="qty-control">
                <button className="qty-btn" onClick={() => setQuantity(q => Math.max(1, q - 1))}>−</button>
                <span className="qty-val">{quantity}</span>
                <button className="qty-btn" onClick={() => setQuantity(q => Math.min(10, q + 1))}>+</button>
              </div>
              <span className="in-stock-badge">✅ In Stock</span>
            </div>

            <div className="pd-cta-row">
              <button
                className={`btn btn-lg ${inCart ? 'btn-outline' : 'btn-orange'}`}
                onClick={handleAddToCart}
              >
                {inCart ? '✓ Go to Cart' : '🛒 Add to Cart'}
              </button>
              <button className="btn btn-lg btn-primary" onClick={handleBuyNow}>
                ⚡ Buy Now
              </button>
            </div>

            {/* Product highlights */}
            <div className="pd-highlights card">
              <h4 className="pd-highlights-title">Product Highlights</h4>
              <ul className="pd-highlights-list">
                <li>✅ {product.category} Category</li>
                <li>✅ Rating: {product.rating} / 5</li>
                <li>✅ {product.review_count_raw} Customer Reviews</li>
                {product.delivery_info && <li>✅ Delivery: {product.delivery_info}</li>}
                <li>✅ 30-Day Easy Returns</li>
                <li>✅ Brand warranty included</li>
              </ul>
            </div>
          </div>

          {/* Right sidebar - order summary */}
          <div className="pd-order-widget card">
            <div className="order-price-block">
              <span className="order-price">₹{product.price_inr?.toLocaleString('en-IN')}</span>
              <span className="order-saving">You save ₹{Math.round(savings).toLocaleString('en-IN')}</span>
            </div>
            <div className="order-details">
              <div className="order-row">
                <span>FREE Delivery</span>
                <span className="order-green">Eligible</span>
              </div>
              {product.delivery_info && (
                <div className="order-row">
                  <span>Arrives by</span>
                  <strong>{product.delivery_info}</strong>
                </div>
              )}
              <div className="order-row">
                <span>Sold by</span>
                <span className="order-seller">SmartCart AI Retail</span>
              </div>
              <div className="order-row">
                <span>In Stock</span>
                <span className="order-green">Yes ✅</span>
              </div>
            </div>
            <button className="btn btn-primary btn-block btn-lg" style={{ marginBottom: 10 }} onClick={handleAddToCart}>
              {inCart ? '✓ Go to Cart' : '🛒 Add to Cart'}
            </button>
            <button className="btn btn-orange btn-block btn-lg" onClick={handleBuyNow}>
              ⚡ Buy Now
            </button>
            <button className="btn btn-block order-wishlist-btn" onClick={handleWishlist} style={{ marginTop: 8 }}>
              {inWishlist ? '❤️ Remove from Wishlist' : '🤍 Add to Wishlist'}
            </button>
            <div className="order-secure">🔒 Secure transaction</div>
          </div>
        </div>

        {/* Tabs section */}
        <div className="pd-tabs card">
          <div className="pd-tabs-header">
            {['overview', 'reviews', 'delivery'].map(tab => (
              <button
                key={tab}
                className={`pd-tab-btn${activeTab === tab ? ' active' : ''}`}
                onClick={() => setActiveTab(tab)}
              >
                {tab === 'overview' ? '📋 Overview' : tab === 'reviews' ? '⭐ Reviews' : '🚚 Delivery'}
              </button>
            ))}
          </div>

          <div className="pd-tab-content">
            {activeTab === 'overview' && (
              <div className="pd-overview">
                <h3>Product Overview</h3>
                <p className="pd-overview-title-full">{product.title}</p>
                {product.ai_review_summary ? (
                  <div className="ai-review-box">
                    <h4>🤖 AI Review Summary</h4>
                    <p>{product.ai_review_summary}</p>
                  </div>
                ) : (
                  <p className="pd-no-desc">Detailed product description will be available shortly. Check the product images for more information.</p>
                )}
                <div className="pd-specs-grid">
                  <div className="spec-row"><strong>ASIN</strong> <span>{product.asin}</span></div>
                  <div className="spec-row"><strong>Category</strong> <span>{product.category}</span></div>
                  <div className="spec-row"><strong>Rating</strong> <span>{product.rating} ⭐</span></div>
                  <div className="spec-row"><strong>Reviews</strong> <span>{product.review_count_raw}</span></div>
                  <div className="spec-row"><strong>Availability</strong> <span>In Stock</span></div>
                  <div className="spec-row"><strong>Returns</strong> <span>30-day return policy</span></div>
                </div>
              </div>
            )}

            {activeTab === 'reviews' && (
              <div className="pd-reviews">
                <div className="reviews-summary">
                  <div className="reviews-score">
                    <span className="big-rating">{product.rating.toFixed(1)}</span>
                    <StarRating rating={product.rating} size="lg" />
                    <span className="total-reviews">{product.review_count_raw} ratings</span>
                  </div>
                  {[5,4,3,2,1].map(star => {
                    const pct = star === 5 ? 62 : star === 4 ? 22 : star === 3 ? 10 : star === 2 ? 4 : 2;
                    return (
                      <div key={star} className="rating-bar-row">
                        <span className="star-label">{star} star</span>
                        <div className="rating-bar"><div className="rating-bar-fill" style={{ width: `${pct}%` }} /></div>
                        <span className="rating-pct">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
                {product.ai_review_summary && (
                  <div className="ai-review-box">
                    <h4>🤖 AI-Generated Review Summary</h4>
                    <p>{product.ai_review_summary}</p>
                  </div>
                )}
                <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 16 }}>
                  Showing aggregated review data. Visit Amazon for individual reviews.
                </p>
              </div>
            )}

            {activeTab === 'delivery' && (
              <div className="pd-delivery-tab">
                <div className="delivery-detail-grid">
                  <div className="delivery-detail-card">
                    <span className="dd-icon">🚚</span>
                    <h4>Standard Delivery</h4>
                    <p>2–5 business days</p>
                    <strong className="dd-free">FREE</strong>
                  </div>
                  <div className="delivery-detail-card">
                    <span className="dd-icon">⚡</span>
                    <h4>Express Delivery</h4>
                    <p>1–2 business days</p>
                    <strong>₹99</strong>
                  </div>
                  <div className="delivery-detail-card">
                    <span className="dd-icon">🔄</span>
                    <h4>Easy Returns</h4>
                    <p>30-day return window</p>
                    <strong className="dd-free">FREE</strong>
                  </div>
                </div>
                {product.delivery_info && (
                  <div className="pd-delivery-note">
                    <strong>Estimated Delivery:</strong> {product.delivery_info}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="pd-related">
            <div className="section-header">
              <h2 className="section-title">Similar <span>Products</span></h2>
              <Link to={`/category/${encodeURIComponent(product.category)}`} className="section-see-all">
                See all in {product.category} →
              </Link>
            </div>
            <div className="related-grid">
              {related.slice(0, 6).map(p => (
                <ProductCard key={p.asin} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
