import React from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import Header from './components/Header';
import Footer from './components/Footer';
import HomePage from './pages/HomePage';
import ProductsPage from './pages/ProductsPage';
import ProductDetailPage from './pages/ProductDetailPage';
import CartPage from './pages/CartPage';
import WishlistPage from './pages/WishlistPage';
import CheckoutPage from './pages/CheckoutPage';
import OrderConfirmationPage from './pages/OrderConfirmationPage';
import SearchResultsPage from './pages/SearchResultsPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import OrdersPage from './pages/OrdersPage';
import AgentChat from './components/AgentChat';
import './App.css';

function AppInner() {
  const location = useLocation();

  // Build page context from current URL for the AI agent
  const buildPageContext = () => {
    const path = location.pathname;
    const productMatch = path.match(/^\/products\/([A-Za-z0-9]+)$/);
    if (productMatch) {
      return { page_type: 'product', asin: productMatch[1] };
    }
    const categoryMatch = path.match(/^\/category\/(.+)$/);
    if (categoryMatch) {
      return { page_type: 'category', category: decodeURIComponent(categoryMatch[1]) };
    }
    if (path === '/cart') return { page_type: 'cart' };
    if (path === '/checkout') return { page_type: 'checkout' };
    if (path === '/wishlist') return { page_type: 'wishlist' };
    if (path === '/orders') return { page_type: 'orders' };
    if (path === '/') return { page_type: 'home' };
    return { page_type: 'other' };
  };

  return (
    <div className="app">
      <Header />
      <main className="page-wrapper">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/products/:asin" element={<ProductDetailPage />} />
          <Route path="/category/:category" element={<ProductsPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-confirmed" element={<OrderConfirmationPage />} />
          <Route path="/search" element={<SearchResultsPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/orders" element={<OrdersPage />} />
        </Routes>
      </main>
      <Footer />
      <AgentChat pageContext={buildPageContext()} />
    </div>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <CartProvider>
          <WishlistProvider>
            <ToastProvider>
              <AppInner />
            </ToastProvider>
          </WishlistProvider>
        </CartProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;

