import { useState, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';

export default function ScrollToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 300);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  const handleClick = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Scroll to top"
      title="Back to top"
      className="fixed bottom-24 right-7 z-[119] w-12 h-12 rounded-full bg-[#0a1548]/90 hover:bg-[#102066] text-[#60a5fa] hover:text-white border border-blue-400/40 backdrop-blur-md shadow-[0_6px_24px_rgba(0,0,0,0.45)] flex items-center justify-center transition-all duration-200 active:scale-95"
    >
      <ArrowUp className="w-5 h-5" />
    </button>
  );
}
