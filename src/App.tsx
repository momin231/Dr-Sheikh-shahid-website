import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useScroll, useSpring } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import type { PublicSitePayload } from './shared/types';
import { DEFAULT_PUBLIC_SITE_DATA } from './shared/defaultSiteData';
import { Navbar } from './components/Navbar';
import { HeroPhotoTrail } from './components/HeroPhotoTrail';
import { AboutSection } from './components/AboutSection';
import { TreatmentsSection } from './components/TreatmentsSection';
import { SmileGallerySection } from './components/SmileGallerySection';
import { WhyChooseAndTestimonials } from './components/WhyChooseAndTestimonials';
import { BookingSection } from './components/BookingSection';

const DentalAnatomy3D = lazy(() =>
  import('./components/DentalAnatomy3D').then((m) => ({ default: m.DentalAnatomy3D })),
);
const ContactSection = lazy(() =>
  import('./components/ContactSection').then((m) => ({ default: m.ContactSection })),
);
const AdminPortal = lazy(() =>
  import('./components/AdminPortal').then((m) => ({ default: m.AdminPortal })),
);

const HERO_TRAIL_FALLBACK = [
  {
    src: '/src/assets/images/hero_editorial_smile_1796542577318.jpg',
    alt: 'Natural luminous smile editorial study',
    caption: '01 · Bespoke Smile Design',
  },
  {
    src: '/src/assets/images/treatment_implants_1796542576496.jpg',
    alt: 'Porcelain crown and titanium implant study',
    caption: '02 · Oral Implantology',
  },
  {
    src: '/src/assets/images/treatment_invisalign_1796542579404.jpg',
    alt: 'Crystal clear orthodontic aligner on limestone',
    caption: '03 · Certified Invisalign Care',
  },
  {
    src: '/src/assets/images/clinic_interior_atelier_1796542580268.jpg',
    alt: 'Architectural luxury dental lounge',
    caption: '04 · The Dental Atelier',
  },
  {
    src: '/src/assets/images/smile_gallery_portrait_1796542580864.jpg',
    alt: 'Confident natural cosmetic portrait',
    caption: '05 · Cosmetic Harmony',
  },
  {
    src: '/assets/aistudio/Image_20261206_141039_256_86f3a2c6.jpeg',
    alt: 'Dr. Sheikh Shahid performing precision clinical dentistry',
    caption: '06 · Dr. Sheikh Shahid',
  },
];

