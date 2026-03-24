import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import './OrderConfirmationPage.css';

const formatPrice = (p) => `₹${Number(p).toLocaleString('en-IN')}`;

const PAYMENT_LABELS = {
  upi: '📱 UPI',
  card: '💳 Credit/Debit Card',
  netbanking: '🏦 Net Banking',
  emi: '📅 EMI (No Cost)',
  cod: '💵 Cash on Delivery',
};

const STEPS = [
  { icon: '✅', label: 'Order Placed', done: true },
  { icon: '📦', label: 'Processing', done: false },
  { icon: '🚚', label: 'Shipped', done: false },
  { icon: '🏠', label: 'Delivered', done: false },
];

function getDeliveryDate(daysFromNow) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export default function OrderConfirmationPage() {
  const { state } = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setTimeout(() => setVisible(true), 50);
    window.scrollTo({ top: 0 });
  }, []);

  // If navigated directly (no state), show a generic message
  if (!state) {
    return (
      <div className="container">
        <div className="order-not-found card">
          <div style={{ fontSize: 64 }}>🔍</div>
          <h2>No order found</h2>
          <p>It looks like you navigated here directly. Place an order to see your confirmation.</p>
          <Link to="/" className="btn btn-primary" style={{ marginTop: 16 }}>Go to Home</Link>
        </div>
      </div>
    );
  }

  const { orderId, address, paymentMethod, items = [], grand } = state;
  const estimatedDelivery = getDeliveryDate(paymentMethod === 'cod' ? 5 : 3);

  return (
    <div className="order-confirm-page">
      <div className="container">

        {/* Hero success card */}
        <div className={`order-success-card card ${visible ? 'visible' : ''}`}>
          <div className="confetti-row">
            {['🎉', '🎊', '🥳', '✨', '🎁'].map((e, i) => (
              <span key={i} className="confetti-emoji" style={{ animationDelay: `${i * 0.1}s` }}>{e}</span>
            ))}
          </div>
          <div className="success-icon">✅</div>
          <h1 className="success-title">Order Placed Successfully!</h1>
          <p className="success-subtitle">
            Thank you for shopping with <strong>SmartCart AI</strong>!
            Your order is confirmed and will be processed shortly.
          </p>

          <div className="order-id-badge">
            Order ID: <strong>{orderId}</strong>
          </div>

          {address?.email && (
            <p className="order-email-note">
              📧 Confirmation sent to <strong>{address.email}</strong>
            </p>
          )}
        </div>

        <div className="order-confirm-layout">
          {/* Left col */}
          <div className="order-confirm-main">

            {/* Order tracking steps */}
            <div className="card order-tracking">
              <h2 className="section-title">📦 Order Status</h2>
              <div className="tracking-steps">
                {STEPS.map((s, i) => (
                  <React.Fragment key={s.label}>
                    <div className={`tracking-step ${i === 0 ? 'active' : ''}`}>
                      <div className="tracking-icon">{s.icon}</div>
                      <span className="tracking-label">{s.label}</span>
                      {i === 0 && <span className="tracking-now">Now</span>}
                    </div>
                    {i < STEPS.length - 1 && <div className="tracking-line" />}
                  </React.Fragment>
                ))}
              </div>
              <div className="estimated-delivery">
                🚚 Estimated delivery: <strong>{estimatedDelivery}</strong>
              </div>
            </div>

            {/* Delivery address */}
            <div className="card order-detail-card">
              <h2 className="section-title">📍 Delivery Address</h2>
              {address ? (
                <div className="order-address">
                  <p><strong>{address.fullName}</strong></p>
                  <p>{address.addressLine1}{address.addressLine2 ? `, ${address.addressLine2}` : ''}</p>
                  <p>{address.city}, {address.state} – {address.pincode}</p>
                  <p>📞 {address.phone}</p>
                </div>
              ) : (
                <p className="no-info">Address information not available</p>
              )}
            </div>

            {/* Payment */}
            <div className="card order-detail-card">
              <h2 className="section-title">💳 Payment Method</h2>
              <p className="payment-method-label">{PAYMENT_LABELS[paymentMethod] || paymentMethod}</p>
              {paymentMethod !== 'cod' && (
                <p className="payment-note">Payment will be processed securely.</p>
              )}
            </div>

            {/* Items ordered */}
            <div className="card order-detail-card">
              <h2 className="section-title">🛍️ Items Ordered ({items.length})</h2>
              <div className="order-items-list">
                {items.map((item) => (
                  <div key={item.asin} className="order-item">
                    <div className="order-item-img">
                      {item.image_url
                        ? <img src={item.image_url} alt={item.title}
                            onError={(e) => { e.target.style.display = 'none'; }}
                          />
                        : <span>🛍️</span>}
                    </div>
                    <div className="order-item-info">
                      <Link to={`/products/${item.asin}`} className="order-item-title">
                        {item.title}
                      </Link>
                      <span className="order-item-cat">{item.category}</span>
                      <div className="order-item-qty-price">
                        <span>Qty: {item.quantity}</span>
                        <strong>{formatPrice(item.price_inr * item.quantity)}</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Order summary */}
          <div className="card order-summary-aside">
            <h3 className="section-title">🧾 Order Summary</h3>
            {grand && (
              <div className="order-total-display">
                <span>Total Paid</span>
                <strong className="order-grand">{formatPrice(grand)}</strong>
              </div>
            )}

            <div className="order-confirm-actions">
              <Link to="/products" className="btn btn-primary" style={{ width: '100%', textAlign: 'center' }}>
                Continue Shopping
              </Link>
              <Link to="/wishlist" className="btn btn-outline" style={{ width: '100%', textAlign: 'center' }}>
                View Wishlist
              </Link>
            </div>

            <div className="promise-cards">
              {[
                { icon: '🔁', text: 'Easy 30-day returns' },
                { icon: '🔒', text: 'Secure payment' },
                { icon: '✅', text: '100% authentic products' },
                { icon: '🎧', text: '24/7 customer support' },
              ].map(({ icon, text }) => (
                <div key={text} className="promise-card">
                  <span>{icon}</span><span>{text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
