import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import type { DoctorProfile } from '../shared/types';

interface AboutSectionProps {
  profile: DoctorProfile;
  onBookClick: () => void;
}

export function AboutSection({ profile, onBookClick }: AboutSectionProps) {
  const portraitWrapRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: portraitWrapRef,
    offset: ['start end', 'end start'],
  });
  const imageY = useTransform(scrollYProgress, [0, 1], ['-4%', '4%']);

  return (
    <section
      id="about"
      className="mx-auto max-w-7xl scroll-mt-16 px-6 py-24 lg:px-10 lg:py-32"
    >
      <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12 lg:gap-16">
        {/* Left: Full-bleed Clinical Practice Photograph with subtle editorial parallax & reveal */}
        <motion.div
          ref={portraitWrapRef}
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-5"
        >
          <div className="theme-surface flex h-full flex-col border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#FCFBF8] dark:bg-[#171E1B] p-3">
            <div className="relative flex-1 min-h-[400px] w-full overflow-hidden bg-[#EAE3D8] dark:bg-[#212B27]">
              <motion.img
                src={profile.clinicalPhotoUrl || profile.portraitUrl}
                alt={`${profile.name} in clinical practice with dental loupes`}
                referrerPolicy="no-referrer"
                style={{ y: imageY, scale: 1.06 }}
                className="h-full w-full object-cover object-center will-change-transform"
              />
            </div>
            <div className="flex items-center justify-between gap-3 px-1 pt-3 pb-0.5 text-[11px] text-[#6B716D] dark:text-[#A4ACA6]">
              <span>In Clinical Practice</span>
              <span className="text-[#9A7E56] dark:text-[#CDB186]">Precision Magnification &amp; Diagnostics</span>
            </div>
          </div>
        </motion.div>

        {/* Right: Studio Portrait Medallion, Editorial Introduction & Credential Timeline */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.7, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col justify-between lg:col-span-7"
        >
          <div>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
              <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-full border-2 border-[#B89B72]/60 bg-[#EAE3D8] dark:bg-[#212B27] shadow-sm sm:h-32 sm:w-32">
                <img
                  src={profile.portraitUrl}
                  alt={`Portrait of ${profile.name}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full scale-[1.06] object-cover object-center"
                />
              </div>
              <div>
                <p className="text-xs font-medium tracking-wide text-[#9A7E56] dark:text-[#CDB186]">
                  The Clinician
                </p>
                <h2
                  className="mt-1.5 font-editorial text-4xl font-normal tracking-tight text-[#1C201E] dark:text-[#F4EFE6] sm:text-5xl"
                  style={{ textWrap: 'balance' }}
                >
                  {profile.name}
                </h2>
                <p className="mt-2 text-sm text-[#5B625E] dark:text-[#B5BCB7]">
                  {profile.subtitle}
                </p>
              </div>
            </div>

            <div className="mt-8 max-w-2xl space-y-5 text-base leading-relaxed text-[#484E4B] dark:text-[#C8CEC9]">
              <p>{profile.introduction}</p>
              <p>{profile.philosophy}</p>
            </div>
          </div>

          {/* Factual Credential Timeline */}
          <div className="mt-12 border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 pt-8">
            <h3 className="font-editorial text-2xl font-normal text-[#1C201E] dark:text-[#F4EFE6]">
              Qualifications & Credentials
            </h3>

            <ol className="mt-6 divide-y divide-[#1C201E]/10 dark:divide-[#F4EFE6]/10">
              {profile.timeline.map((item, idx) => (
                <motion.li
                  key={item.id}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.45, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                  className="group grid grid-cols-1 gap-2 py-4 transition-colors sm:grid-cols-12 sm:items-baseline"
                >
                  <span className="font-mono text-xs tabular-nums text-[#9A7E56] dark:text-[#CDB186] sm:col-span-3">
                    {item.year}
                  </span>
                  <div className="sm:col-span-9">
                    <p className="text-sm font-semibold text-[#1C201E] dark:text-[#F4EFE6] transition-colors group-hover:text-[#1B3B30] dark:group-hover:text-[#CDB186]">
                      {item.title}
                    </p>
                    <p className="mt-1 text-sm text-[#545A57] dark:text-[#B5BCB7]">
                      {item.detail}
                    </p>
                  </div>
                </motion.li>
              ))}
            </ol>

            <div className="mt-8">
              <button
                type="button"
                onClick={onBookClick}
                className="group inline-flex items-center justify-center gap-2 rounded-sm border border-[#1B3B30]/35 dark:border-[#CDB186]/35 px-6 py-3 text-sm font-medium text-[#1B3B30] dark:text-[#F4EFE6] transition-all duration-200 hover:-translate-y-[1px] hover:border-[#1B3B30] hover:bg-[#1B3B30] hover:text-[#F8F5EE] dark:hover:border-[#CDB186] dark:hover:bg-[#CDB186] dark:hover:text-[#111614] cursor-pointer"
              >
                <span>Arrange a Private Consultation</span>
                <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
