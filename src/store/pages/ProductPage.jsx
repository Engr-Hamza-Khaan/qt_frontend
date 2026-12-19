import { useState, useMemo, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ShoppingCart, ChevronLeft, Check, Minus, Plus, Heart,
  Sparkles, Layers, Box, Cpu, HardDrive, Palette, Award, AlertTriangle,
  Zap, ListFilter, CheckCircle2, Info, Sliders, Building2, Play, Film, MessageCircle
} from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { storeApi } from '../api';
import { getWhatsAppUrl } from '../config/contact';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { getMediaUrl } from '../utils';
import { formatCurrency } from '../../utils/formatters';
import LoadingSpinner from '../../components/ui/LoadingSpinner';

// Helper to extract or convert YouTube URLs & iframe codes into playable embed links
function getYouTubeEmbedUrl(urlOrCode, fallbackTitle = '') {
  if (!urlOrCode) {
    // Provide nice realistic playable trailer fallbacks for demo items if none is configured
    const lower = (fallbackTitle || '').toLowerCase();
    if (lower.includes('god of war')) return 'https://www.youtube-nocookie.com/embed/EE-4GvjKcfs';
    if (lower.includes('spider') || lower.includes('spiderman')) return 'https://www.youtube-nocookie.com/embed/bgqGdIoa52s';
    if (lower.includes('ps5') || lower.includes('playstation')) return 'https://www.youtube-nocookie.com/embed/RkC0l4iekYo';
    return null;
  }

  // If iframe string was pasted, extract src
  const srcMatch = urlOrCode.match(/src=["']([^"']+)["']/);
  if (srcMatch) return srcMatch[1];

  // Standard YouTube url regex (supports watch?v=, youtu.be, shorts, embed)
  const regExp = /^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=|shorts\/)([^#&?]*).*/;
  const match = urlOrCode.match(regExp);
  if (match && match[2].length >= 11) {
    const videoId = match[2].substring(0, 11);
    return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`;
  }

  if (typeof urlOrCode === 'string' && (urlOrCode.includes('youtube.com') || urlOrCode.includes('youtu.be') || urlOrCode.startsWith('http'))) {
    return urlOrCode;
  }

  return null;
}

function normalizeUsedConsoleAd(ad) {
  if (!ad) return null;
  const mediaUrls = Array.isArray(ad.mediaUrls) ? ad.mediaUrls : [];
  const priceNum = ad.price ? Number(ad.price) : 0;

  return {
    id: ad.id,
    title: ad.productName,
    description: ad.description,
    condition: ad.condition || 'Used',
    modelNumber: ad.modelNumber,
    embedMedia: ad.embedMedia,
    price: priceNum,
    isUsedConsoleAd: true,
    daysRemaining: ad.daysRemaining,
    accessoriesIncluded: ad.accessoriesIncluded,
    category: {
      name: 'Used Consoles',
      slug: 'consoles',
      platform: ad.platform || 'Hardware',
    },
    attributes: {
      platform: ad.platform || 'Console',
      brand: ad.brand || 'Sony',
      edition: ad.edition || ad.variant || 'Standard Edition',
      variant: ad.variant || ad.edition || 'Standard',
      storage: ad.storage || null,
      color: ad.color || null,
      placement: ad.placement || 'Horizontal',
      series: ad.modelNumber || ad.platform || 'Console',
    },
    media: mediaUrls.map((url, idx) => ({
      id: `${ad.id}-media-${idx}`,
      url,
      type: 'Image',
      isFeatured: idx === 0,
      orderIndex: idx,
    })),
    variations: [
      {
        id: `used_ad_${ad.id}`,
        sku: `AD-${(ad.id || '').slice(0, 8).toUpperCase()}`,
        platform: ad.platform || 'Console',
        condition: ad.condition || 'Used',
        storage: ad.storage || null,
        color: ad.color || null,
        edition: ad.edition || ad.variant || null,
        brand: ad.brand || 'Sony',
        modelNumber: ad.modelNumber || null,
        placement: ad.placement || 'Horizontal',
        price: priceNum,
        stockQuantity: 1,
        lowStockThreshold: 1,
        isActive: true,
      },
    ],
  };
}

function ProductPage({ isUsedConsole = false }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addItem, setIsOpen } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { data, loading, error } = useFetch(
    () => (isUsedConsole ? storeApi.getUsedConsoleAd(id) : storeApi.getProduct(id)),
    [id, isUsedConsole]
  );

  const [selectedVariation, setSelectedVariation] = useState(null);
  const [selectedPlatform, setSelectedPlatform] = useState('');
  const [selectedCondition, setSelectedCondition] = useState('');
  const [selectedStorage, setSelectedStorage] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedEdition, setSelectedEdition] = useState('');
  const [selectedBundle, setSelectedBundle] = useState('');
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  // Reset selections when navigating between products / used console ads
  useEffect(() => {
    setSelectedVariation(null);
    setSelectedPlatform('');
    setSelectedCondition('');
    setSelectedStorage('');
    setSelectedColor('');
    setSelectedEdition('');
    setSelectedBundle('');
    setActiveImageIndex(0);
    setQuantity(1);
    setAdded(false);
  }, [id, isUsedConsole]);

  const product = useMemo(
    () => (isUsedConsole ? normalizeUsedConsoleAd(data?.data) : data?.data),
    [data, isUsedConsole]
  );
  const rawVariations = useMemo(() => product?.variations || [], [product]);

  // Extract distinct platforms and conditions
  const platforms = useMemo(() => {
    const fromVars = [...new Set(rawVariations.map((v) => v.platform).filter(Boolean))];
    if (fromVars.length > 0) return fromVars;
    if (product?.attributes?.platform) return [product.attributes.platform];
    return ['PS4', 'PS5', 'NINTENDO'];
  }, [rawVariations, product]);

  const conditions = useMemo(() => {
    const fromVars = [...new Set(rawVariations.map((v) => v.condition).filter(Boolean))];
    if (fromVars.length > 0) return fromVars;
    if (product?.condition) return [product.condition];
    return ['New', 'Used'];
  }, [rawVariations, product]);

  // Initialize selected variation on load
  useEffect(() => {
    if (rawVariations.length > 0 && !selectedVariation) {
      const inStockVar = rawVariations.find((v) => v.stockQuantity > 0) || rawVariations[0];
      setSelectedVariation(inStockVar);
      setSelectedPlatform(inStockVar.platform || platforms[0] || 'PS5');
      setSelectedCondition(inStockVar.condition || product?.condition || 'New');
      setSelectedStorage(inStockVar.storage || '');
      setSelectedColor(inStockVar.color || '');
      setSelectedEdition(inStockVar.edition || '');
      setSelectedBundle(inStockVar.bundle || '');
    } else if (product && !selectedPlatform) {
      setSelectedPlatform(product.attributes?.platform || platforms[0] || 'PS5');
      setSelectedCondition(product.condition || 'New');
    }
  }, [rawVariations, product, platforms]);

  useEffect(() => {
    if (selectedVariation?.imageUrl) {
      setActiveImageIndex(0);
    }
  }, [selectedVariation]);

  const activeVar = selectedVariation || rawVariations[0] || null;
  const activePrice = isUsedConsole
    ? Number(product?.price || activeVar?.price || 0)
    : (activeVar?.price ? Number(activeVar.price) : Number(product?.price || 10000));
  const hasPrice = !isUsedConsole || activePrice > 0;
  const inStock = activeVar ? (activeVar.stockQuantity > 0) : true;
  const isLowStock = inStock && activeVar?.stockQuantity !== undefined && activeVar.stockQuantity <= (activeVar.lowStockThreshold || 5);
  const favorited = isInWishlist(product?.id);

  // Determine category type for dynamic attribute switching (Games vs Consoles vs Others)
  const isConsole = useMemo(() => {
    const catName = (product?.category?.name || '').toLowerCase();
    const catSlug = (product?.category?.slug || '').toLowerCase();
    const title = (product?.title || '').toLowerCase();
    return (
      catName.includes('console') ||
      catSlug.includes('console') ||
      catName.includes('hardware') ||
      title.includes('playstation 5') ||
      title.includes('xbox series') ||
      title.includes('nintendo switch')
    );
  }, [product]);

  const isGame = useMemo(() => {
    const catName = (product?.category?.name || '').toLowerCase();
    const catSlug = (product?.category?.slug || '').toLowerCase();
    return (
      catName.includes('game') ||
      catSlug.includes('game') ||
      product?.category?.platform?.toLowerCase() === 'software' ||
      !isConsole
    );
  }, [product, isConsole]);

  // Dynamic 4 Meta Attributes according to PDF Guidelines:
  // "Ye Product Page Games Ke Hisab Se Bana Howa Ha. Suppose Agr Console Add Krte Hain Tou Ye Option/description Change Hojygi
  // Example. Console Add Krne Ke Baad Edition Ajyega Genre Ki Jagah And Developer Ki Jagah Brand Ajye Same Story Hours Ki Jagah Series Ajye"
  const metaAttributes = useMemo(() => {
    if (!product) return [];

    if (isConsole) {
      const attrs = [
        {
          label: 'Edition',
          value: activeVar?.edition || activeVar?.attributes?.variant || product.attributes?.variant || product.attributes?.edition || 'Standard Edition'
        },
        {
          label: 'Brand',
          value: activeVar?.brand || product.attributes?.brand || 'Sony'
        },
        {
          label: 'Series',
          value: activeVar?.modelNumber || product.modelNumber || product.attributes?.series || 'PlayStation 5 Series'
        },
        {
          label: 'Placement',
          value: activeVar?.placement || product.attributes?.placement || 'Horizontal / Vertical'
        }
      ];
      if (isUsedConsole) {
        if (product.attributes?.storage) {
          attrs.push({ label: 'Storage', value: product.attributes.storage });
        }
        if (product.attributes?.color) {
          attrs.push({ label: 'Color', value: product.attributes.color });
        }
        if (product.accessoriesIncluded) {
          attrs.push({ label: 'Accessories', value: product.accessoriesIncluded });
        }
      }
      return attrs;
    }

    // Default for Games
    return [
      {
        label: 'Genre',
        value: (Array.isArray(activeVar?.genres) && activeVar.genres.length > 0 ? activeVar.genres.join('/') : null) || product.attributes?.genre || product.specifications?.genre || 'Action-Adventure'
      },
      {
        label: 'Story Hours',
        value: (() => {
          const raw = activeVar?.storyHours || product.attributes?.storyHours || product.specifications?.storyHours || product.attributes?.playtime;
          if (!raw) return '18 Hours';
          return String(raw).toLowerCase().includes('hour') ? String(raw) : `${raw} Hours`;
        })()
      },
      {
        label: 'Developer',
        value: activeVar?.developer || product.attributes?.developer || product.attributes?.brand || product.specifications?.developer || 'IO Interactive'
      },
      {
        label: 'Region',
        value: activeVar?.region || product?.attributes?.region || product?.specifications?.region || 'USA (Canada)'
      }
    ];
  }, [product, activeVar, isConsole]);

  // Media gallery list with variation image prioritization
  const displayImages = useMemo(() => {
    const list = [];
    if (activeVar?.imageUrl) {
      const varImg = getMediaUrl(activeVar.imageUrl);
      if (varImg) list.push(varImg);
    }
    const mediaList = product?.media && product.media.length > 0 ? product.media : [];
    mediaList.forEach((m) => {
      const u = getMediaUrl(m.url);
      if (u && !list.includes(u)) list.push(u);
    });
    if (list.length === 0) list.push('/SLim.png');
    return list;
  }, [product, activeVar]);

  // Find best variation matching target filters
  const findMatchingVariation = (target, changedDimension = null) => {
    if (!rawVariations || rawVariations.length === 0) return null;
    let bestMatch = null;
    let bestScore = -Infinity;

    for (const v of rawVariations) {
      let score = 0;
      if (changedDimension && target[changedDimension]) {
        const targetVal = String(target[changedDimension]).trim().toLowerCase();
        const vVal = v[changedDimension] ? String(v[changedDimension]).trim().toLowerCase() : '';
        if (vVal === targetVal) score += 1000;
        else score -= 500;
      }

      const dimensions = ['platform', 'condition', 'storage', 'color', 'edition', 'bundle'];
      for (const dim of dimensions) {
        if (target[dim]) {
          const targetVal = String(target[dim]).trim().toLowerCase();
          const vVal = v[dim] ? String(v[dim]).trim().toLowerCase() : '';
          if (vVal === targetVal) score += 100;
          else if (!vVal) score += 10;
          else score -= 5;
        }
      }

      if (v.stockQuantity > 0) score += 50;

      if (score > bestScore) {
        bestScore = score;
        bestMatch = v;
      }
    }

    return bestMatch || rawVariations[0];
  };

  const handleSelectDimension = (dimension, value) => {
    const updated = {
      platform: dimension === 'platform' ? value : selectedPlatform,
      condition: dimension === 'condition' ? value : selectedCondition,
      storage: selectedStorage,
      color: selectedColor,
      edition: selectedEdition,
      bundle: selectedBundle,
    };

    if (dimension === 'platform') setSelectedPlatform(value);
    if (dimension === 'condition') setSelectedCondition(value);

    const match = findMatchingVariation(updated, dimension);
    if (match) {
      setSelectedVariation(match);
      setSelectedPlatform(match.platform || (dimension === 'platform' ? value : ''));
      setSelectedCondition(match.condition || (dimension === 'condition' ? value : ''));
      setQuantity(1);
    }
  };

  const handleAddToCart = () => {
    if (!activeVar || !inStock) return;
    addItem(product, activeVar, quantity);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleQuickBuy = () => {
    if (!activeVar || !inStock) return;
    addItem(product, activeVar, quantity);
    setIsOpen(false);
    navigate('/checkout');
  };

  const currentImage = displayImages[activeImageIndex] || displayImages[0] || '/SLim.png';

  // Playable video trailer embed
  const trailerEmbedUrl = getYouTubeEmbedUrl(
    product?.embedMedia ||
    product?.attributes?.embedMedia ||
    product?.media?.find((m) => m.type === 'Video' || m.type === 'Trailer')?.url,
    isUsedConsole ? '' : product?.title
  );

  if (loading) return <LoadingSpinner size="lg" className="min-h-[60vh]" />;
  if (error || !product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center">
        <p className="text-gray-400">{error || 'Product not found'}</p>
        <Link to="/shop" className="text-blue-400 hover:underline text-sm mt-4 inline-block">Back to Shop</Link>
      </div>
    );
  }


  return (
    <div className="min-h-screen text-slate-100 font-sans pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 md:py-8 space-y-8">
        
        {/* ========================================================================= */}
        {/* BREADCRUMB NAVIGATION (Matching PDF Top Row) */}
        {/* ========================================================================= */}
        <div className="flex items-center justify-between text-xs sm:text-sm text-slate-400 border-b border-blue-500/20 pb-3">
          <Link
            to={isUsedConsole ? '/shop?categorySlug=consoles&used=true' : '/shop'}
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition font-medium group"
          >
            <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>{isUsedConsole ? 'Back to Used Consoles' : 'Back to Shop'}</span>
          </Link>
          <div className="flex items-center gap-1.5 truncate max-w-[65%] text-[11px] sm:text-xs">
            <span>Home</span>
            <span>/</span>
            <span>{product.category?.name || 'Games'}</span>
            <span>/</span>
            <span className="text-slate-200 font-semibold truncate">{product.title}</span>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MAIN PRODUCT HERO SECTION */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* LEFT AREA: 1:1 Main Image + Bottom Thumbnails */}
          <div className="lg:col-span-6 space-y-4">
            {/* Main Product Image (1:1 Ratio) */}
            <div className="aspect-square w-full rounded-3xl overflow-hidden border border-blue-500/25 bg-[#081035]/85 shadow-[0_8px_32px_rgba(0,0,0,0.5)] backdrop-blur-md relative group flex items-center justify-center p-4">
              <img
                src={currentImage}
                alt={product.title}
                onError={(e) => {
                  if (!e.currentTarget.dataset.fallbackApplied) {
                    e.currentTarget.dataset.fallbackApplied = '1';
                    e.currentTarget.src = '/SLim.png';
                  }
                }}
                className="w-full h-full object-contain rounded-2xl transition-transform duration-500 group-hover:scale-105"
              />

              {/* Overlaid Badges */}
              <div className="absolute top-4 left-4 flex flex-col gap-1.5 pointer-events-none">
                {selectedCondition && (
                  <span className={`px-2.5 py-1 text-[11px] font-extrabold rounded-lg uppercase tracking-wider backdrop-blur-md shadow-md ${
                    selectedCondition === 'New'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-amber-500 text-black'
                  }`}>
                    {selectedCondition}
                  </span>
                )}
              </div>
            </div>

            {/* Bottom Thumbnail Strip */}
            {displayImages.length > 1 && (
              <div className="flex items-center justify-center gap-2.5 sm:gap-3 overflow-x-auto py-1">
                {displayImages.map((imgUrl, idx) => {
                  const isActive = activeImageIndex === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImageIndex(idx)}
                      className={`aspect-square w-14 sm:w-16 rounded-2xl overflow-hidden shrink-0 border transition-all duration-200 p-1 bg-[#091442]/90 ${
                        isActive
                          ? 'border-blue-400 ring-2 ring-blue-400/50 shadow-[0_0_12px_rgba(59,130,246,0.5)] scale-105'
                          : 'border-blue-500/20 hover:border-blue-400/50 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={imgUrl}
                        alt={`Thumbnail ${idx + 1}`}
                        className="w-full h-full object-cover rounded-xl"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT AREA: Title, Price, Dynamic Meta Specs, Selectors & Actions */}
          <div className="lg:col-span-6 space-y-6">
            
            {/* Title & Price Header */}
            <div>
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight mb-2">
                {product.title}
              </h1>
              <div className="flex items-baseline gap-3">
                <p className="text-3xl sm:text-4xl font-extrabold text-white font-poppins tracking-tight">
                  {hasPrice ? formatCurrency(activePrice) : 'Contact for Price'}
                </p>
              </div>
            </div>

            {/* Dynamic Meta Specifications (Category-Aware: Games vs Consoles) */}
            <div className="space-y-1.5 text-xs sm:text-sm text-slate-300 py-2 border-y border-blue-500/20">
              {metaAttributes.map((attr) => (
                <p key={attr.label} className="flex items-center gap-1.5">
                  <span className="text-slate-400 font-medium w-28 shrink-0">{attr.label}:</span>
                  <span className="font-semibold text-white truncate">{attr.value}</span>
                </p>
              ))}
            </div>

            {/* Platform Selector Buttons (Pill format matching PDF: [PS4] [PS5] [NINTENDO]) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                Platform
              </label>
              <div className="flex flex-wrap gap-2.5">
                {platforms.map((plat) => {
                  const isSelected = selectedPlatform.toLowerCase() === plat.toLowerCase();
                  return (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => handleSelectDimension('platform', plat)}
                      className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold uppercase transition-all duration-200 border ${
                        isSelected
                          ? 'bg-white text-slate-950 border-white shadow-[0_0_15px_rgba(255,255,255,0.45)] scale-105'
                          : 'bg-[#091442]/80 text-slate-200 border-blue-500/20 hover:border-blue-400/60 hover:text-white hover:bg-[#0e1d5e]'
                      }`}
                    >
                      {plat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Condition Selector Buttons (Pill format matching PDF: [New] [Used]) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                Condition
              </label>
              <div className="flex flex-wrap gap-2.5">
                {conditions.map((cond) => {
                  const isSelected = selectedCondition.toLowerCase() === cond.toLowerCase();
                  return (
                    <button
                      key={cond}
                      type="button"
                      onClick={() => handleSelectDimension('condition', cond)}
                      className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 border ${
                        isSelected
                          ? 'bg-white text-slate-950 border-white shadow-[0_0_15px_rgba(255,255,255,0.45)] scale-105'
                          : 'bg-[#091442]/80 text-slate-200 border-blue-500/20 hover:border-blue-400/60 hover:text-white hover:bg-[#0e1d5e]'
                      }`}
                    >
                      {cond}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity Selector & Live Sub Total Calculation (normal catalog products only) */}
            {!isUsedConsole && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-white">Quantity:</span>
                  <div className="inline-flex items-center gap-2 bg-[#091442]/90 border border-blue-500/25 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setQuantity(Math.max(1, quantity - 1))}
                      className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-extrabold w-8 text-center text-sm text-white font-poppins">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => setQuantity(quantity + 1)}
                      className="p-1 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Sub Total (Prominently displayed as shown in PDF & requested: "ye bara hoga jese UI mein diya howa ha") */}
                <div className="pt-1">
                  <p className="text-lg sm:text-xl font-bold text-slate-200 flex items-baseline gap-2">
                    <span>Sub Total:</span>
                    <span className="text-2xl sm:text-3xl font-extrabold text-white font-poppins tracking-tight">
                      {formatCurrency(activePrice * quantity)}
                    </span>
                  </p>
                </div>
              </div>
            )}

            {/* Primary Action Buttons */}
            <div className="flex items-center gap-3 pt-2">
              {isUsedConsole ? (
                <a
                  href={getWhatsAppUrl(`Hi, I want to buy the used console ad #AD-${(product.id || '').slice(0, 8).toUpperCase()} "${product.title}"${hasPrice ? ` priced at ${formatCurrency(activePrice)}` : ''}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-3 px-6 rounded-xl font-extrabold text-sm text-white bg-blue-600 hover:bg-blue-500 active:scale-95 shadow-[0_0_20px_rgba(37,99,235,0.4)] transition-all duration-200 flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  Buy Now
                </a>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleQuickBuy}
                    disabled={!inStock}
                    className="flex-1 py-3 px-6 rounded-xl font-extrabold text-sm text-white bg-blue-600 hover:bg-blue-500 active:scale-95 shadow-[0_0_20px_rgba(37,99,235,0.4)] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Buy Now
                  </button>

                  <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={!inStock}
                    className={`flex-1 py-3 px-5 rounded-xl font-extrabold text-sm border flex items-center justify-center gap-2 transition-all duration-200 active:scale-95 ${
                      added
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-[#0f1d4d] border-blue-500/40 text-blue-300 hover:border-blue-400 hover:text-white hover:bg-blue-900/40 shadow-[0_0_15px_rgba(59,130,246,0.2)]'
                    }`}
                  >
                    {added ? (
                      <><Check className="w-4 h-4" /> Added!</>
                    ) : (
                      <><ShoppingCart className="w-4 h-4" /> Add to Cart</>
                    )}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => toggleWishlist(product)}
                className={`p-3 rounded-xl border transition-all duration-200 shrink-0 ${
                  favorited
                    ? 'bg-rose-500/20 border-rose-500/60 text-rose-400 shadow-[0_0_15px_rgba(244,63,94,0.3)]'
                    : 'bg-[#091442]/90 border-blue-500/25 text-slate-400 hover:text-rose-400 hover:border-rose-500/50'
                }`}
                title={favorited ? 'Remove from Wishlist' : 'Add to Wishlist'}
                aria-label="Wishlist"
              >
                <Heart className={`w-5 h-5 ${favorited ? 'fill-rose-500 text-rose-500' : ''}`} />
              </button>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* CASH ON DELIVERY (COD) ADVANCE NOTICE BOX */}
        {/* PDF Rule: "Ye Message Sab Products mein ayega just console mein 100% advance ayega." */}
        {/* ========================================================================= */}
        <div className="rounded-2xl bg-red-950/25 border border-red-500/40 p-4 sm:p-5 relative overflow-hidden shadow-[0_0_25px_rgba(239,68,68,0.12)]">
          <div className="flex items-start gap-3.5">
            <div className="p-1.5 rounded-xl bg-red-500/20 text-red-400 shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5 text-red-400" />
            </div>
            <div className="space-y-1 text-xs sm:text-sm">
              <h4 className="font-bold text-red-400 text-sm sm:text-base">
                {isConsole
                  ? 'Important Notice for Console Orders:'
                  : 'Important Notice for Cash on Delivery Orders:'}
              </h4>
              <p className="text-slate-200 leading-relaxed">
                {isConsole
                  ? 'The customer must pay 100% in advance before the console is shipped. Cash on Delivery (COD) is not available for consoles.'
                  : 'The customer must pay Rs. 500/- in advance before the product is shipped. The remaining product price will be collected via Cash on Delivery (COD).'}
              </p>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* PRODUCT DESCRIPTION SECTION WITH PLAYABLE TRAILER & FULL TEXT */}
        {/* PDF Rule: "Youtube se Embed Code ayega... ayse playable trailer show hona chayei. Description ayse ayegi after trailer ki" */}
        {/* ========================================================================= */}
        <div className="space-y-6 pt-6 border-t border-blue-500/20">
          <div className="flex items-center gap-2">
            <Info className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg sm:text-xl font-bold text-white tracking-wide">
              Product Description
            </h2>
          </div>

          {/* Embedded Playable YouTube Video Trailer */}
          {trailerEmbedUrl && (
            <div className="w-full max-w-4xl mx-auto rounded-3xl overflow-hidden border border-blue-500/30 bg-black/90 shadow-[0_8px_32px_rgba(0,0,0,0.6)] aspect-video relative group">
              <iframe
                src={trailerEmbedUrl}
                title={`${product.title} Trailer`}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          )}

          {/* Full Detailed Description following the trailer */}
          <div className="text-sm sm:text-base leading-relaxed text-slate-300 space-y-4">
            {product.description ? (
              <p className="whitespace-pre-line leading-relaxed">{product.description}</p>
            ) : (
              <p>
                From Santa Monica Studio comes the critically acclaimed journey. Fimbulwinter is well underway. Kratos and Atreus must journey to each of the Nine Realms in search of answers as Asgardian forces prepare for a prophesied battle that will end the world. Along the way they will explore stunning, mythical landscapes, and face fearsome enemies in the form of Norse gods and monsters. The threat of Ragnarök grows ever closer. Kratos and Atreus must choose between their own safety and the safety of the realms.
              </p>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

export default ProductPage;
