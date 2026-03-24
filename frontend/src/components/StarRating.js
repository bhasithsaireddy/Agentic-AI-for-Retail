import React from 'react';

export default function StarRating({ rating = 0, showCount = false, count = 0, size = 'md' }) {
  const full = Math.floor(rating);
  const hasHalf = rating - full >= 0.3;
  const starSize = size === 'sm' ? 12 : size === 'lg' ? 18 : 14;

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
      <div style={{ display: 'flex', gap: 1 }}>
        {[1, 2, 3, 4, 5].map(i => (
          <svg
            key={i}
            width={starSize}
            height={starSize}
            viewBox="0 0 24 24"
            fill={i <= full ? '#ff9f00' : i === full + 1 && hasHalf ? 'url(#half)' : '#e0e0e0'}
          >
            {i === full + 1 && hasHalf && (
              <defs>
                <linearGradient id="half" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="50%" stopColor="#ff9f00"/>
                  <stop offset="50%" stopColor="#e0e0e0"/>
                </linearGradient>
              </defs>
            )}
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
          </svg>
        ))}
      </div>
      {rating > 0 && (
        <span style={{ fontSize: size === 'sm' ? 11 : 13, fontWeight: 600, color: '#ff9f00' }}>
          {rating.toFixed(1)}
        </span>
      )}
      {showCount && count > 0 && (
        <span style={{ fontSize: size === 'sm' ? 11 : 12, color: '#878787' }}>
          ({count.toLocaleString('en-IN')})
        </span>
      )}
    </div>
  );
}
