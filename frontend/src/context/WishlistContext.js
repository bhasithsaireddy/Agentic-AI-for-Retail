import React, { createContext, useContext, useReducer, useEffect } from 'react';

const WishlistContext = createContext();

const wishlistReducer = (state, action) => {
  switch (action.type) {
    case 'ADD_TO_WISHLIST': {
      if (state.items.find(i => i.asin === action.payload.asin)) return state;
      return { ...state, items: [...state.items, action.payload] };
    }
    case 'REMOVE_FROM_WISHLIST':
      return { ...state, items: state.items.filter(i => i.asin !== action.payload) };
    case 'CLEAR_WISHLIST':
      return { ...state, items: [] };
    default:
      return state;
  }
};

const loadWishlist = () => {
  try {
    const saved = localStorage.getItem('smartcart_wishlist');
    return saved ? JSON.parse(saved) : { items: [] };
  } catch {
    return { items: [] };
  }
};

export const WishlistProvider = ({ children }) => {
  const [state, dispatch] = useReducer(wishlistReducer, null, loadWishlist);

  useEffect(() => {
    localStorage.setItem('smartcart_wishlist', JSON.stringify(state));
  }, [state]);

  const addToWishlist = (product) => dispatch({ type: 'ADD_TO_WISHLIST', payload: product });
  const removeFromWishlist = (asin) => dispatch({ type: 'REMOVE_FROM_WISHLIST', payload: asin });
  const clearWishlist = () => dispatch({ type: 'CLEAR_WISHLIST' });
  const isInWishlist = (asin) => state.items.some(i => i.asin === asin);
  const totalWishlist = state.items.length;

  return (
    <WishlistContext.Provider
      value={{ wishlist: state, addToWishlist, removeFromWishlist, clearWishlist, isInWishlist, totalWishlist }}
    >
      {children}
    </WishlistContext.Provider>
  );
};

export const useWishlist = () => {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
};
