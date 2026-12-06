import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { motion } from 'motion/react';
import { ArrowDownRight, Moon, Sun } from 'lucide-react';
import type { DoctorProfile } from '../shared/types';

interface HeroPhotoTrailProps {
  profile: DoctorProfile;
  trailImages: Array<{ src: string; alt: string; caption: string }>;
  isDark: boolean;
  onToggleTheme: () => void;
  onBookAppointment: () => void;
  onExploreTreatments: () => void;
}

const POOL_SIZE = 10;

export function HeroPhotoTrail({
  profile,
  trailImages,
  isDark,
  onToggleTheme,
  onBookAppointment,
  onExploreTreatments,
}: HeroPhotoTrailProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const lastSpawnRef = useRef<{ x: number; y: number; time: number }>({ x: -999, y: -999, time: 0 });
  const poolIndexRef = useRef(0);
  const imageIndexRef = useRef(0);
  const zIndexCounterRef = useRef(10);
  const [trailCount, setTrailCount] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const spawnCardAt = useCallback(
    (localX: number, localY: number, vx: number, vy: number) => {
      if (reducedMotion || trailImages.length === 0) return;

      const slotIndex = poolIndexRef.current % POOL_SIZE;
      poolIndexRef.current += 1;

      const cardEl = cardRefs.current[slotIndex];
      if (!cardEl) return;

      const imgObj = trailImages[imageIndexRef.current % trailImages.length];
      imageIndexRef.current += 1;

      const imgEl = cardEl.querySelector('img');
      const captionEl = cardEl.querySelector('[data-caption]');
      if (imgEl) {
        imgEl.src = imgObj.src;
        imgEl.alt = imgObj.alt;
      }
      if (captionEl) {
        captionEl.textContent = imgObj.caption;
      }

      zIndexCounterRef.current += 1;
      const tiltY = Math.max(-22, Math.min(22, vx * 0.45));
      const tiltX = Math.max(-18, Math.min(18, -vy * 0.35));
      const tiltZ = Math.max(-10, Math.min(10, (Math.random() - 0.5) * 14 + vx * 0.12));

      gsap.killTweensOf(cardEl);
      gsap.set(cardEl, {
        x: localX - 115,
        y: localY - 140,
        zIndex: zIndexCounterRef.current,
        opacity: 0,
        scale: 0.72,
        rotateX: tiltX,
        rotateY: tiltY,
        rotateZ: tiltZ,
        transformPerspective: 950,
      });

      const tl = gsap.timeline();
      tl.to(cardEl, {
        opacity: 0.96,
        scale: 1,
        x: localX - 115 + vx * 0.65,
        y: localY - 140 + vy * 0.65,
        duration: 0.42,
        ease: 'power3.out',
      }).to(
        cardEl,
        {
          opacity: 0,
          scale: 0.88,
          y: localY - 172 + vy * 0.9,
          rotateX: tiltX * 0.5,
          rotateY: tiltY * 1.15,
          duration: 0.95,
          delay: 0.45,
          ease: 'power2.inOut',
        },
        '>-0.05',
      );

      setTrailCount((c) => c + 1);
    },
    [reducedMotion, trailImages],
  );

  // Subtle ambient choreography on mobile/touch or initial idle reveal
  useEffect(() => {
    if (reducedMotion || trailImages.length === 0) return;

    const triggerAmbientFrame = (step: number) => {
      const hero = heroRef.current;
      if (!hero) return;
      const rect = hero.getBoundingClientRect();
      if (rect.width < 100 || rect.height < 100) return;

      const isMobile = rect.width < 768;
      // Place ambient frames gracefully near right/upper periphery so headline stays crystal clear
      const anchors = isMobile
        ? [
            { x: rect.width * 0.72, y: rect.height * 0.24, vx: 12, vy: -8 },
            { x: rect.width * 0.28, y: rect.height * 0.74, vx: -10, vy: -6 },
            { x: rect.width * 0.76, y: rect.height * 0.68, vx: 8, vy: 10 },
          ]
        : [
            { x: rect.width * 0.74, y: rect.height * 0.34, vx: 14, vy: -10 },
            { x: rect.width * 0.82, y: rect.height * 0.56, vx: -12, vy: 8 },
            { x: rect.width * 0.66, y: rect.height * 0.66, vx: 10, vy: -12 },
            { x: rect.width * 0.79, y: rect.height * 0.28, vx: -8, vy: 10 },
          ];
      const pt = anchors[step % anchors.length];
      spawnCardAt(pt.x, pt.y, pt.vx, pt.vy);
    };

    // Initial graceful reveal so the 3D editorial imagery has immediate presence
    const initialTimer = window.setTimeout(() => {
      triggerAmbientFrame(0);
    }, 650);

    let step = 1;
    const interval = window.setInterval(() => {
      const now = Date.now();
      if (now - lastSpawnRef.current.time > 2800) {
        triggerAmbientFrame(step);
        step += 1;
      }
    }, 3200);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, [reducedMotion, spawnCardAt, trailImages.length]);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (reducedMotion || !heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const dx = x - lastSpawnRef.current.x;
    const dy = y - lastSpawnRef.current.y;
    const dist = Math.hypot(dx, dy);
    const now = Date.now();

    if (dist >= 92 && now - lastSpawnRef.current.time >= 65) {
      const vx = Math.max(-45, Math.min(45, dx * 0.45));
      const vy = Math.max(-45, Math.min(45, dy * 0.45));
      lastSpawnRef.current = { x, y, time: now };
      spawnCardAt(x, y, vx, vy);
    }
  };

  return (
    <section
      id="hero"
      ref={heroRef}
      onPointerMove={handlePointerMove}
      data-testid="hero-photo-trail"
      data-trail-count={trailCount}
      className="theme-surface relative flex min-h-[calc(100vh-4rem)] w-full flex-col justify-between overflow-hidden bg-[#F8F5EE] dark:bg-[#111614] px-6 py-12 lg:px-10 lg:py-16"
    >
      {/* Subtle architectural grid hairlines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-45 dark:opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(27,59,48,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(184,155,114,0.11) 1px, transparent 1px)',
          backgroundSize: '120px 120px',
        }}
      />

      {/* 3D Cursor-Responsive Photo Trail Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{ perspective: '1200px' }}
      >
        {Array.from({ length: POOL_SIZE }).map((_, idx) => (
          <div
            key={idx}
            ref={(el) => {
              cardRefs.current[idx] = el;
            }}
            className="absolute top-0 left-0 w-[230px] sm:w-[255px] opacity-0 will-change-transform"
          >
            <div className="overflow-hidden border border-[#1C201E]/12 dark:border-[#F4EFE6]/15 bg-[#FCFBF8] dark:bg-[#18201D] p-2 shadow-2xl">
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#EBE5DC] dark:bg-[#212B27]">
                <img
                  src={trailImages[idx % trailImages.length]?.src || ''}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <p
                data-caption
                className="mt-2 truncate text-[11px] tracking-wide text-[#545A57] dark:text-[#BCC2BD]"
              >
                {trailImages[idx % trailImages.length]?.caption || ''}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Top Editorial Utility Row (Public Controls Only — No Admin Link) */}
      <div className="relative z-20 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-[#1C201E]/10 dark:border-[#F4EFE6]/10 pb-5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B625E] dark:text-[#B5BCB7]">
          <span className="font-semibold text-[#1C201E] dark:text-[#F4EFE6]">{profile.name}</span>
          <span aria-hidden="true">·</span>
          <span>Graduated {profile.graduationYear}</span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="w-full sm:w-auto">Fellowship in Oral Implantology</span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="hidden sm:inline">Certified Invisalign Provider</span>
          <span aria-hidden="true" className="hidden lg:inline">
            ·
          </span>
          <span className="hidden lg:inline">Certified Smile Designer</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 text-xs sm:gap-x-4">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center gap-1.5 text-[#4C524F] hover:text-[#1B3B30] dark:text-[#C4CAC5] dark:hover:text-[#CDB186] transition-colors whitespace-nowrap cursor-pointer"
          >
            {isDark ? <Sun className="h-3.5 w-3.5 text-[#CDB186]" /> : <Moon className="h-3.5 w-3.5 text-[#1B3B30]" />}
            <span>{isDark ? 'Ivory Mode' : 'Charcoal Mode'}</span>
          </button>
        </div>
      </div>

      {/* Main Centered/Editorial Hero Content */}
      <div className="relative z-20 mx-auto my-auto grid w-full max-w-7xl grid-cols-1 items-end gap-12 py-14 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="mb-5 text-sm font-medium tracking-wide text-[#9A7E56] dark:text-[#CDB186]"
          >
            Private Dental Practice & Aesthetic Studio · Srinagar, Jammu & Kashmir
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="font-editorial text-5xl font-normal leading-[1.03] tracking-tight text-[#1C201E] dark:text-[#F4EFE6] sm:text-6xl lg:text-[5.4rem]"
            style={{ textWrap: 'balance' }}
          >
            The Art of Your Perfect Smile.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="mt-6 max-w-2xl text-base leading-relaxed text-[#484E4B] dark:text-[#C6CBC7] sm:text-lg"
          >
            Advanced Dentistry. Thoughtful Smile Design. Personalised Care.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="mt-10 flex flex-wrap items-center gap-4"
          >
            <button
              type="button"
              onClick={onBookAppointment}
              className="group inline-flex items-center gap-2 rounded-sm bg-[#1B3B30] px-7 py-3.5 text-sm font-medium tracking-wide text-[#F8F5EE] transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#142D24] dark:bg-[#CDB186] dark:text-[#111614] dark:hover:bg-[#DBC29A] whitespace-nowrap cursor-pointer"
            >
              <span>Book Appointment</span>
              <ArrowDownRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
            </button>
            <button
              type="button"
              onClick={onExploreTreatments}
              className="inline-flex items-center gap-2 rounded-sm border border-[#1B3B30]/30 dark:border-[#CDB186]/35 bg-[#F8F5EE]/90 dark:bg-[#111614]/90 px-7 py-3.5 text-sm font-medium tracking-wide text-[#1B3B30] dark:text-[#F4EFE6] transition-all duration-200 hover:-translate-y-[1px] hover:border-[#1B3B30] hover:bg-[#EFEAE0] dark:hover:border-[#CDB186] dark:hover:text-[#CDB186] whitespace-nowrap cursor-pointer"
            >
              Explore Treatments
            </button>
          </motion.div>
        </div>

        {/* Right Architectural Still Card — Anchor Preview */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.26, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-4"
        >
          <div className="theme-surface border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#FCFBF8]/94 dark:bg-[#171E1B]/94 p-3">
            <div className="aspect-[4/3] w-full overflow-hidden bg-[#EAE3D8] dark:bg-[#212B27]">
              <img
                src={trailImages[0]?.src}
                alt={trailImages[0]?.alt || 'Editorial cosmetic smile'}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#545A57] dark:text-[#B5BCB7]">
              <span>Move cursor across canvas to explore</span>
              <span className="font-mono tabular-nums text-[#9A7E56] dark:text-[#CDB186]">01 / 06</span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Bottom Editorial Credentials Band */}
      <div className="relative z-20 mx-auto grid w-full max-w-7xl grid-cols-2 gap-6 border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 pt-6 md:grid-cols-4">
        {profile.credentials.slice(0, 4).map((cred, index) => (
          <motion.div
            key={cred}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 + index * 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-1"
          >
            <p className="font-mono text-[11px] tabular-nums text-[#9A7E56] dark:text-[#CDB186]">
              0{index + 1}
            </p>
            <p className="text-sm font-medium text-[#1C201E] dark:text-[#F4EFE6]">{cred}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
