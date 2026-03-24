import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useToast } from '../context/ToastContext';
import StarRating from '../components/StarRating';
import './CartPage.css';

export default function CartPage() {
  const { cart, removeFromCart, updateQuantity, totalItems, totalPrice, clearCart } = useCart();
  const { addToWishlist } = useWishlist();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const items = cart.items;
  const deliveryCharge = totalPrice >= 499 ? 0 : 49;
  const tax = Math.round(totalPrice * 0.05);
  const grandTotal = totalPrice + deliveryCharge + tax;
  const savings = items.reduce((sum, i) => sum + (i.original_price - i.price_inr) * i.quantity, 0);

  const handleRemove = (item) => {
    removeFromCart(item.asin);
    showToast('Item removed from cart', 'info');
  };

  const handleMoveToWishlist = (item) => {
    removeFromCart(item.asin);
    addToWishlist(item);
    showToast('Moved to wishlist ❤️', 'wishlist');
  };

  if (items.length === 0) {
    return (
      <div className="container cart-page">
        <div className="cart-empty card">
          <div className="empty-state-icon">🛒</div>
          <h2>Your cart is empty</h2>
          <p>Looks like you haven't added anything to your cart yet.</p>
          <Link to="/products" className="btn btn-primary btn-lg">Start Shopping</Link>
          <div className="cart-empty-links">
            <Link to="/wishlist">View your Wishlist</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container cart-page">
      <h1 className="cart-page-title">
        🛒 Shopping Cart <span className="cart-count">({totalItems} item{totalItems !== 1 ? 's' : ''})</span>
      </h1>

      <div className="cart-layout">
        {/* Cart items */}
        <div className="cart-items-col">
          {/* Free delivery banner */}
          {totalPrice < 499 ? (
            <div className="cart-delivery-banner">
              🚚 Add ₹{(499 - totalPrice).toFixed(0)} more for <strong>FREE delivery</strong>
              <div className="delivery-progress">
                <div className="delivery-progress-fill" style={{ width: `${(totalPrice / 499) * 100}%` }} />
              </div>
            </div>
          ) : (
            <div className="cart-delivery-banner green">
              ✅ Yay! Your order is eligible for <strong>FREE delivery</strong>
            </div>
          )}

          {items.map(item => (
            <div key={item.asin} className="cart-item card">
              <Link to={`/products/${item.asin}`} className="cart-item-img-wrap">
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="cart-item-img"
                    onError={e => e.target.style.display='none'}
                  />
                ) : (
                  <div className="cart-item-img-ph">🛍️</div>
                )}
              </Link>

              <div className="cart-item-info">
                <span className="cart-item-cat">{item.category}</span>
                <Link to={`/products/${item.asin}`} className="cart-item-title">
                  {item.title}
                </Link>
                <StarRating rating={item.rating} showCount count={item.review_count} size="sm" />
                <div className="cart-item-badges">
                  <span className="badge badge-green">✅ In Stock</span>
                  {item.delivery_info && (
                    <span className="cart-delivery-info">🚚 By {item.delivery_info}</span>
                  )}
                </div>
                <div className="cart-item-actions">
                  <div className="qty-control">
                    <button className="qty-btn" onClick={() => updateQuantity(item.asin, item.quantity - 1)}>−</button>
                    <span className="qty-val">{item.quantity}</span>
                    <button className="qty-btn" onClick={() => updateQuantity(item.asin, item.quantity + 1)}>+</button>
                  </div>
                  <button className="cart-link-btn" onClick={() => handleRemove(item)}>Delete</button>
                  <span className="cart-divider">|</span>
                  <button className="cart-link-btn" onClick={() => handleMoveToWishlist(item)}>Save for later</button>
                  <span className="cart-divider">|</span>
                  <Link to={`/products/${item.asin}`} className="cart-link-btn">See details</Link>
                </div>
              </div>

              <div className="cart-item-price">
                <div className="price-block">
                  <span className="price-current">₹{(item.price_inr * item.quantity).toLocaleString('en-IN')}</span>
                </div>
                <div className="cart-unit-price">₹{item.price_inr?.toLocaleString('en-IN')} × {item.quantity}</div>
                <div className="cart-item-saving">
                  Save ₹{Math.round((item.original_price - item.price_inr) * item.quantity).toLocaleString('en-IN')} ({item.discount_pct}% off)
                </div>
              </div>
            </div>
          ))}

          <div className="cart-bottom-row">
            <span className="cart-total-text">
              Subtotal ({totalItems} items): <strong>₹{totalPrice.toLocaleString('en-IN')}</strong>
            </span>
            <button
              className="btn btn-outline"
              onClick={() => { clearCart(); showToast('Cart cleared', 'info'); }}
            >
              Clear Cart
            </button>
          </div>
        </div>

        {/* Order summary */}
        <div className="cart-summary card">
          <h3 className="summary-title">Order Summary</h3>

          <div className="summary-row">
            <span>Subtotal ({totalItems} items)</span>
            <span>₹{totalPrice.toLocaleString('en-IN')}</span>
          </div>
          <div className="summary-row saving">
            <span>Discount</span>
            <span>− ₹{Math.round(savings).toLocaleString('en-IN')}</span>
          </div>
          <div className="summary-row">
            <span>Delivery charges</span>
            <span className={deliveryCharge === 0 ? 'free-text' : ''}>
              {deliveryCharge === 0 ? 'FREE' : `₹${deliveryCharge}`}
            </span>
          </div>
          <div className="summary-row">
            <span>Estimated Tax (5%)</span>
            <span>₹{tax.toLocaleString('en-IN')}</span>
          </div>
          <hr className="summary-divider" />
          <div className="summary-row total">
            <span>Order Total</span>
            <strong>₹{grandTotal.toLocaleString('en-IN')}</strong>
          </div>
          {savings > 0 && (
            <div className="summary-saving-badge">
              🎉 You will save ₹{Math.round(savings).toLocaleString('en-IN')} on this order!
            </div>
          )}

          <button className="btn btn-primary btn-lg btn-block" onClick={() => navigate('/checkout')}>
            Proceed to Checkout →
          </button>
          <Link to="/products" className="btn btn-outline btn-block" style={{ marginTop: 10, textAlign: 'center' }}>
            Continue Shopping
          </Link>

          {/* Security info */}
          <div className="cart-secure-info">
            <span>🔒 Safe and Secure Payments. Easy returns. 100% Authentic products.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
