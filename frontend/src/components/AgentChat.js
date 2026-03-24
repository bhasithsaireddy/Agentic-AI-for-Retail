import React, {
  useState, useEffect, useRef, useCallback,
} from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useCart } from '../context/CartContext';
import { API_BASE } from '../config';
import './AgentChat.css';

const API = `${API_BASE}/api/agent`;

/* ── helpers ───────────────────────────────────────────────────────────────── */
const formatPrice = (p) => `₹${Number(p).toLocaleString('en-IN')}`;

function uuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const AGENT_META = {
  product_search:  { icon: '🔍', label: 'Product Search'    },
  price_search:    { icon: '💰', label: 'Price Search'       },
  rating_search:   { icon: '⭐', label: 'Rating Search'      },
  deal_finder:     { icon: '🏷️', label: 'Deal Finder'        },
  trending:        { icon: '🔥', label: 'Trending'           },
  review_qa:       { icon: '📝', label: 'Review Q&A'         },
  comparison:      { icon: '⚖️', label: 'Comparison'         },
  recommendation:  { icon: '🤖', label: 'Recommendation'     },
  category_expert: { icon: '📊', label: 'Category Expert'    },
  general_qa:      { icon: '💬', label: 'Assistant'          },
};

/* ── sub-components ────────────────────────────────────────────────────────── */

function StarRow({ rating, count }) {
  const full  = Math.floor(rating);
  const half  = rating - full >= 0.5;
  return (
    <span className="ac-stars">
      {[1,2,3,4,5].map((i) => (
        <span key={i} className={`ac-star ${i <= full ? 'full' : half && i === full+1 ? 'half' : ''}`}>★</span>
      ))}
      {count !== undefined && <span className="ac-star-count">{Number(count).toLocaleString()}</span>}
    </span>
  );
}

function ProductCard({ product, navigate }) {
  const [imgErr, setImgErr] = useState(false);
  return (
    <button
      className="ac-prod-card"
      onClick={() => navigate(`/products/${product.asin}`)}
      title={product.title}
    >
      <div className="ac-prod-img-wrap">
        {product.image_url && !imgErr
          ? <img src={product.image_url} alt="" onError={() => setImgErr(true)} />
          : <span className="ac-prod-img-ph">🛍️</span>
        }
      </div>
      <div className="ac-prod-body">
        <p className="ac-prod-cat">{product.category}</p>
        <p className="ac-prod-title">{product.title}</p>
        {product.rating > 0 && (
          <StarRow rating={product.rating} count={product.review_count} />
        )}
        <p className="ac-prod-price">{formatPrice(product.price_inr)}</p>
        {product.delivery_info && (
          <p className="ac-prod-delivery">📦 {product.delivery_info}</p>
        )}
      </div>
    </button>
  );
}

function TypingDots() {
  return (
    <div className="ac-msg ac-msg-ai">
      <div className="ac-avatar">B</div>
      <div className="ac-bubble ac-typing">
        <span /><span /><span />
      </div>
    </div>
  );
}

function MessageBubble({ msg, navigate }) {
  const agentInfo = AGENT_META[msg.agent_used] || AGENT_META.product_search;
  if (msg.role === 'user') {
    return (
      <div className="ac-msg ac-msg-user">
        {msg.isVoice && <span className="ac-voice-tag" title="Voice message">🎤</span>}
        <div className="ac-bubble ac-bubble-user">{msg.content}</div>
        {msg.transcript && msg.transcript !== msg.content && (
          <p className="ac-transcript-note">🗣️ Heard: "{msg.transcript}"</p>
        )}
      </div>
    );
  }
  return (
    <div className="ac-msg ac-msg-ai">
      <div className="ac-avatar">B</div>
      <div className="ac-msg-ai-body">
        <div className="ac-bubble ac-bubble-ai">
          <p className="ac-ai-text">{msg.content}</p>
        </div>
        {msg.products && msg.products.length > 0 && (
          <div className="ac-products-row">
            {msg.products.map((p) => (
              <ProductCard key={p.asin} product={p} navigate={navigate} />
            ))}
          </div>
        )}
        <div className="ac-msg-meta">
          <span className="ac-agent-badge">
            {agentInfo.icon} {agentInfo.label}
          </span>
          {msg.products?.length > 0 && (
            <span className="ac-result-count">{msg.products.length} results</span>
          )}
          {msg.language_name && msg.language_name !== 'English' && (
            <span className="ac-lang-badge">🌐 {msg.language_name}</span>
          )}
        </div>
      </div>
    </div>
  );
}

