import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle, Tag, ChevronLeft, ImagePlus, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { storeApi } from '../api';
import { formatCurrency } from '../../utils/formatters';
import { openTermsModal } from '../components/TermsModal';
import { BANK_DETAILS } from '../config/contact';

// ─── Delivery charge table ────────────────────────────────────────────────────
// Category slug that identifies consoles (adjust if your slug differs)
const CONSOLE_SLUGS = ['consoles', 'console'];

function getDeliveryCharge(cityZone, items) {
  const hasConsole = items.some((i) => CONSOLE_SLUGS.includes((i.categorySlug || '').toLowerCase()));
  if (hasConsole) {
    return cityZone === 'karachi' ? 500 : 2500;
  }
  // Games & Accessories
  return cityZone === 'karachi' ? 300 : 400;
}
// ─────────────────────────────────────────────────────────────────────────────

function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  const [success, setSuccess] = useState(null);

  const [guest, setGuest] = useState({ name: '', email: '', phoneNumber: '' });
  const [address, setAddress] = useState({
    street: '', city: '', state: '', postalCode: '', country: 'Pakistan',
    receiverName: '', receiverPhone: '',
  });
  const [cityZone, setCityZone] = useState('karachi');
  const [paymentMethod, setPaymentMethod] = useState('Cash on Delivery');
  const [paymentProofFile, setPaymentProofFile] = useState(null);
  const [paymentProofPreview, setPaymentProofPreview] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [discount, setDiscount] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);

  const cartItems = items.map((i) => ({ variationId: i.variationId, quantity: i.quantity }));
  const discountAmount = Number(discount?.discountAmount || 0);
  const deliveryCharge = items.length > 0 ? getDeliveryCharge(cityZone, items) : 0;
  const total = Math.max(0, subtotal - discountAmount + deliveryCharge);

  useEffect(() => {
    setDiscount(null);
    setCouponSuccess('');
  }, [items, subtotal]);

  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    setError('');
    setCouponSuccess('');
    try {
      const res = await storeApi.validateCoupon(couponCode.trim(), subtotal, cartItems);
      if (res.success) {
        setDiscount(res.data);
        setCouponSuccess(`Coupon "${res.data.code}" applied — you save ${formatCurrency(res.data.discountAmount)}`);
      }
    } catch (err) {
      setError(err.message);
      setDiscount(null);
    } finally {
      setCouponLoading(false);
    }
  };

  const handlePaymentProofChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file for payment proof.');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Payment proof image must be under 10MB.');
      e.target.value = '';
      return;
    }
    if (paymentProofPreview) URL.revokeObjectURL(paymentProofPreview);
    setPaymentProofFile(file);
    setPaymentProofPreview(URL.createObjectURL(file));
    setError('');
  };

  const handleRemovePaymentProof = () => {
    if (paymentProofPreview) URL.revokeObjectURL(paymentProofPreview);
    setPaymentProofFile(null);
    setPaymentProofPreview('');
  };

  useEffect(() => {
    return () => {
      if (paymentProofPreview) URL.revokeObjectURL(paymentProofPreview);
    };
  }, [paymentProofPreview]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!items.length) return;
    setLoading(true);
    setError('');

    try {
      let paymentProofUrl;
      if (paymentMethod === 'Bank Transfer' && paymentProofFile) {
        const formData = new FormData();
        formData.append('files', paymentProofFile);
        const uploadRes = await storeApi.uploadServiceFiles(formData);
        paymentProofUrl = uploadRes?.fileUrl || uploadRes?.fileUrls?.[0] || undefined;
      }

      const res = await storeApi.checkout({
        items: cartItems,
        guest: {
          name: guest.name,
          email: guest.email,
          phoneNumber: guest.phoneNumber,
        },
        shippingAddress: {
          ...address,
          receiverName: address.receiverName || guest.name,
          receiverPhone: address.receiverPhone || guest.phoneNumber,
        },
        paymentMethod,
        paymentProofUrl,
        customerNotes,
        couponCode: discount?.code || undefined,
        discountAmount: discountAmount || undefined,
        deliveryCharge,
      });

      if (res.success) {
        setSuccess(res.data);
        clearCart();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <CheckCircle className="w-16 h-16 text-[#60a5fa] mx-auto mb-4" />
        <h1 className="store-page-title mb-2">Order Placed!</h1>
        <p className="store-muted mb-2">Thank you for your purchase.</p>
        <p className="text-lg font-bold text-[#60a5fa] mb-1">Order #{success.orderNumber}</p>
        <p className="text-gray-400 mb-8">Total: {formatCurrency(success.totalAmount)}</p>
        <Link to="/shop" className="store-btn-primary">Continue Shopping</Link>
      </div>
    );
  }

  if (!items.length) {
    navigate('/cart');
    return null;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <Link to="/cart" className="inline-flex items-center gap-1 text-sm store-muted hover:text-[#60a5fa] mb-6 transition">
        <ChevronLeft className="w-4 h-4" /> Back to Cart
      </Link>

      <h1 className="store-page-title mb-8">Checkout</h1>

      {error && (
        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
          {error}
        </div>
      )}

      {couponSuccess && (
        <div className="mb-6 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm">
          {couponSuccess}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-3 space-y-6">
          <section className="p-4 sm:p-6 store-glass-panel">
            <h2 className="font-bold text-white mb-4 font-display">Contact Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input required className="store-input" placeholder="Full Name" value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} />
              <input required type="email" className="store-input" placeholder="Email" value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} />
              <input required className="store-input sm:col-span-2" placeholder="Phone (required)" value={guest.phoneNumber} onChange={(e) => setGuest({ ...guest, phoneNumber: e.target.value })} />
            </div>
          </section>

          <section className="p-4 sm:p-6 store-glass-panel">
            <h2 className="font-bold text-white mb-4 font-display">Shipping Address</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input required className="store-input sm:col-span-2" placeholder="Street Address" value={address.street} onChange={(e) => setAddress({ ...address, street: e.target.value })} />
              <input required className="store-input" placeholder="City" value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} />
              <input required className="store-input" placeholder="State" value={address.state} onChange={(e) => setAddress({ ...address, state: e.target.value })} />
              <input readOnly className="store-input" value="Pakistan" aria-label="Country" />
            </div>

            {/* ── Delivery Zone ─────────────────────────────── */}
            <div className="mt-5">
              <p className="text-sm font-semibold text-white mb-3">Delivery Zone</p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: 'karachi', label: 'Karachi', sub: 'Standard delivery' },
                  { value: 'out_of_city', label: 'Out of City', sub: 'Standard delivery' },
                ].map(({ value, label, sub }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setCityZone(value)}
                    className={`relative p-3 rounded-xl border text-left transition-all ${
                      cityZone === value
                        ? 'border-[#60a5fa] bg-[#60a5fa]/10 text-white'
                        : 'border-white/15 bg-white/5 text-gray-400 hover:border-white/30'
                    }`}
                  >
                    <span className="block font-semibold text-sm">{label}</span>
                    <span className="block text-[11px] mt-0.5 opacity-70">{sub}</span>
                    {cityZone === value && (
                      <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#60a5fa]" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="p-4 sm:p-6 store-glass-panel">
            <h2 className="font-bold text-white mb-4 font-display">Payment & Notes</h2>
            <select className="store-input mb-4" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option>Cash on Delivery</option>
              <option>Bank Transfer</option>
            </select>
            <textarea className="store-input" rows={3} placeholder="Order notes (optional)" value={customerNotes} onChange={(e) => setCustomerNotes(e.target.value)} />
          </section>
        </div>

        <div className="lg:col-span-2">
          <div className="p-4 sm:p-6 store-glass-panel lg:sticky lg:top-24 space-y-4">
            <h2 className="font-bold text-white font-display">Order Summary</h2>

            {items.map((item) => (
              <div key={item.variationId} className="flex justify-between items-start text-sm">
                <div className="min-w-0 mr-2">
                  <span className="text-gray-300 font-medium truncate block">{item.title} × {item.quantity}</span>
                  <span className="text-[11px] text-gray-500 block truncate">
                    {[item.platform, item.storage, item.color, item.edition, item.condition, item.bundle ? `Bundle: ${item.bundle}` : null].filter(Boolean).join(' · ')}
                  </span>
                </div>
                <span className="font-semibold text-white shrink-0">{formatCurrency(item.price * item.quantity)}</span>
              </div>
            ))}

            <div className="border-t border-[#60a5fa]/20 pt-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">Subtotal</span>
                <span className="text-white">{formatCurrency(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-sm text-[#60a5fa]">
                  <span>Discount ({discount.code})</span>
                  <span>-{formatCurrency(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-gray-400">
                  Delivery
                  <span className="ml-1 text-[10px] text-gray-500">
                    ({cityZone === 'karachi' ? 'Karachi' : 'Out of City'})
                  </span>
                </span>
                <span className="text-white">{formatCurrency(deliveryCharge)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold text-white border-t border-[#60a5fa]/20 pt-2">
                <span>Total</span>
                <span>{formatCurrency(total)}</span>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                className="store-input flex-1"
                placeholder="Coupon code"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    applyCoupon();
                  }
                }}
              />
              <button
                type="button"
                onClick={applyCoupon}
                disabled={couponLoading || !couponCode.trim()}
                className="px-4 py-2 store-brand-chip flex items-center justify-center shrink-0 disabled:opacity-50"
              >
                <Tag className="w-4 h-4" />
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="store-btn-primary store-btn-primary--block w-full"
            >
              {loading ? 'Placing Order...' : `Place Order — ${formatCurrency(total)}`}
            </button>

            <p className="text-[11px] text-gray-500 text-center leading-relaxed">
              By placing your order, you agree to Quickturn's{' '}
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  openTermsModal();
                }}
                className="text-[#60a5fa] hover:underline"
              >
                Terms &amp; Conditions
              </button>
              .
            </p>
          </div>

          {paymentMethod === 'Bank Transfer' && (
            <div className="mt-6 p-4 sm:p-5 store-glass-panel space-y-4">
              {BANK_DETAILS.qrImage && (
                <div className="flex items-center justify-center h-40 rounded-xl border border-white/10 bg-white/5 overflow-hidden">
                  <img src={BANK_DETAILS.qrImage} alt="Bank transfer QR" className="h-full w-full object-contain" />
                </div>
              )}

              <div>
                <p className="text-[11px] font-bold text-gray-300 uppercase tracking-wider mb-2">
                  Upload Payment Screenshot
                </p>
                {paymentProofPreview ? (
                  <div className="relative h-40 rounded-xl border border-emerald-500/40 bg-black/40 overflow-hidden">
                    <img
                      src={paymentProofPreview}
                      alt="Payment proof preview"
                      className="h-full w-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={handleRemovePaymentProof}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-black/75 hover:bg-rose-600 text-white transition"
                      aria-label="Remove payment screenshot"
                      title="Remove screenshot"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-2 h-40 rounded-xl border border-dashed border-[#60a5fa]/40 hover:border-[#60a5fa] bg-white/5 hover:bg-white/10 cursor-pointer transition text-gray-400 hover:text-white">
                    <ImagePlus className="w-9 h-9" />
                    <span className="text-xs font-medium">Click to upload payment screenshot</span>
                    <span className="text-[10px] text-gray-500">PNG, JPG, WEBP (max 10MB)</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePaymentProofChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div>
                <p className="text-xs font-bold text-white uppercase tracking-wider mb-2">Account Details</p>
                <dl className="text-xs space-y-1.5">
                  {[
                    ['Account Title', BANK_DETAILS.accountTitle],
                    ['IBAN Number', BANK_DETAILS.iban],
                    ['Account Number', BANK_DETAILS.accountNumber],
                    ['Bank', BANK_DETAILS.bank],
                    ['Branch', BANK_DETAILS.branch],
                  ].map(([k, v]) => (
                    <div key={k} className="flex flex-wrap gap-x-2">
                      <dt className="text-gray-400">{k}:</dt>
                      <dd className="text-white font-medium break-all">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}

export default CheckoutPage;
