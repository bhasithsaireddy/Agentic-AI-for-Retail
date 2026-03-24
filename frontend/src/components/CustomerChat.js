import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';

function CustomerChat() {
  const [messages, setMessages] = useState([
    {
      role: 'agent',
      text: '👋 Hello! I\'m your AI shopping assistant. I can help you find products.\n\nTry typing OR press 🎤 to speak in any language (Hindi, Tamil, Telugu, Bengali, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Odia, English)!\n\n"Show me popular electronics under $500"\n"Best winter apparel"\n"Trending products right now"',
      products: []
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [detectedLanguage, setDetectedLanguage] = useState(null);
  const [voiceError, setVoiceError] = useState(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // ─── Voice Recording ──────────────────────────────────────────────────────
  const startRecording = async () => {
    setVoiceError(null);
    setDetectedLanguage(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        // Stop all tracks to release microphone
        stream.getTracks().forEach((t) => t.stop());

        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const ext = mimeType.includes('ogg') ? 'ogg' : mimeType.includes('mp4') ? 'mp4' : 'webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });

        await sendAudioToBackend(audioBlob, `recording.${ext}`);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      setVoiceError('Microphone access denied. Please allow microphone in browser settings.');
      console.error('Microphone error:', err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const sendAudioToBackend = async (audioBlob, filename) => {
    setIsLoading(true);
    const formData = new FormData();
    formData.append('audio', audioBlob, filename);

    // Show "processing voice..." placeholder
    const processingMsg = { role: 'agent', text: '🎤 Processing your voice...', products: [], isTemp: true };
    setMessages((prev) => [...prev, processingMsg]);

    try {
      const response = await axios.post('/api/voice', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const data = response.data;

      // Show detected language
      if (data.language_name) {
        setDetectedLanguage({
          name: data.language_name,
          code: data.language_code,
          wasTranslated: data.was_translated,
          originalText: data.original_text,
          englishText: data.english_text,
        });
      }

      // Replace temp message: show what the user said (in their language + english)
      const userMsg = {
        role: 'user',
        text: data.original_text,
        translatedText: data.was_translated ? data.english_text : null,
        languageName: data.language_name,
        isVoice: true,
        products: [],
      };

      const agentMsg = {
        role: 'agent',
        text: data.response,
        products: data.products || [],
        agentUsed: data.agent_used,
      };

      setMessages((prev) => [...prev.filter((m) => !m.isTemp), userMsg, agentMsg]);
    } catch (error) {
      console.error('Voice error:', error);
      const errDetail = error.response?.data?.detail || 'Voice processing failed. Please try again.';
      setVoiceError(errDetail);
      setMessages((prev) => [
        ...prev.filter((m) => !m.isTemp),
        { role: 'agent', text: `❌ Voice error: ${errDetail}`, products: [] },
      ]);
    } finally {
      setIsLoading(false);
    }
  };
  // ─────────────────────────────────────────────────────────────────────────

  const quickQueries = [
    "Best electronics under 500",
    "Popular winter products",
    "Show me trending items",
    "Cheap apparel with good ratings"
  ];

  const handleSendMessage = async (message) => {
    if (!message.trim()) return;

    // Add user message
    const userMessage = { role: 'user', text: message, products: [] };
    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    try {
      const response = await axios.post('/api/chat', {
        message: message,
        conversation_history: messages.map(m => ({ role: m.role, content: m.text }))
      });

      const agentMessage = {
        role: 'agent',
        text: response.data.response,
        products: response.data.products || [],
        metadata: response.data.metadata
      };

      setMessages(prev => [...prev, agentMessage]);
    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage = {
        role: 'agent',
        text: '❌ Sorry, I encountered an error. Please try again.',
        products: []
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    handleSendMessage(inputValue);
  };

  const handleQuickQuery = (query) => {
    handleSendMessage(query);
  };

  const formatPrice = (price) => {
    return `$${parseFloat(price).toFixed(2)}`;
  };

  return (
    <div className="customer-chat">
      <div className="chat-header">
        💬 Chat with AI Assistant
        {detectedLanguage && (
          <span className="language-badge">
            🌐 {detectedLanguage.name}
            {detectedLanguage.wasTranslated && ' → English'}
          </span>
        )}
      </div>

      <div className="chat-messages">
        {messages.map((message, index) => (
          <div key={index} className={`message ${message.role}`}>
            <div className="message-text">
              {/* Voice message: show original + translated */}
              {message.isVoice && message.translatedText && (
                <div className="voice-translation">
                  <span className="voice-icon">🎤</span>
                  <span className="original-text">{message.text}</span>
                  <div className="translated-hint">
                    Translated to English: <em>"{message.translatedText}"</em>
                  </div>
                </div>
              )}
              {message.isVoice && !message.translatedText && (
                <span><span className="voice-icon">🎤</span> {message.text}</span>
              )}
              {!message.isVoice && message.text.split('\n').map((line, i) => (
                <React.Fragment key={i}>{line}<br /></React.Fragment>
              ))}
            </div>

            {message.products && message.products.length > 0 && (
              <div className="products-grid">
                {message.products.map((product, idx) => (
                  <div key={idx} className="product-card">
                    <h4 title={product.product_name}>{product.product_name}</h4>
                    <div className="price">{formatPrice(product.price)}</div>
                    <div className="details">
                      <div><strong>Product ID:</strong> {product.product_id}</div>
                      <div><strong>Category:</strong> {product.category}</div>
                      <div><strong>Location:</strong> {product.location || 'Various Locations'}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}

        {isLoading && !messages.some((m) => m.isTemp) && (
          <div className="message agent">
            <div className="message-text">🤔 Searching for products...</div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Voice error banner */}
      {voiceError && (
        <div className="voice-error-banner">
          ⚠️ {voiceError}
          <button onClick={() => setVoiceError(null)}>✕</button>
        </div>
      )}

      <div className="chat-input-container">
        <form onSubmit={handleSubmit} className="chat-input-form">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={isRecording ? '🔴 Recording... click stop when done' : 'Ask me about products... or press 🎤 to speak'}
            disabled={isLoading || isRecording}
          />

          {/* Mic button */}
          <button
            type="button"
            className={`mic-btn ${isRecording ? 'recording' : ''}`}
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isLoading}
            title={isRecording ? 'Stop recording' : 'Speak in any language'}
          >
            {isRecording ? '⏹' : '🎤'}
          </button>

          <button type="submit" disabled={isLoading || isRecording || !inputValue.trim()}>
            Send
          </button>
        </form>

        {isRecording && (
          <div className="recording-indicator">
            <span className="recording-dot" />
            Recording... Speak now — Hindi, Tamil, Telugu, Bengali, or any supported language
          </div>
        )}

        <div className="quick-queries">
          {quickQueries.map((query, index) => (
            <button
              key={index}
              className="quick-query-btn"
              onClick={() => handleQuickQuery(query)}
              disabled={isLoading || isRecording}
            >
              {query}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default CustomerChat;
