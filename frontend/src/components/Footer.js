import React from 'react';
import { Link } from 'react-router-dom';
import './Footer.css';

const footerLinks = {
  'About SmartCart AI': ['About Us', 'Careers', 'Press', 'Corporate Information'],
  'Customer Service': ['Help Center', 'Returns & Refunds', 'Track Order', 'Contact Us'],
  'Make Money with Us': ['Sell on SmartCart AI', 'Become an Affiliate', 'Advertise Products'],
  'Shop With Us': ['Gift Cards', 'SmartCart Pay', 'Coupons', 'Newsletter'],
};

const CATEGORIES = [
  ['Electronics', 'Laptops', 'Mobiles'],
  ['Clothing Men', 'Clothing Women', 'Beauty'],
  ['Toys & Games', 'Sports & Fitness', 'Books'],
  ['Automotive', 'Pet Supplies', 'Home & Kitchen', 'Health'],
];

export default function Footer() {
  return (
    <footer className="footer">
      {/* Back to top */}
      <button className="footer-top-btn" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
        ↑ Back to top
      </button>

      {/* Main footer content */}
      <div className="footer-main">
        <div className="footer-inner">
          {/* Brand column */}
          <div className="footer-brand">
            <Link to="/" className="footer-logo">
              <span>🛍️</span>
              <span className="footer-logo-text">SmartCart <span>AI</span></span>
            </Link>
            <p className="footer-tagline">India's favourite online shopping destination.</p>
            <div className="footer-social">
              <a href="#!" className="social-btn" aria-label="Facebook">
                <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>
                </svg>
              </a>
              <a href="#!" className="social-btn" aria-label="Twitter">
                <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
                  <path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z"/>
                </svg>
              </a>
              <a href="#!" className="social-btn" aria-label="Instagram">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
                </svg>
              </a>
              <a href="#!" className="social-btn" aria-label="YouTube">
                <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
                  <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-1.96C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 1.96A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58A2.78 2.78 0 0 0 3.4 19.54C5.12 20 12 20 12 20s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z"/>
                  <polygon fill="#fff" points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02"/>
                </svg>
              </a>
            </div>
          </div>

          {/* Link columns */}
          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title} className="footer-col">
              <h4 className="footer-col-title">{title}</h4>
              <ul className="footer-col-list">
                {links.map(link => (
                  <li key={link}>
                    <a href="#!" className="footer-link">{link}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Categories bar */}
      <div className="footer-categories">
        <div className="footer-inner">
          <p className="footer-cats-title">Shop by Category:</p>
          <div className="footer-cats-grid">
            {CATEGORIES.flat().map(cat => (
              <Link key={cat} to={`/category/${encodeURIComponent(cat)}`} className="footer-cat-link">
                {cat}
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Trust badges */}
      <div className="footer-trust">
        <div className="footer-inner">
          <div className="trust-badges">
            <div className="trust-badge">
              <span className="trust-icon">🔒</span>
              <div>
                <strong>Secure Payments</strong>
                <p>100% secure & encrypted</p>
              </div>
            </div>
            <div className="trust-badge">
              <span className="trust-icon">🚀</span>
              <div>
                <strong>Fast Delivery</strong>
                <p>Delivery within 2-5 days</p>
              </div>
            </div>
            <div className="trust-badge">
              <span className="trust-icon">🔄</span>
              <div>
                <strong>Easy Returns</strong>
                <p>30-day hassle-free returns</p>
              </div>
            </div>
            <div className="trust-badge">
              <span className="trust-icon">💬</span>
              <div>
                <strong>24/7 Support</strong>
                <p>Always here to help</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="footer-bottom">
        <div className="footer-inner">
          <p>© 2026 SmartCart AI Private Limited. All rights reserved.</p>
          <div className="footer-bottom-links">
            <a href="#!">Privacy Policy</a>
            <a href="#!">Terms of Use</a>
            <a href="#!">Cookie Policy</a>
            <a href="#!">Sitemap</a>
          </div>
          <div className="footer-payments">
            <span className="payment-badge">💳 Visa</span>
            <span className="payment-badge">💳 Mastercard</span>
            <span className="payment-badge">📱 UPI</span>
            <span className="payment-badge">🏦 Net Banking</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
