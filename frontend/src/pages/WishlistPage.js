import React from 'react';
import { Link } from 'react-router-dom';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import StarRating from '../components/StarRating';
import './WishlistPage.css';

const formatPrice = (p) => `₹${Number(p).toLocaleString('en-IN')}`;

export default function WishlistPage() {
  const { wishlist, removeFromWishlist, clearWishlist } = useWishlist();
  const { addToCart, isInCart } = useCart();
  const { showToast } = useToast();

  const handleMoveToCart = (product) => {
    addToCart(product);
    removeFromWishlist(product.asin);
    showToast(`${product.title.substring(0, 40)}... moved to cart!`, 'success');
  };

  const handleMoveAll = () => {
    wishlist.forEach((p) => addToCart(p));
    clearWishlist();
    showToast(`${wishlist.length} items moved to cart!`, 'success');
  };

  const handleRemove = (product) => {
    removeFromWishlist(product.asin);
    showToast('Removed from wishlist', 'info');
  };

  if (wishlist.length === 0) {
    return (
      <div className="container">
        <div className="wishlist-empty card">
          <div className="empty-state-icon">💝</div>
          <h2>Your wishlist is empty</h2>
          <p>Save items you love to your wishlist and revisit them anytime.</p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 16 }}>
            <Link to="/products" className="btn btn-primary">Browse Products</Link>
            <Link to="/" className="btn btn-outline">Go to Home</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="wishlist-page">
      <div className="container">
        {/* Page header */}
        <div className="wishlist-header">
          <div>
            <h1 className="wishlist-title">
              My Wishlist <span className="wishlist-count">({wishlist.length} items)</span>
            </h1>
          </div>
          <div className="wishlist-header-actions">
            <button className="btn btn-primary" onClick={handleMoveAll}>
              Move All to Cart
            </button>
            <button
              className="btn btn-outline"
              style={{ color: 'var(--red)', borderColor: 'var(--red)' }}
              onClick={() => { clearWishlist(); showToast('Wishlist cleared', 'info'); }}
            >
              Clear All
            </button>
          </div>
        </div>

        {/* Grid */}
        <div className="wishlist-grid">
          {wishlist.map((product) => (
            <WishlistItem
              key={product.asin}
              product={product}
              inCart={isInCart(product.asin)}
              onMoveToCart={handleMoveToCart}
              onRemove={handleRemove}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function WishlistItem({ product, inCart, onMoveToCart, onRemove }) {
  const discountPct = product.discount_pct || 0;
  const originalPrice = product.original_price || product.price_inr;

  return (
    <div className="wishlist-item card">
      <button
        className="wishlist-remove-btn"
        onClick={() => onRemove(product)}
        title="Remove from wishlist"
      >✕</button>

      <Link to={`/products/${product.asin}`} className="wishlist-item-img-wrap">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.title}
            className="wishlist-item-img"
            onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
          />
        ) : null}
        <div className="wishlist-item-img-ph" style={{ display: product.image_url ? 'none' : 'flex' }}>🛍️</div>
        {discountPct > 0 && (
          <span className="badge badge-danger wishlist-badge">{discountPct}% OFF</span>
        )}
      </Link>

      <div className="wishlist-item-body">
        <span className="wishlist-item-cat">{product.category}</span>
        <Link to={`/products/${product.asin}`} className="wishlist-item-title">
          {product.title}
        </Link>

        {product.rating && (
          <div className="wishlist-item-rating">
            <StarRating rating={parseFloat(product.rating)} showCount count={product.review_count} size="sm" />
          </div>
        )}

        <div className="wishlist-item-price">
          <span className="price-current">{formatPrice(product.price_inr)}</span>
          {discountPct > 0 && (
            <>
              <span className="price-original">{formatPrice(originalPrice)}</span>
              <span className="badge badge-success" style={{ fontSize: 11 }}>{discountPct}% off</span>
            </>
          )}
        </div>

        {product.delivery_info && (
          <p className="wishlist-delivery">{product.delivery_info}</p>
        )}

        <div className="wishlist-item-actions">
          {inCart ? (
            <Link to="/cart" className="btn btn-outline" style={{ flex: 1, textAlign: 'center' }}>
              View in Cart
            </Link>
          ) : (
            <button
              className="btn btn-primary"
              style={{ flex: 1 }}
              onClick={() => onMoveToCart(product)}
            >
              Move to Cart
            </button>
          )}
          <Link
            to={`/products/${product.asin}`}
            className="btn btn-outline"
            style={{ flex: 1, textAlign: 'center' }}
          >
            View Details
          </Link>
        </div>
      </div>
    </div>
  );
}
