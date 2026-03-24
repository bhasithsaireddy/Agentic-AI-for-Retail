import React, { useState } from 'react';
import axios from 'axios';
import '../App.css';

function CustomerChatNew() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMessage = { role: 'user', content: input };
    setMessages([...messages, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await axios.post('http://localhost:8001/api/chat', {
        message: input
      });

      const aiMessage = {
        role: 'assistant',
        content: response.data.response,
        products: response.data.products || [],
        data: response.data.data || null,
        agent_used: response.data.agent_used
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      console.error('Error:', error);
      const errorMessage = {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.'
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const calculateTotalCost = (product) => {
    const basePrice = product.price;
    const discountAmount = basePrice * (product.discount / 100);
    const priceAfterDiscount = basePrice - discountAmount;
    const taxAmount = priceAfterDiscount * (product.tax_rate / 100);
    const totalCost = priceAfterDiscount + taxAmount + product.shipping_cost;
    return totalCost.toFixed(2);
  };

  const renderProducts = (products) => {
    if (!products || products.length === 0) return null;

    return (
      <div className="products-grid">
        {products.map((product, idx) => (
          <div key={idx} className="product-card">
            <h4>{product.product_name}</h4>
            <div className="product-details">
              <p><strong>Category:</strong> {product.category}</p>
              <p><strong>Base Price:</strong> ${product.price}</p>
              {product.discount > 0 && (
                <p className="discount"><strong>Discount:</strong> {product.discount}% OFF!</p>
              )}
              <p><strong>After Discount:</strong> ${(product.price * (1 - product.discount / 100)).toFixed(2)}</p>
              <p><strong>Tax Rate:</strong> {product.tax_rate}%</p>
              <p><strong>Shipping:</strong> ${product.shipping_cost} ({product.shipping_method})</p>
              <p className="total-cost"><strong>Total Cost:</strong> ${calculateTotalCost(product)}</p>
              <p><strong>Location:</strong> {product.location}</p>
              <p><strong>Stock:</strong> {product.stock_level} units</p>
              <p><strong>Return Rate:</strong> {product.return_rate}%</p>
              <p><strong>Popularity:</strong> {product.popularity_index}/10</p>
              <p><strong>Supplier:</strong> {product.supplier_id}</p>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderData = (data) => {
    if (!data) return null;

    return (
      <div className="data-display">
        <pre>{JSON.stringify(data, null, 2)}</pre>
      </div>
    );
  };

  return (
    <div className="chat-container">
      <div className="chat-header">
        <h2>AI Shopping Assistant (20 Specialized Agents)</h2>
        <p className="agent-info">
          🔥 Enhanced with better AI matching! Try: "cheap laptops", "tshirts under 500", "best deals", 
          "quality shoes", "fast delivery phones", "trending books"
        </p>
      </div>

      <div className="messages-container">
        {messages.map((msg, index) => (
          <div key={index} className={`message ${msg.role}`}>
            <div className="message-content">
              {msg.content}
              {msg.agent_used && (
                <div className="agent-badge">Agent: {msg.agent_used}</div>
              )}
            </div>
            {msg.products && renderProducts(msg.products)}
            {msg.data && renderData(msg.data)}
          </div>
        ))}
        {loading && (
          <div className="message assistant">
            <div className="message-content">Thinking...</div>
          </div>
        )}
      </div>

      <div className="input-container">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Ask me anything: cheap products, best deals, fast delivery, quality items, trending products..."
          disabled={loading}
        />
        <button onClick={sendMessage} disabled={loading}>
          Send
        </button>
      </div>
    </div>
  );
}

export default CustomerChatNew;
