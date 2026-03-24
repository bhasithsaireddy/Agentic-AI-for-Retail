import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useToast } from '../context/ToastContext';
import StarRating from './StarRating';
import './ProductCard.css';

export default function ProductCard({ product, layout = 'grid' }) {
  const { addToCart, isInCart } = useCart();
  const { addToWishlist, removeFromWishlist, isInWishlist } = useWishlist();
  const { showToast } = useToast();
  const [imgError, setImgError] = useState(false);
  const [adding, setAdding] = useState(false);

  const inCart = isInCart(product.asin);
  const inWishlist = isInWishlist(product.asin);

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (inCart) return;
    setAdding(true);
    addToCart(product);
    showToast(`"${product.title.slice(0, 40)}..." added to cart`, 'success');
    setTimeout(() => setAdding(false), 600);
  };

  const handleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (inWishlist) {
      removeFromWishlist(product.asin);
      showToast('Removed from wishlist', 'info');
    } else {
      addToWishlist(product);
      showToast('Added to wishlist ❤️', 'wishlist');
    }
  };

  const savings = product.original_price - product.price_inr;

  if (layout === 'list') {
    return (
      <Link to={`/products/${product.asin}`} className="product-card-list card">
        <div className="pcl-img-wrap">
          {!imgError && product.image_url ? (
            <img src={product.image_url} alt={product.title} onError={() => setImgError(true)} className="pcl-img" />
          ) : (
            <div className="pcl-img-placeholder">🛍️</div>
          )}
          {product.sponsored && <span className="product-sponsored-badge">Sponsored</span>}
        </div>
        <div className="pcl-info">
          <span className="product-category-tag">{product.category}</span>
          <h3 className="pcl-title">{product.title}</h3>
          <StarRating rating={product.rating} showCount count={product.review_count} />
          {product.ai_review_summary && (
            <p className="pcl-review">{product.ai_review_summary.slice(0, 120)}...</p>
          )}
          <div className="pcl-delivery">
            {product.delivery_info && (
              <span className="delivery-info">🚚 Delivery by {product.delivery_info}</span>
            )}
          </div>
        </div>
        <div className="pcl-right">
          <div className="price-block">
            <span className="price-current">₹{product.price_inr?.toLocaleString('en-IN')}</span>
            <span className="price-original">₹{product.original_price?.toLocaleString('en-IN')}</span>
            <span className="price-discount">{product.discount_pct}% off</span>
          </div>
          {savings > 0 && (
            <div className="savings-tag">Save ₹{Math.round(savings).toLocaleString('en-IN')}</div>
          )}
          <div className="pcl-actions">
            <button
              className={`btn btn-sm ${inCart ? 'btn-outline' : 'btn-primary'}`}
              onClick={handleAddToCart}
            >
              {adding ? '✓ Added' : inCart ? '✓ In Cart' : '🛒 Add to Cart'}
            </button>
            <button
              className={`btn btn-sm ${inWishlist ? 'btn-accent' : 'btn-outline'}`}
              onClick={handleWishlist}
            >
              {inWishlist ? '❤️' : '🤍'}
            </button>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link to={`/products/${product.asin}`} className="product-card card">
      <div className="pc-img-wrap">
        {!imgError && product.image_url ? (
          <img
            src={product.image_url}
            alt={product.title}
            className="pc-img"
            onError={() => setImgError(true)}
            loading="lazy"
          />
        ) : (
          <div className="pc-img-placeholder">🛍️</div>
        )}
        {/* Badges */}
        <div className="pc-badges">
          {product.discount_pct >= 20 && (
            <span className="pc-badge pc-badge-discount">{product.discount_pct}% OFF</span>
          )}
          {product.sponsored && (
            <span className="pc-badge pc-badge-sponsored">Sponsored</span>
          )}
        </div>
        {/* Wishlist button */}
        <button
          className={`pc-wishlist-btn${inWishlist ? ' active' : ''}`}
          onClick={handleWishlist}
          title={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          {inWishlist ? '❤️' : '🤍'}
        </button>
      </div>

      <div className="pc-body">
        <span className="product-category-tag">{product.category}</span>
        <h3 className="pc-title">{product.title}</h3>
        <div className="pc-rating">
          <StarRating rating={product.rating} showCount count={product.review_count} size="sm" />
        </div>
        <div className="price-block pc-price">
          <span className="price-current">₹{product.price_inr?.toLocaleString('en-IN')}</span>
          <span className="price-original">₹{product.original_price?.toLocaleString('en-IN')}</span>
        </div>
        {savings > 0 && (
          <div className="pc-savings">Save ₹{Math.round(savings).toLocaleString('en-IN')}</div>
        )}
        {product.delivery_info && (
          <div className="pc-delivery">🚚 {product.delivery_info}</div>
        )}
        <button
          className={`btn btn-sm btn-block pc-cart-btn ${inCart ? 'btn-outline' : 'btn-primary'} ${adding ? 'adding' : ''}`}
          onClick={handleAddToCart}
        >
          {adding ? '✓ Added!' : inCart ? '✓ In Cart' : '🛒 Add to Cart'}
        </button>
      </div>
    </Link>
  );
}