function SuggestionChips({ suggestions, onSelect }) {
  return (
    <div className="ac-suggestions">
      <p className="ac-suggestions-label">Try asking:</p>
      <div className="ac-chips">
        {suggestions.map((s) => (
          <button key={s.query} className="ac-chip" onClick={() => onSelect(s.query)}>
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Recording states ──────────────────────────────────────────────────────── */
const REC_IDLE      = 'idle';
const REC_RECORDING = 'recording';
const REC_SENDING   = 'sending';

/* ── Main Component ────────────────────────────────────────────────────────── */
export default function AgentChat({ pageContext }) {
  const navigate = useNavigate();
  const { addToCart } = useCart();

  const [isOpen,       setIsOpen]       = useState(false);
  const [messages,     setMessages]     = useState([]);
  const [input,        setInput]        = useState('');
  const [loading,      setLoading]      = useState(false);
  const [recState,     setRecState]     = useState(REC_IDLE);
  const [recSeconds,   setRecSeconds]   = useState(0);
  const [sessionId,    setSessionId]    = useState('');
  const [suggestions,  setSuggestions]  = useState([]);
  const [unread,       setUnread]       = useState(0);
  const [error,        setError]        = useState('');

  const messagesEndRef = useRef(null);
  const textareaRef    = useRef(null);
  const mediaRef       = useRef(null);   // MediaRecorder instance
  const chunksRef      = useRef([]);
  const recTimerRef    = useRef(null);

  /* ── Session init ─────────────────────────────────────────────────────────── */
  useEffect(() => {
    let sid = localStorage.getItem('smartcart_agent_session');
    if (!sid) {
      sid = uuid();
      localStorage.setItem('smartcart_agent_session', sid);
    }
    setSessionId(sid);

    // Load suggestions
    axios.get(`${API}/suggestions`).then((r) => {
      setSuggestions(r.data || []);
    }).catch(() => {});
  }, []);

  /* ── Auto-scroll ─────────────────────────────────────────────────────────── */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  /* ── Auto-resize textarea ────────────────────────────────────────────────── */
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 96)}px`;
    }
  }, [input]);

  /* ── Unread badge ────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!isOpen) {
      const aiMsgs = messages.filter((m) => m.role === 'ai');
      if (aiMsgs.length > 0) setUnread(1);
    } else {
      setUnread(0);
    }
  }, [messages, isOpen]);

  /* ── Execute agent action ─────────────────────────────────────────────────── */
  const executeAction = useCallback((action) => {
    if (!action || !action.type) return;
    const product = action.product;
    switch (action.type) {
      case 'add_to_cart':
        if (product) {
          addToCart(product);
          // Append a visual confirmation message
          setMessages((prev) => [...prev, {
            id: uuid(), role: 'ai',
            content: `✅ Added "${product.title?.slice(0, 50)}" to your cart!`,
            products: [], agent_used: 'general_qa',
          }]);
        }
        break;
      case 'buy_now':
        if (product) addToCart(product);
        navigate('/checkout');
        break;
      case 'go_to_cart':
        navigate('/cart');
        break;
      case 'go_to_checkout':
        navigate('/checkout');
        break;
      case 'go_to_wishlist':
        navigate('/wishlist');
        break;
      default:
        break;
    }
  }, [addToCart, navigate]);

  /* ── Send text message ───────────────────────────────────────────────────── */
  const sendMessage = useCallback(async (text) => {
    const trimmed = (text || input).trim();
    if (!trimmed || loading || !sessionId) return;
    setInput('');
    setError('');

    // Optimistic user bubble
    const userMsg = { id: uuid(), role: 'user', content: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const { data } = await axios.post(`${API}/chat`, {
        message: trimmed,
        session_id: sessionId,
        page_context: pageContext || null,
      });
      const aiMsg = {
        id:         uuid(),
        role:       'ai',
        content:    data.message,
        products:   data.products || [],
        agent_used: data.agent_used,
        intent:     data.intent,
      };
      setMessages((prev) => [...prev, aiMsg]);
      if (data.action) executeAction(data.action);
    } catch (err) {
      setError('Could not reach SmartCart AI. Is the server running?');
    } finally {
      setLoading(false);
    }
  }, [input, loading, sessionId, pageContext, executeAction]);

  /* ── Send via keyboard ───────────────────────────────────────────────────── */
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  /* ── Voice recording ─────────────────────────────────────────────────────── */
  const startRecording = async () => {
    if (recState !== REC_IDLE) return;
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        await sendVoice(blob);
      };

      recorder.start();
      setRecState(REC_RECORDING);
      setRecSeconds(0);
      recTimerRef.current = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch (err) {
      setError('Microphone access denied. Please allow mic in browser settings.');
    }
  };

  const stopRecording = () => {
    clearInterval(recTimerRef.current);
    mediaRef.current?.stop();
    setRecState(REC_SENDING);
  };

  const sendVoice = async (blob) => {
    setLoading(true);
    setError('');

    const placeholder = { id: uuid(), role: 'user', content: '🎤 Processing voice...', isVoice: true };
    setMessages((prev) => [...prev, placeholder]);

    try {
      const form = new FormData();
      form.append('audio', blob, 'recording.webm');
      form.append('session_id', sessionId);

      const { data } = await axios.post(`${API}/voice`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      // Replace placeholder with real transcript
      setMessages((prev) =>
        prev.map((m) =>
          m.id === placeholder.id
            ? { ...m, content: data.english_text || data.transcript || '🎤 Voice message', transcript: data.transcript }
            : m
        )
      );

      const aiMsg = {
        id:          uuid(),
        role:        'ai',
        content:     data.message,
        products:    data.products || [],
        agent_used:  data.agent_used,
        intent:      data.intent,
        language_name: data.language_name,
      };
      setMessages((prev) => [...prev, aiMsg]);
      if (data.action) executeAction(data.action);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== placeholder.id));
      setError('Voice processing failed. Please try typing your question.');
    } finally {
      setLoading(false);
      setRecState(REC_IDLE);
      setRecSeconds(0);
    }
  };

  /* ── Clear session ───────────────────────────────────────────────────────── */
  const clearChat = async () => {
    try {
      await axios.delete(`${API}/session/${sessionId}`);
    } catch (_) {}
    setMessages([]);
    setError('');
    const newSid = uuid();
    setSessionId(newSid);
      localStorage.setItem('smartcart_agent_session', newSid);
  };

  /* ── Render ──────────────────────────────────────────────────────────────── */
  const showSuggestions = messages.length === 0 && suggestions.length > 0 && !loading;

  return (
    <>
      {/* Floating trigger button */}
      <button
        className={`ac-trigger ${isOpen ? 'open' : ''}`}
        onClick={() => setIsOpen((o) => !o)}
        aria-label="SmartCart AI Chat"
      >
        {isOpen ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z"/>
          </svg>
        )}
        {!isOpen && unread > 0 && <span className="ac-unread">{unread}</span>}
        {!isOpen && <span className="ac-trigger-pulse" />}
      </button>

      {/* Chat Panel */}
      {isOpen && (
        <div className="ac-panel">
          {/* Header */}
          <div className="ac-header">
            <div className="ac-header-left">
              <div className="ac-header-avatar">B</div>
              <div>
                <p className="ac-header-name">SmartCart AI</p>
                <p className="ac-header-status">
                  <span className="ac-online-dot" />
                  Online • Powered by 10 agents
                </p>
              </div>
            </div>
            <div className="ac-header-actions">
              <button className="ac-icon-btn" title="New chat" onClick={clearChat}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 5v14M5 12h14"/>
                </svg>
              </button>
              <button className="ac-icon-btn" title="Close" onClick={() => setIsOpen(false)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="ac-messages">
            {/* Welcome message */}
            <div className="ac-msg ac-msg-ai">
              <div className="ac-avatar">B</div>
              <div className="ac-msg-ai-body">
                <div className="ac-bubble ac-bubble-ai">
                  <p className="ac-ai-text">
                    Hi! I'm SmartCart AI 👋 I can help you find products,
                    compare options, answer review questions, and recommend based
                    on your needs. You can also speak to me using the 🎤 button!
                  </p>
                </div>
              </div>
            </div>

            {/* Suggestions */}
            {showSuggestions && (
              <SuggestionChips
                suggestions={suggestions}
                onSelect={(q) => sendMessage(q)}
              />
            )}

            {/* Conversation */}
            {messages.map((msg) => (
              <MessageBubble key={msg.id} msg={msg} navigate={navigate} />
            ))}

            {/* Typing indicator */}
            {loading && <TypingDots />}

            <div ref={messagesEndRef} />
          </div>

          {/* Error banner */}
          {error && (
            <div className="ac-error">
              ⚠️ {error}
              <button onClick={() => setError('')}>✕</button>
            </div>
          )}

          {/* Input bar */}
          <div className="ac-input-bar">
            {/* Voice recording overlay */}
            {recState === REC_RECORDING && (
              <div className="ac-recording-bar">
                <span className="ac-rec-dot" />
                <span className="ac-rec-text">Recording… {recSeconds}s</span>
                <button className="ac-rec-stop" onClick={stopRecording}>
                  Stop &amp; Send
                </button>
              </div>
            )}
            {recState === REC_SENDING && (
              <div className="ac-recording-bar ac-sending">
                <span className="ac-rec-spinner" />
                <span>Processing voice…</span>
              </div>
            )}

            {recState === REC_IDLE && (
              <div className="ac-input-row">
                <textarea
                  ref={textareaRef}
                  className="ac-textarea"
                  placeholder="Ask me anything about products…"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={1}
                  disabled={loading}
                />
                <div className="ac-input-btns">
                  {/* Mic button */}
                  <button
                    className="ac-mic-btn"
                    onClick={startRecording}
                    disabled={loading}
                    title="Voice input"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1 1.93c-3.94-.49-7-3.85-7-7.93H2c0 4.96 3.56 9.07 8.25 9.82V22h2.5v-4.25C17.44 17.07 21 12.96 21 8h-2c0 4.08-3.06 7.44-7 7.93z"/>
                    </svg>
                  </button>
                  {/* Send button */}
                  <button
                    className={`ac-send-btn ${input.trim() ? 'active' : ''}`}
                    onClick={() => sendMessage()}
                    disabled={!input.trim() || loading}
                    title="Send"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor">
                      <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                    </svg>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer hint */}
          <div className="ac-footer-hint">
            Powered by Groq LLaMA 3.3 · Sarvam AI voice · 10 specialized agents
          </div>
        </div>
      )}
    </>
  );
}
