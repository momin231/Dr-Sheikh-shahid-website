import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import type { Testimonial } from '../shared/types';

interface WhyChooseAndTestimonialsProps {
  testimonials: Testimonial[];
  onBookClick: () => void;
}

const PILLARS = [
  {
    index: '01',
    title: 'Recognised Clinical Credentials',
    body: 'Care led personally by Dr. Sheikh Shahid—a 2016 dental graduate with a Fellowship in Oral Implantology, Certified Invisalign Provider accreditation, and Certified Smile Designer training.',
  },
  {
    index: '02',
    title: 'Personalised Treatment Planning',
    body: 'No hurried templates or one-size aesthetics. Each consultation allocates dedicated time for digital imaging, occlusion analysis, and collaborative discussion of conservative options.',
  },
  {
    index: '03',
    title: 'Contemporary, Conservative Dentistry',
    body: 'Modern biocompatible materials, digital aligner workflows, and precision ceramic restorations focused on preserving healthy natural tooth structure for lasting comfort.',
  },
];

export function WhyChooseAndTestimonials({
  testimonials,
  onBookClick,
}: WhyChooseAndTestimonialsProps) {
  return (
    <>
      {/* Why Choose Us */}
      <section className="theme-surface border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 bg-[#EFEAE0]/70 dark:bg-[#151B18] px-6 py-24 lg:px-10 lg:py-32">
        <div className="mx-auto max-w-7xl">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-2xl"
          >
            <p className="text-xs font-medium tracking-wide text-[#9A7E56] dark:text-[#CDB186]">
              Why Choose Us
            </p>
            <h2
              className="mt-3 font-editorial text-4xl font-normal tracking-tight text-[#1C201E] dark:text-[#F4EFE6] sm:text-5xl"
              style={{ textWrap: 'balance' }}
            >
              Quiet Precision at Every Step
            </h2>
          </motion.div>

          <div className="mt-14 grid grid-cols-1 gap-10 border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 pt-10 md:grid-cols-3">
            {PILLARS.map((pillar, idx) => (
              <motion.div
                key={pillar.index}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.55, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-4"
              >
                <p className="font-mono text-xs tabular-nums text-[#9A7E56] dark:text-[#CDB186]">
                  {pillar.index}
                </p>
                <h3 className="font-editorial text-2xl font-normal text-[#1C201E] dark:text-[#F4EFE6]">
                  {pillar.title}
                </h3>
                <p className="text-sm leading-relaxed text-[#4C524F] dark:text-[#B9BFB9]">
                  {pillar.body}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Patient Testimonials — Strictly verified reviews only; never fabricated */}
      <section
        id="testimonials"
        className="mx-auto max-w-7xl px-6 py-24 lg:px-10 lg:py-32"
      >
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col justify-between gap-6 md:flex-row md:items-end"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-[#9A7E56] dark:text-[#CDB186]">
              Patient Reflections
            </p>
            <h2
              className="mt-3 font-editorial text-4xl font-normal tracking-tight text-[#1C201E] dark:text-[#F4EFE6] sm:text-5xl"
              style={{ textWrap: 'balance' }}
            >
              Verified Voices from Our Practice
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-[#5B625E] dark:text-[#B5BCB7]">
            In keeping with our commitment to clinical integrity, we never publish unverified or
            fabricated reviews. Only consented reflections from real patients appear here.
          </p>
        </motion.div>

        {testimonials.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="theme-surface mt-12 grid grid-cols-1 items-center gap-8 border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#FCFBF8] dark:bg-[#18201D] p-8 sm:p-12 lg:grid-cols-12"
          >
            <div className="lg:col-span-8">
              <p className="font-editorial text-2xl italic text-[#1C201E] dark:text-[#F4EFE6] sm:text-3xl">
                “Authentic patient experiences are published here directly upon verified written
                consent.”
              </p>
              <p className="mt-3 text-sm text-[#545A57] dark:text-[#B5BCB7]">
                Every review shared on this page is confirmed personally by our clinical practice
                following treatment completion.
              </p>
            </div>
            <div className="lg:col-span-4 lg:text-right">
              <button
                type="button"
                onClick={onBookClick}
                className="group inline-flex items-center justify-center gap-2 rounded-sm bg-[#1B3B30] px-6 py-3 text-xs font-medium tracking-wide text-[#F8F5EE] transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#142D24] dark:bg-[#CDB186] dark:text-[#111614] dark:hover:bg-[#DBC29A] cursor-pointer"
              >
                <span>Experience Personalised Care</span>
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
            </div>
          </motion.div>
        ) : (
          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {testimonials.map((rev, idx) => (
              <motion.blockquote
                key={rev.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.5, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                className="theme-surface flex flex-col justify-between border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#FCFBF8] dark:bg-[#18201D] p-7"
              >
                <p className="font-editorial text-xl leading-relaxed text-[#1C201E] dark:text-[#F4EFE6]">
                  “{rev.quote}”
                </p>
                <footer className="mt-6 border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 pt-4 text-xs text-[#545A57] dark:text-[#B5BCB7]">
                  <p className="font-semibold text-[#1C201E] dark:text-[#F4EFE6]">
                    {rev.patientName}
                  </p>
                  <p className="mt-0.5">
                    {rev.treatmentName} · {rev.visitDate}
                  </p>
                </footer>
              </motion.blockquote>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
