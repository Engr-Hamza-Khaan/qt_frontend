import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useWishlist } from '../context/WishlistContext';
import { useCart } from '../context/CartContext';
import {
  getProductImage,
  getLowestPrice,
  getTotalStock,
  getProductPlatforms,
  formatPlatformLabel,
  getProductConditionTag,
} from '../utils';
import { formatCurrency } from '../../utils/formatters';

export function MarqueeTitle({ text, className = '' }) {
  const containerRef = useRef(null);
  const textRef = useRef(null);
  const [overflowing, setOverflowing] = useState(false);
  const [duration, setDuration] = useState(8);

  useEffect(() => {
    const checkOverflow = () => {
      const container = containerRef.current;
      const measure = textRef.current;
      if (!container || !measure) return;
      const isOverflow = measure.scrollWidth > container.clientWidth + 2;
      setOverflowing(isOverflow);
      if (isOverflow) {
        // ~45px/sec comfortable reading speed
        setDuration(Math.max(6, Number(((measure.scrollWidth + 32) / 45).toFixed(2))));
      }
    };

    checkOverflow();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(checkOverflow) : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);
    window.addEventListener('resize', checkOverflow);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', checkOverflow);
    };
  }, [text]);

  return (
    <div ref={containerRef} className={`qt-marquee ${className}`} title={text}>
      {/* Hidden measurement span so width stays accurate whether sliding or static */}
      <span
        ref={textRef}
        aria-hidden="true"
        className="whitespace-nowrap inline-block absolute opacity-0 pointer-events-none"
      >
        {text}
      </span>

      {overflowing ? (
        <div
          className="qt-marquee__track whitespace-nowrap"
          style={{ '--qt-marquee-duration': `${duration}s` }}
        >
          <span>{text}</span>
          <span aria-hidden="true">{text}</span>
        </div>
      ) : (
        <span className="block w-full text-center whitespace-nowrap">{text}</span>
      )}
    </div>
  );
}


function ProductCard({ product }) {
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const image = getProductImage(product);
  useEffect(() => {
    setImgError(false);
  }, [image]);
  const price = getLowestPrice(product);
  const inStock = getTotalStock(product) > 0;
  const platforms = getProductPlatforms(product);
  const conditionTag = getProductConditionTag(product);
  const favorited = isInWishlist(product?.id);

  const handleWishlistClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product);
  };

  const getDefaultVariation = () => {
    return (
      product?.variations?.find((v) => (v.stockQuantity || 0) > 0) ||
      product?.variations?.[0] || {
        id: `var_${product?.id}`,
        sku: `SKU-${product?.id}`,
        price: price || 0,
        stockQuantity: 10,
        condition: product?.condition || 'New',
        platform: product?.attributes?.platform || null,
      }
    );
  };

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inStock) return;
    const variation = getDefaultVariation();
    addItem(product, variation, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  const conditionLabel = conditionTag?.label === 'OLD' ? 'USED' : conditionTag?.label;
  const conditionClass = conditionLabel === 'USED' ? 'bg-[#E39A4B] text-white' : 'bg-[#1FAF7E] text-white';
  const platformClass = (label) => {
    switch (label) {
      case 'PS5': return 'bg-white text-[#0a0f5c]';
      case 'PS4': return 'bg-[#0EA5E9] text-white';
      case 'N/S':
      case 'NINTENDO':
      case 'SWITCH': return 'bg-[#E8353B] text-white';
      case 'XBOX':
      case 'XBOX ONE': return 'bg-[#107C41] text-white';
      default: return 'bg-[#0a0f5c] text-white';
    }
  };
  const platformText = (label) => (label === 'NINTENDO' || label === 'SWITCH' ? 'N/S' : label);

  return (
    <Link
      to={`/product/${product.id}`}
      className="store-game-card"
    >
      <div className="store-game-card__media">
        {image && !imgError ? (
          <img
            src={image}
            alt={product.title}
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-full object-contain block"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-500 text-sm bg-[#0a0f5c]">
            No Image
          </div>
        )}

        {/* Badges: condition on top, platforms stacked on the right */}
        <div className="absolute top-2.5 right-2.5 z-30 flex flex-col items-end gap-1.5 pointer-events-none">
          {conditionLabel && (
            <span className={`px-2 sm:px-3 py-0.5 sm:py-1 text-[10px] sm:text-xs font-black rounded-lg uppercase shadow-md ${conditionClass}`}>
              {conditionLabel}
            </span>
          )}
          {platforms.map((platform) => {
            const label = formatPlatformLabel(platform);
            if (!label) return null;
            return (
              <span
                key={platform}
                className={`min-w-[2.5rem] sm:min-w-[3rem] text-center px-2 sm:px-3 py-0.5 sm:py-1 text-[10px] sm:text-xs font-black rounded-lg uppercase shadow-md ${platformClass(label)}`}
              >
                {platformText(label)}
              </span>
            );
          })}
        </div>

        {(product.isFlashSale || product.isSale) && (
          <span className="absolute top-2.5 left-2.5 z-30 px-2.5 py-1 bg-red-600 text-white text-[10px] sm:text-[11px] font-black rounded-lg uppercase shadow-lg">
            Sale
          </span>
        )}

        {!inStock && (
          <div className="absolute inset-0 z-20 bg-[#08050f]/70 flex items-center justify-center">
            <span className="px-3 py-1 bg-gray-900 text-white text-xs font-semibold rounded-full border border-white/10">
              Out of Stock
            </span>
          </div>
        )}
      </div>

      <div className="store-game-card__body">
        <h3 className="w-full text-sm sm:text-base font-extrabold text-[#0a0f5c] leading-tight font-display">
          <MarqueeTitle text={product.title} />
        </h3>

        <div className="w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2">
          <span className="text-sm sm:text-xl font-black text-[#0a0f5c] font-display whitespace-nowrap text-center sm:text-left">
            {formatCurrency(price)}
          </span>

          <div className="flex items-center gap-2 sm:shrink-0">
            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!inStock}
              className={`flex-1 sm:flex-none px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold text-white whitespace-nowrap active:scale-95 disabled:opacity-50 ${
                added ? 'bg-emerald-500' : 'bg-[#E39A4B]'
              }`}
              title="Add to Cart"
            >
              {added ? 'Added' : 'Add to Cart'}
            </button>

            <button
              type="button"
              onClick={handleWishlistClick}
              className="text-red-500"
              aria-label={favorited ? 'Remove from wishlist' : 'Add to wishlist'}
              title={favorited ? 'Remove from wishlist' : 'Add to wishlist'}
            >
              <Heart className={`w-5 h-5 sm:w-6 sm:h-6 ${favorited ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>
      </div>
    </Link>
  );
}

export default ProductCard;
