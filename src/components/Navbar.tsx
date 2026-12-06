import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';

interface NavbarProps {
  doctorName: string;
  onBookClick: () => void;
  onNavigateSection: (sectionId: string) => void;
}

const NAV_ITEMS = [
  { id: 'about', label: 'About' },
  { id: 'treatments', label: 'Treatments' },
  { id: 'atelier-3d', label: '3D Anatomy' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'contact', label: 'Contact' },
];

export function Navbar({ doctorName, onBookClick, onNavigateSection }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (id: string) => {
    setMobileOpen(false);
    onNavigateSection(id);
  };

  return (
    <header className="theme-surface sticky top-0 z-40 w-full border-b border-[#1C201E]/10 dark:border-[#F4EFE6]/10 bg-[#F8F5EE]/96 dark:bg-[#111614]/96">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6 lg:px-10">
        {/* Zone 1: Single-line editorial wordmark */}
        <a
          href="#hero"
          onClick={(e) => {
            e.preventDefault();
            handleLink('hero');
          }}
          className="font-editorial text-xl font-medium tracking-tight text-[#1C201E] dark:text-[#F4EFE6] transition-colors hover:text-[#1B3B30] dark:hover:text-[#CDB186] whitespace-nowrap shrink-0"
        >
          {doctorName}
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-normal text-[#4C524F] dark:text-[#C4CAC5]"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleLink(item.id);
              }}
              className="relative py-1 whitespace-nowrap shrink-0 transition-colors duration-200 hover:text-[#1B3B30] dark:hover:text-[#F4EFE6] after:absolute after:bottom-0 after:left-0 after:h-[1.5px] after:w-0 after:bg-[#1B3B30] dark:after:bg-[#CDB186] after:transition-all after:duration-200 hover:after:w-full"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onBookClick}
            className="hidden sm:inline-flex items-center justify-center rounded-sm bg-[#1B3B30] px-5 py-2.5 text-xs font-medium tracking-wide text-[#F8F5EE] transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#142D24] dark:bg-[#CDB186] dark:text-[#111614] dark:hover:bg-[#DBC29A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Book Appointment
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-[#1C201E]/15 dark:border-[#F4EFE6]/15 text-[#1C201E] dark:text-[#F4EFE6] md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 bg-[#F8F5EE] dark:bg-[#111614] px-6 py-5 md:hidden"
          >
            <nav aria-label="Mobile Navigation" className="flex flex-col gap-3">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleLink(item.id);
                  }}
                  className="py-2 text-base text-[#1C201E] dark:text-[#F4EFE6] border-b border-[#1C201E]/6 dark:border-[#F4EFE6]/6"
                >
                  {item.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onBookClick();
                }}
                className="mt-3 w-full rounded-sm bg-[#1B3B30] px-5 py-3 text-sm font-medium text-[#F8F5EE] dark:bg-[#CDB186] dark:text-[#111614]"
              >
                Book Appointment
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