export default function App() {
  const [route, setRoute] = useState<'public' | 'admin'>(() =>
    window.location.pathname.startsWith('/admin') ? 'admin' : 'public',
  );
  const [isDark, setIsDark] = useState(false);
  const [siteData, setSiteData] = useState<PublicSitePayload | null>(null);
  const [loadError, setLoadError] = useState('');
  const [selectedTreatmentId, setSelectedTreatmentId] = useState('');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    restDelta: 0.001,
  });

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // Listen to browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname.startsWith('/admin') ? 'admin' : 'public');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Listen to Google Maps Demo Key quota event
  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  const navigateTo = useCallback((target: 'public' | 'admin') => {
    const nextPath = target === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const fetchSiteData = useCallback(async () => {
    try {
      const res = await fetch('/api/public/site');
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        // Static deployment (e.g. Vercel static output without Node API server): render bundled clinic content cleanly
        setSiteData((prev) => prev ?? DEFAULT_PUBLIC_SITE_DATA);
        setLoadError('');
        return;
      }
      const payload = (await res.json()) as PublicSitePayload;
      setSiteData(payload);
      setLoadError('');
    } catch {
      setSiteData((prev) => prev ?? DEFAULT_PUBLIC_SITE_DATA);
      setLoadError('');
    }
  }, []);

  useEffect(() => {
    fetchSiteData();
  }, [fetchSiteData]);

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleSelectTreatment = useCallback(
    (treatmentId: string) => {
      setSelectedTreatmentId(treatmentId);
      scrollToSection('booking');
    },
    [scrollToSection],
  );

  const trailImages = useMemo(() => {
    if (!siteData) return HERO_TRAIL_FALLBACK;
    const doctorClinical =
      siteData.profile.clinicalPhotoUrl || '/assets/aistudio/Image_20261206_141039_256_86f3a2c6.jpeg';
    return HERO_TRAIL_FALLBACK.map((item, idx) =>
      idx === 5 ? { ...item, src: doctorClinical } : item,
    );
  }, [siteData]);

  const quotaBanner = mapsQuotaExceeded ? (
    <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
      <span>
        Google Maps Platform quota reached. If you are the app owner, visit{' '}
        <a
          href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
          target="_blank"
          rel="noopener noreferrer"
          className="underline font-semibold text-amber-950 hover:text-amber-800"
        >
          maps developer site
        </a>{' '}
        for instructions to update your account.
      </span>
    </div>
  ) : null;

  if (route === 'admin') {
    return (
      <>
        {quotaBanner}
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-[#F8F5EE] dark:bg-[#111614] px-6">
              <p className="font-editorial text-2xl text-[#646B67] dark:text-[#B5BCB7]">
                Loading Admin Portal...
              </p>
            </div>
          }
        >
          <AdminPortal
            isDark={isDark}
            onToggleTheme={() => setIsDark((d) => !d)}
            onExitAdmin={() => navigateTo('public')}
            onPublicDataChanged={fetchSiteData}
          />
        </Suspense>
      </>
    );
  }

  return (
    <div className="theme-surface min-h-screen bg-[#F8F5EE] text-[#1C201E] dark:bg-[#111614] dark:text-[#F4EFE6]">
      {quotaBanner}

      <Navbar
        doctorName={siteData?.profile.name || 'Dr. Sheikh Shahid'}
        onBookClick={() => scrollToSection('booking')}
        onNavigateSection={scrollToSection}
      />

      {/* Refined Champagne Reading Progress Hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
        className="fixed top-16 left-0 right-0 z-40 h-[2px] bg-[#1B3B30] dark:bg-[#CDB186] pointer-events-none"
      />

      {loadError ? (
        <main className="mx-auto max-w-2xl px-6 py-24 text-center">
          <h1 className="font-editorial text-4xl">Dr. Sheikh Shahid</h1>
          <p className="mt-4 text-sm text-[#545A57] dark:text-[#B5BCB7]">{loadError}</p>
          <button
            type="button"
            onClick={fetchSiteData}
            className="mt-6 rounded-sm bg-[#1B3B30] px-6 py-2.5 text-xs font-medium text-[#F8F5EE] hover:bg-[#142D24] dark:bg-[#CDB186] dark:text-[#111614] cursor-pointer"
          >
            Retry Connection
          </button>
        </main>
      ) : !siteData ? (
        <main className="flex min-h-[80vh] items-center justify-center px-6">
          <p className="font-editorial text-2xl text-[#646B67] dark:text-[#B5BCB7]">
            Preparing the Dental Atelier...
          </p>
        </main>
      ) : (
        <motion.main
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        >
          <HeroPhotoTrail
            profile={siteData.profile}
            trailImages={trailImages}
            isDark={isDark}
            onToggleTheme={() => setIsDark((d) => !d)}
            onBookAppointment={() => scrollToSection('booking')}
            onExploreTreatments={() => scrollToSection('treatments')}
          />

          <AboutSection
            profile={siteData.profile}
            onBookClick={() => scrollToSection('booking')}
          />

          <TreatmentsSection
            treatments={siteData.treatments}
            onSelectTreatment={handleSelectTreatment}
          />

          <Suspense
            fallback={
              <section
                id="atelier-3d"
                className="flex min-h-[620px] items-center justify-center border-y border-[#1C201E]/10 dark:border-[#F4EFE6]/10 bg-[#F2EDE3] dark:bg-[#131917]"
              >
                <p className="font-editorial text-2xl text-[#646B67] dark:text-[#B5BCB7]">
                  Loading Interactive 3D Molar...
                </p>
              </section>
            }
          >
            <DentalAnatomy3D
              isDark={isDark}
              onBookConsult={() => scrollToSection('booking')}
            />
          </Suspense>

          <SmileGallerySection items={siteData.gallery} />

          <WhyChooseAndTestimonials
            testimonials={siteData.testimonials}
            onBookClick={() => scrollToSection('booking')}
          />

          <BookingSection
            treatments={siteData.treatments}
            availability={siteData.availability}
            contact={siteData.contact}
            preselectedTreatmentId={selectedTreatmentId}
            onBookingCreated={fetchSiteData}
          />

          <Suspense
            fallback={
              <section id="contact" className="mx-auto max-w-7xl px-6 py-20 lg:px-10">
                <p className="font-editorial text-2xl text-[#646B67] dark:text-[#B5BCB7]">
                  Loading Clinic Map...
                </p>
              </section>
            }
          >
            <ContactSection
              contact={siteData.contact}
              mapsQuotaExceeded={mapsQuotaExceeded}
            />
          </Suspense>
        </motion.main>
      )}

      {/* Quiet Editorial Footer — Admin Login discreetly placed here only */}
      <footer className="theme-surface border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 bg-[#EFEAE0]/80 dark:bg-[#151B18] px-6 py-12 lg:px-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-editorial text-xl text-[#1C201E] dark:text-[#F4EFE6]">
              {siteData?.profile.name || 'Dr. Sheikh Shahid'}
            </p>
            <p className="mt-1 text-xs text-[#646B67] dark:text-[#A4ACA6]">
              Graduated 2016 · Fellowship in Oral Implantology · Certified Invisalign Provider ·
              Certified Smile Designer
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-[#545A57] dark:text-[#B5BCB7]">
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              className="inline-flex items-center gap-1.5 hover:text-[#1B3B30] dark:hover:text-[#CDB186] transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="h-3.5 w-3.5 text-[#CDB186]" /> : <Moon className="h-3.5 w-3.5 text-[#1B3B30]" />}
              <span>{isDark ? 'Ivory Mode' : 'Charcoal Mode'}</span>
            </button>
            <span aria-hidden="true" className="text-[#1C201E]/20 dark:text-[#F4EFE6]/20">
              ·
            </span>
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('admin');
              }}
              className="text-[11px] text-[#787F7B] hover:text-[#1B3B30] dark:text-[#8E9690] dark:hover:text-[#CDB186] transition-colors"
            >
              Admin Login
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

