import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { API_BASE } from '../config';
import './CheckoutPage.css';

const formatPrice = (p) => `₹${Number(p).toLocaleString('en-IN')}`;

const STEPS = ['Delivery Address', 'Review & Place Order'];

const SAVED_ADDRESS_KEY = 'smartcart_saved_address';

const INITIAL_ADDRESS = {
  fullName: '', phone: '', email: '',
  addressLine1: '', addressLine2: '',
  city: '', state: '', pincode: ''
};

const STATES = [
  'Andhra Pradesh','Assam','Bihar','Chandigarh','Chhattisgarh','Delhi',
  'Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka',
  'Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram',
  'Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana',
  'Tripura','Uttar Pradesh','Uttarakhand','West Bengal'
];

export default function CheckoutPage() {
  const { cart, totalPrice, clearCart } = useCart();
  useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [address, setAddress] = useState(INITIAL_ADDRESS);
  const [errors, setErrors] = useState({});
  const [paymentMethod] = useState('cod');
  const [placing, setPlacing] = useState(false);
  const [hasSavedAddress, setHasSavedAddress] = useState(false);

  // Load saved address from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SAVED_ADDRESS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.fullName && parsed.phone && parsed.addressLine1) {
          setAddress(parsed);
          setHasSavedAddress(true);
        }
      }
    } catch (_) { /* ignore corrupt data */ }
  }, []);

  const subtotal = totalPrice;
  const discount = Math.round(subtotal * 0.05);
  const delivery = subtotal >= 499 ? 0 : 49;
  const tax = Math.round((subtotal - discount) * 0.05);
  const grand = subtotal - discount + delivery + tax;

  // Empty cart guard
  if (cart.items.length === 0 && step < 1) {
    return (
      <div className="container">
        <div className="checkout-empty card">
          <div style={{ fontSize: 64 }}>🛒</div>
          <h2>Your cart is empty</h2>
          <p>Add some items to your cart before checking out.</p>
          <Link to="/products" className="btn btn-primary" style={{ marginTop: 12 }}>Shop Now</Link>
        </div>
      </div>
    );
  }

  const validateAddress = () => {
    const e = {};
    if (!address.fullName.trim()) e.fullName = 'Full name is required';
    if (!/^\d{10}$/.test(address.phone)) e.phone = 'Enter valid 10-digit phone number';
    if (address.email && !/\S+@\S+\.\S+/.test(address.email)) e.email = 'Enter valid email';
    if (!address.addressLine1.trim()) e.addressLine1 = 'Address is required';
    if (!address.city.trim()) e.city = 'City is required';
    if (!address.state) e.state = 'Please select a state';
    if (!/^\d{6}$/.test(address.pincode)) e.pincode = 'Enter valid 6-digit pincode';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleAddressNext = () => {
    if (validateAddress()) {
      // Save address to localStorage for future orders
      localStorage.setItem(SAVED_ADDRESS_KEY, JSON.stringify(address));
      setHasSavedAddress(true);
      setStep(1); // Go directly to Review step
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePlaceOrder = async () => {
    setPlacing(true);
    const orderId = 'BX' + Date.now().toString().slice(-8).toUpperCase();
    try {
      await axios.post(`${API_BASE}/api/orders`, {
        items: cart.items,
        address,
        payment_method: paymentMethod,
        subtotal,
        discount,
        delivery_charge: delivery,
        tax,
        grand_total: grand,
      });
    } catch (_) {
      // Order save failed silently — still proceed to confirmation
    }
    clearCart();
    navigate('/order-confirmed', { state: { orderId, address, paymentMethod, items: cart.items, grand } });
    setPlacing(false);
  };

  return (
    <div className="checkout-page">
      <div className="container">
        {/* Breadcrumb */}
        <nav className="breadcrumb" style={{ marginBottom: 20 }}>
          <Link to="/cart">Cart</Link>
          <span>›</span>
          <span>Checkout</span>
        </nav>

        {/* Stepper */}
        <div className="checkout-stepper">
          {STEPS.map((s, i) => (
            <React.Fragment key={s}>
              <div className={`checkout-step ${i === step ? 'active' : ''} ${i < step ? 'done' : ''}`}>
                <div className="step-circle">{i < step ? '✓' : i + 1}</div>
                <span className="step-label">{s}</span>
              </div>
              {i < STEPS.length - 1 && <div className={`step-line ${i < step ? 'done' : ''}`} />}
            </React.Fragment>
          ))}
        </div>

        <div className="checkout-layout">
          {/* Left: step content */}
          <div className="checkout-main">

            {/* Step 0: Address */}
            {step === 0 && (
              <div className="card checkout-card">
                <h2 className="checkout-card-title">📍 Delivery Address</h2>
                {hasSavedAddress && (
                  <div className="saved-address-banner" style={{
                    background: 'var(--success-bg, #e8f5e9)', padding: '10px 14px', borderRadius: 8,
                    marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    border: '1px solid var(--success-border, #a5d6a7)', fontSize: 14
                  }}>
                    <span>✅ Saved address auto-filled. Edit below if needed.</span>
                    <button
                      style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', textDecoration: 'underline', fontSize: 13 }}
                      onClick={() => { setAddress(INITIAL_ADDRESS); setHasSavedAddress(false); localStorage.removeItem(SAVED_ADDRESS_KEY); }}
                    >Clear saved</button>
                  </div>
                )}
                <div className="address-form">
                  <div className="form-row">
                    <FormGroup label="Full Name*" error={errors.fullName}>
                      <input type="text" value={address.fullName} placeholder="Enter your full name"
                        onChange={(e) => setAddress({ ...address, fullName: e.target.value })} />
                    </FormGroup>
                    <FormGroup label="Phone Number*" error={errors.phone}>
                      <input type="tel" value={address.phone} placeholder="10-digit mobile number"
                        onChange={(e) => setAddress({ ...address, phone: e.target.value })} />
                    </FormGroup>
                  </div>
                  <FormGroup label="Email Address (optional)" error={errors.email}>
                    <input type="email" value={address.email} placeholder="For order confirmation"
                      onChange={(e) => setAddress({ ...address, email: e.target.value })} />
                  </FormGroup>
                  <FormGroup label="Address Line 1*" error={errors.addressLine1}>
                    <input type="text" value={address.addressLine1} placeholder="House No., Building, Street"
                      onChange={(e) => setAddress({ ...address, addressLine1: e.target.value })} />
                  </FormGroup>
                  <FormGroup label="Address Line 2 (optional)">
                    <input type="text" value={address.addressLine2} placeholder="Area, Locality, Landmark"
                      onChange={(e) => setAddress({ ...address, addressLine2: e.target.value })} />
                  </FormGroup>
                  <div className="form-row">
                    <FormGroup label="City*" error={errors.city}>
                      <input type="text" value={address.city} placeholder="City"
                        onChange={(e) => setAddress({ ...address, city: e.target.value })} />
                    </FormGroup>
                    <FormGroup label="State*" error={errors.state}>
                      <select value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })}>
                        <option value="">Select State</option>
                        {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </FormGroup>
                    <FormGroup label="Pincode*" error={errors.pincode}>
                      <input type="text" value={address.pincode} placeholder="6-digit pincode"
                        maxLength={6} onChange={(e) => setAddress({ ...address, pincode: e.target.value })} />
                    </FormGroup>
                  </div>
                </div>
                <div className="checkout-action-row">
                  <Link to="/cart" className="btn btn-outline">← Back to Cart</Link>
                  <button className="btn btn-primary" onClick={handleAddressNext}>Review & Place Order →</button>
                </div>
              </div>
            )}

            {/* Step 1: Review & Place Order (COD only) */}
            {step === 1 && (
              <div className="card checkout-card">
                <h2 className="checkout-card-title">📋 Review Your Order</h2>

                {/* Address summary */}
                <div className="review-section">
                  <div className="review-section-header">
                    <span>📍 Delivery Address</span>
                    <button className="edit-btn" onClick={() => setStep(0)}>Edit</button>
                  </div>
                  <p className="review-address">
                    <strong>{address.fullName}</strong>, {address.phone}<br />
                    {address.addressLine1}{address.addressLine2 ? `, ${address.addressLine2}` : ''}<br />
                    {address.city}, {address.state} – {address.pincode}
                  </p>
                </div>

                {/* Payment: Cash on Delivery */}
                <div className="review-section">
                  <div className="review-section-header">
                    <span>💳 Payment Method</span>
                  </div>
                  <p>💵 Cash on Delivery</p>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>Pay in cash or UPI to delivery partner when your order arrives.</p>
                </div>

                {/* Items */}
                <div className="review-section">
                  <div className="review-section-header"><span>🛍️ Items ({cart.items.length})</span></div>
                  <div className="review-items">
                    {cart.items.map((item) => (
                      <div key={item.asin} className="review-item">
                        <div className="review-item-img">
                          {item.image_url
                            ? <img src={item.image_url} alt={item.title} onError={(e) => e.target.src = ''} />
                            : <span>🛍️</span>}
                        </div>
                        <div className="review-item-info">
                          <p className="review-item-title">{item.title}</p>
                          <p className="review-item-cat">{item.category}</p>
                        </div>
                        <div className="review-item-price">
                          <span>{formatPrice(item.price_inr)}</span>
                          <span className="review-item-qty">× {item.quantity}</span>
                          <strong>{formatPrice(item.price_inr * item.quantity)}</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="checkout-action-row">
                  <button className="btn btn-outline" onClick={() => setStep(0)}>← Back</button>
                  <button
                    className="btn btn-primary"
                    style={{ minWidth: 200, fontSize: 16 }}
                    onClick={handlePlaceOrder}
                    disabled={placing}
                  >
                    {placing ? <span className="btn-spinner" /> : `Place Order (COD) · ${formatPrice(grand)}`}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Order summary */}
          <div className="checkout-summary card">
            <h3 className="summary-title" style={{ color: 'var(--text-primary)', fontSize: 16 }}>Order Summary</h3>
            <div className="co-items-mini">
              {cart.items.slice(0, 3).map((item) => (
                <div key={item.asin} className="co-item-mini">
                  <div className="co-item-mini-img">
                    {item.image_url
                      ? <img src={item.image_url} alt="" onError={(e) => e.target.style.display = 'none'} />
                      : <span>🛍️</span>}
                  </div>
                  <span className="co-item-mini-title">{item.title.substring(0, 35)}...</span>
                  <span className="co-item-mini-price">{formatPrice(item.price_inr)}</span>
                </div>
              ))}
              {cart.items.length > 3 && (
                <p className="co-more-items">+{cart.items.length - 3} more items</p>
              )}
            </div>
            <hr className="summary-divider" />
            <div className="summary-row"><span>Subtotal ({cart.items.reduce((a, i) => a + i.quantity, 0)} items)</span><span>{formatPrice(subtotal)}</span></div>
            <div className="summary-row saving"><span>Discount (5%)</span><span>−{formatPrice(discount)}</span></div>
            <div className="summary-row"><span>Delivery</span><span>{delivery === 0 ? <span className="free-text">FREE</span> : formatPrice(delivery)}</span></div>
            <div className="summary-row"><span>Tax (5%)</span><span>{formatPrice(tax)}</span></div>
            <hr className="summary-divider" />
            <div className="summary-row total"><strong>Total Amount</strong><strong>{formatPrice(grand)}</strong></div>
            {discount > 0 && (
              <div className="summary-saving-badge">🎉 You save {formatPrice(discount + (delivery === 0 && subtotal < 499 ? 49 : 0))} on this order!</div>
            )}
            <div className="cart-secure-info">🔒 Safe and Secure Payments · 100% Authentic Products</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FormGroup({ label, error, children }) {
  return (
    <div className={`form-group ${error ? 'has-error' : ''}`}>
      {label && <label>{label}</label>}
      {children}
      {error && <span className="form-error">{error}</span>}
    </div>
  );
}
