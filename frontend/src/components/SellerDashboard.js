import React, { useState, useEffect } from 'react';
import axios from 'axios';

function SellerDashboard() {
  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lowStockThreshold, setLowStockThreshold] = useState(50);
  const [popularityThreshold, setPopularityThreshold] = useState(7.0);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await axios.get('/api/seller/dashboard', {
        params: {
          low_stock_threshold: lowStockThreshold,
          popularity_threshold: popularityThreshold
        }
      });
      setDashboardData(response.data);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError('Failed to load dashboard data. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const formatPrice = (price) => {
    return `$${parseFloat(price).toFixed(2)}`;
  };

  const formatNumber = (num) => {
    return new Intl.NumberFormat().format(num);
  };

  const getStockBadgeClass = (stock) => {
    if (stock === 0) return 'critical';
    if (stock < 50) return 'low';
    return 'good';
  };

  const getAlertClass = (alert) => {
    if (alert.type === 'critical_stock_popular' || alert.type === 'out_of_stock_popular') return 'alert-critical';
    if (alert.type === 'low_stock') return 'alert-warning';
    return 'alert-info';
  };

  if (isLoading) {
    return (
      <div className="loading">
        <div className="loading-spinner"></div>
        <p>Loading dashboard data from 9 specialized agents...</p>
      </div>
    );
  }

  if (error) {
    return <div className="error">{error}</div>;
  }

  if (!dashboardData) {
    return <div className="loading">Loading...</div>;
  }

  const { statistics, inventory_insights, category_performance, critical_alerts, low_stock_products, fast_selling_products } = dashboardData;

  return (
    <div className="seller-dashboard">
      <div className="dashboard-header">
        <h2>Seller Dashboard</h2>
        <button className="refresh-btn" onClick={fetchDashboardData}>
          Refresh
        </button>
      </div>

      {/* Statistics Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">Products</div>
          <div className="stat-content">
            <div className="stat-value">{formatNumber(statistics.total_products)}</div>
            <div className="stat-label">Total Products</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">Categories</div>
          <div className="stat-content">
            <div className="stat-value">{statistics.total_categories}</div>
            <div className="stat-label">Categories</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">Stock</div>
          <div className="stat-content">
            <div className="stat-value">{formatNumber(statistics.stock_stats.total_units)}</div>
            <div className="stat-label">Total Stock Units</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">Price</div>
          <div className="stat-content">
            <div className="stat-value">{formatPrice(statistics.price_stats.average)}</div>
            <div className="stat-label">Avg Price</div>
          </div>
        </div>
      </div>

      {/* Critical Alerts */}
      <div className="alerts-section">
        <h3>Critical Alerts & Notifications</h3>
        <div className="alert-grid">
          {critical_alerts.critical.map((alert, index) => (
            <div key={`c-${index}`} className={`alert-item ${getAlertClass(alert)}`}>
              <div className="alert-message">{alert.message}</div>
              <div className="alert-action">→ {alert.action}</div>
            </div>
          ))}
          {critical_alerts.warning.map((alert, index) => (
            <div key={`w-${index}`} className={`alert-item ${getAlertClass(alert)}`}>
              <div className="alert-message">{alert.message}</div>
              <div className="alert-action">→ {alert.action}</div>
            </div>
          ))}
          {critical_alerts.info.map((alert, index) => (
            <div key={`i-${index}`} className={`alert-item ${getAlertClass(alert)}`}>
              <div className="alert-message">{alert.message}</div>
              <div className="alert-action">→ {alert.action}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Inventory Health */}
      <div className="inventory-health-section">
        <h3>Inventory Health Overview</h3>
        <div className="inventory-grid">
          <div className="inventory-card healthy">
            <div className="inventory-value">{formatNumber(inventory_insights.healthy_stock_count)}</div>
            <div className="inventory-label">Healthy Stock (≥50 units)</div>
            <div className="inventory-percentage">
              {((inventory_insights.healthy_stock_count / inventory_insights.total_products) * 100).toFixed(1)}%
            </div>
          </div>

          <div className="inventory-card low">
            <div className="inventory-value">{formatNumber(inventory_insights.low_stock_count)}</div>
            <div className="inventory-label">Low Stock (11-50 units)</div>
            <div className="inventory-percentage">
              {((inventory_insights.low_stock_count / inventory_insights.total_products) * 100).toFixed(1)}%
            </div>
          </div>

          <div className="inventory-card critical">
            <div className="inventory-value">{formatNumber(inventory_insights.critical_stock_count)}</div>
            <div className="inventory-label">Critical Stock (1-10 units)</div>
            <div className="inventory-percentage">
              {((inventory_insights.critical_stock_count / inventory_insights.total_products) * 100).toFixed(1)}%
            </div>
          </div>

          <div className="inventory-card out">
            <div className="inventory-value">{formatNumber(inventory_insights.out_of_stock_count)}</div>
            <div className="inventory-label">Out of Stock</div>
            <div className="inventory-percentage">
              {((inventory_insights.out_of_stock_count / inventory_insights.total_products) * 100).toFixed(1)}%
            </div>
          </div>
        </div>
      </div>

      {/* Category Performance */}
      <div className="category-section">
        <h3>Category Performance Analysis</h3>
        <div className="category-table-wrapper">
          <table className="category-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Products</th>
                <th>Avg Price</th>
                <th>Avg Popularity</th>
                <th>Total Stock</th>
                <th>Out of Stock</th>
                <th>Health Status</th>
              </tr>
            </thead>
            <tbody>
              {category_performance.map((cat, index) => (
                <tr key={index}>
                  <td><strong>{cat.category}</strong></td>
                  <td>{formatNumber(cat.product_count)}</td>
                  <td>{formatPrice(cat.avg_price)}</td>
                  <td>
                    <span className="popularity-badge">{cat.avg_popularity}</span>
                  </td>
                  <td>{formatNumber(cat.total_stock)}</td>
                  <td>{formatNumber(cat.out_of_stock)}</td>
                  <td>
                    <span className={`health-badge ${cat.stock_health.toLowerCase()}`}>
                      {cat.stock_health}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="dashboard-grid">
        {/* Low Stock Products */}
        <div className="dashboard-section">
          <h3>Products Needing Restock</h3>
          <div className="section-subtitle">
            Showing products below {lowStockThreshold} units, prioritized by popularity
          </div>
          
          {low_stock_products.length === 0 ? (
            <p className="empty-state">All products well-stocked</p>
          ) : (
            <div className="table-wrapper">
              <table className="products-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Stock</th>
                    <th>Popularity</th>
                    <th>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {low_stock_products.map((product, index) => (
                    <tr key={index} className={product.stock_level === 0 ? 'out-of-stock-row' : ''}>
                      <td title={product.product_name}>
                        {product.product_name.length > 35 
                          ? product.product_name.substring(0, 35) + '...'
                          : product.product_name}
                      </td>
                      <td>{product.category}</td>
                      <td>
                        <span className={`stock-badge ${getStockBadgeClass(product.stock_level)}`}>
                          {product.stock_level === 0 ? 'OUT' : product.stock_level}
                        </span>
                      </td>
                      <td>
                        <span className="popularity-badge">
                          {product.popularity_index.toFixed(1)}
                        </span>
                      </td>
                      <td>{formatPrice(product.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Fast Selling Products */}
        <div className="dashboard-section">
          <h3>Trending Products</h3>
          <div className="section-subtitle">
            Popular items (popularity ≥ {popularityThreshold}) - monitor stock closely
          </div>

          {fast_selling_products.length === 0 ? (
            <p className="empty-state">No trending products at this threshold</p>
          ) : (
            <div className="table-wrapper">
              <table className="products-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Stock</th>
                    <th>Popularity</th>
                    <th>Price</th>
                  </tr>
                </thead>
                <tbody>
                  {fast_selling_products.map((product, index) => (
                    <tr key={index} className="trending-row">
                      <td title={product.product_name}>
                        {product.product_name.length > 35 
                          ? product.product_name.substring(0, 35) + '...'
                          : product.product_name}
                      </td>
                      <td>{product.category}</td>
                      <td>
                        <span className={`stock-badge ${getStockBadgeClass(product.stock_level)}`}>
                          {product.stock_level === 0 ? 'OUT' : product.stock_level}
                        </span>
                      </td>
                      <td>
                        <span className="popularity-badge trending">
                          {product.popularity_index.toFixed(1)}
                        </span>
                      </td>
                      <td>{formatPrice(product.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Footer Info */}
      <div className="dashboard-footer">
        <p>Dashboard powered by 9 specialized AI agents analyzing {formatNumber(statistics.total_products)} products in real-time</p>
      </div>
    </div>
  );
}

export default SellerDashboard;
