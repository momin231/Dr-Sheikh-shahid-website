import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Maximize2, SlidersHorizontal, X } from 'lucide-react';
import type { GalleryItem } from '../shared/types';

interface SmileGallerySectionProps {
  items: GalleryItem[];
}

interface ComparisonSliderProps {
  item: GalleryItem;
  large?: boolean;
}

function BeforeAfterComparison({ item, large = false }: ComparisonSliderProps) {
  const [position, setPosition] = useState(50);

  return (
    <div
      className={`group/slider relative w-full select-none overflow-hidden bg-[#EAE3D8] dark:bg-[#212B27] ${
        large ? 'aspect-[16/10] max-h-[70vh]' : 'aspect-[4/3]'
      }`}
    >
      {/* After Image (Full Background) */}
      <img
        src={item.afterImageUrl}
        alt={`${item.title} — After`}
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover"
      />

      {/* Before Image (Clipped by Slider Position) */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
      >
        <img
          src={item.beforeImageUrl}
          alt={`${item.title} — Before`}
          referrerPolicy="no-referrer"
          style={item.beforeToneFilter ? { filter: item.beforeToneFilter } : undefined}
          className="h-full w-full object-cover"
        />
      </div>

      {/* Hairline Divider & Tactile Handle */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 bottom-0 w-[1.5px] bg-[#FCFBF8] shadow"
        style={{ left: `${position}%` }}
      >
        <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#1B3B30]/25 bg-[#FCFBF8] text-[#1B3B30] shadow-md transition-transform duration-200 group-hover/slider:scale-108">
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </div>
      </div>

      {/* Measured Scrim Labels */}
      <div className="pointer-events-none absolute bottom-3 left-3 bg-[#111614]/78 px-2.5 py-1 text-[11px] font-medium tracking-wide text-[#F4EFE6]">
        Before
      </div>
      <div className="pointer-events-none absolute right-3 bottom-3 bg-[#111614]/78 px-2.5 py-1 text-[11px] font-medium tracking-wide text-[#F4EFE6]">
        After
      </div>

      {/* Accessible Interactive Range Overlay */}
      <input
        type="range"
        min={5}
        max={95}
        value={position}
        onChange={(e) => setPosition(Number(e.target.value))}
        aria-label={`Compare before and after for ${item.title}`}
        className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
      />

      {/* Subtle quick-compare preset snaps on hover/large view */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 opacity-0 transition-opacity duration-200 group-hover/slider:opacity-100 focus-within:opacity-100">
        {[
          { label: 'Before', val: 92 },
          { label: '50/50', val: 50 },
          { label: 'After', val: 8 },
        ].map((snap) => (
          <button
            key={snap.label}
            type="button"
            onClick={() => setPosition(snap.val)}
            className="rounded-sm bg-[#111614]/80 px-2 py-1 text-[10px] font-medium text-[#F4EFE6] hover:bg-[#1B3B30] transition-colors cursor-pointer"
          >
            {snap.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SmileGallerySection({ items }: SmileGallerySectionProps) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(items.map((i) => i.category)));
    return ['All', ...unique];
  }, [items]);

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return items;
    return items.filter((i) => i.category === selectedCategory);
  }, [items, selectedCategory]);

  useEffect(() => {
    if (!lightboxItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxItem]);

  return (
    <section id="gallery" className="mx-auto max-w-7xl scroll-mt-16 px-6 py-24 lg:px-10 lg:py-32">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col justify-between gap-6 md:flex-row md:items-end"
      >
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-[#9A7E56] dark:text-[#CDB186]">
            Smile Gallery
          </p>
          <h2
            className="mt-3 font-editorial text-4xl font-normal tracking-tight text-[#1C201E] dark:text-[#F4EFE6] sm:text-5xl"
            style={{ textWrap: 'balance' }}
          >
            Subtle Harmony, Captured in Detail
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#4C524F] dark:text-[#B9BFB9]">
            Drag across each clinical study to compare before and after. Patient photographs are
            published strictly with verified written consent.
          </p>
        </div>

        {/* Category Filter Tabs (Functional Buttons) */}
        {categories.length > 1 && (
          <div
            role="tablist"
            aria-label="Filter smile gallery by treatment category"
            className="theme-surface flex flex-wrap items-center gap-1 rounded-sm border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#EFEAE0] dark:bg-[#171E1B] p-1"
          >
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-sm px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#1B3B30] text-[#F8F5EE] dark:bg-[#CDB186] dark:text-[#111614]'
                    : 'text-[#4C524F] hover:text-[#1C201E] dark:text-[#B9BFB9] dark:hover:text-[#F4EFE6]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </motion.div>

      {filtered.length === 0 ? (
        <div className="theme-surface mt-12 border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#FCFBF8] dark:bg-[#18201D] p-12 text-center">
          <p className="font-editorial text-2xl text-[#1C201E] dark:text-[#F4EFE6]">
            No published cases in this category yet
          </p>
          <p className="mt-2 text-sm text-[#545A57] dark:text-[#B5BCB7]">
            Additional consented clinical studies are added regularly following patient approval.
          </p>
        </div>
      ) : (
        <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item, idx) => (
            <motion.article
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: 0.55,
                delay: Math.min(idx * 0.07, 0.25),
                ease: [0.16, 1, 0.3, 1],
              }}
              className="theme-surface group flex flex-col border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#FCFBF8] dark:bg-[#18201D] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#1B3B30]/40 dark:hover:border-[#CDB186]/45"
            >
              <BeforeAfterComparison item={item} />

              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B716D] dark:text-[#A4ACA6]">
                    <span>{item.category}</span>
                    <span>Consent Verified</span>
                  </div>
                  <h3 className="mt-2 font-editorial text-2xl font-normal text-[#1C201E] dark:text-[#F4EFE6]">
                    {item.title}
                  </h3>
                  {item.description && (
                    <p className="mt-2 text-sm leading-relaxed text-[#545A57] dark:text-[#B1B8B3]">
                      {item.description}
                    </p>
                  )}
                </div>

                <div className="mt-5 border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 pt-4">
                  <button
                    type="button"
                    onClick={() => setLightboxItem(item)}
                    className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#1B3B30] dark:text-[#F4EFE6] hover:text-[#9A7E56] dark:hover:text-[#CDB186] transition-colors cursor-pointer"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Inspect Fullscreen</span>
                  </button>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      <AnimatePresence>
        {lightboxItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-label={`Fullscreen comparison for ${lightboxItem.title}`}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#111614]/92 p-4 sm:p-8"
            onClick={() => setLightboxItem(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 6 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-full max-w-4xl border border-[#F4EFE6]/15 bg-[#171E1B] p-4 sm:p-6 text-[#F4EFE6]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-[#CDB186]">{lightboxItem.category}</p>
                  <h3 className="font-editorial text-2xl font-normal">{lightboxItem.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxItem(null)}
                  aria-label="Close fullscreen viewer"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-[#F4EFE6]/20 text-[#F4EFE6] hover:border-[#CDB186] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <BeforeAfterComparison item={lightboxItem} large />

              {lightboxItem.description && (
                <p className="mt-4 text-sm text-[#C4CAC5]">{lightboxItem.description}</p>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
