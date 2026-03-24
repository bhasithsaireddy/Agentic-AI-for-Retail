import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { API_BASE } from '../config';
import './OrdersPage.css';

const API = `${API_BASE}/api`;
const formatPrice = (p) => `₹${Number(p).toLocaleString('en-IN')}`;

const STATUS_COLORS = {
  placed:    { bg: '#e8f5e9', color: '#2e7d32', label: '✅ Placed' },
  processing:{ bg: '#fff8e1', color: '#f57c00', label: '⚙️ Processing' },
  shipped:   { bg: '#e3f2fd', color: '#1565c0', label: '🚚 Shipped' },
  delivered: { bg: '#f3e5f5', color: '#6a1b9a', label: '🎁 Delivered' },
  cancelled: { bg: '#ffebee', color: '#c62828', label: '❌ Cancelled' },
};

export default function OrdersPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) { navigate('/login', { state: { from: '/orders' } }); return; }
    fetchOrders();
  }, [user, navigate]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`${API}/orders`);
      setOrders(data || []);
    } catch (e) {
      setError('Failed to load orders. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="container orders-page">
        <div className="orders-header"><h1>My Orders</h1></div>
        <div className="orders-loading">
          {[1,2,3].map(i => <div key={i} className="skeleton order-skeleton" />)}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container orders-page">
        <div className="empty-state card">
          <span className="empty-state-icon">⚠️</span>
          <h3>{error}</h3>
          <button className="btn btn-primary" onClick={fetchOrders}>Try Again</button>
        </div>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="container orders-page">
        <div className="orders-header"><h1>My Orders</h1></div>
        <div className="empty-state card">
          <span className="empty-state-icon">📦</span>
          <h3>No orders yet</h3>
          <p>Once you place an order, it will appear here.</p>
          <Link to="/products" className="btn btn-primary">Start Shopping</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container orders-page">
      <div className="orders-header">
        <h1>My Orders <span className="orders-count">({orders.length})</span></h1>
      </div>

      <div className="orders-list">
        {orders.map((order) => {
          const statusInfo = STATUS_COLORS[order.status] || STATUS_COLORS.placed;
          const items = Array.isArray(order.items) ? order.items : [];
          const date = order.created_at ? new Date(order.created_at).toLocaleDateString('en-IN', {
            day: 'numeric', month: 'long', year: 'numeric'
          }) : '';

          return (
            <div key={order.order_id} className="order-card card">
              <div className="order-card-header">
                <div className="order-id-info">
                  <span className="order-id-label">Order ID</span>
                  <span className="order-id-val">{order.order_id}</span>
                </div>
                <div className="order-meta">
                  {date && <span className="order-date">{date}</span>}
                  <span
                    className="order-status-badge"
                    style={{ background: statusInfo.bg, color: statusInfo.color }}
                  >
                    {statusInfo.label}
                  </span>
                </div>
              </div>

              <div className="order-items-preview">
                {items.slice(0, 3).map((item, i) => (
                  <div key={i} className="order-item-row">
                    {item.image_url && (
                      <img src={item.image_url} alt="" className="order-item-img"
                        onError={e => e.target.style.display='none'} />
                    )}
                    <div className="order-item-info">
                      <p className="order-item-title">{item.title?.substring(0, 60)}…</p>
                      <p className="order-item-price">
                        {formatPrice(item.price_inr)} × {item.quantity}
                      </p>
                    </div>
                  </div>
                ))}
                {items.length > 3 && (
                  <p className="order-more">+{items.length - 3} more item{items.length - 3 !== 1 ? 's' : ''}</p>
                )}
              </div>

              <div className="order-card-footer">
                <span className="order-total">
                  Total: <strong>{formatPrice(order.grand_total)}</strong>
                </span>
                <div className="order-card-actions">
                  {items[0] && (
                    <Link to={`/products/${items[0].asin}`} className="btn btn-outline btn-sm">
                      View Product
                    </Link>
                  )}
                  <Link to="/products" className="btn btn-primary btn-sm">Buy Again</Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
