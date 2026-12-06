import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import type { Treatment } from '../shared/types';

interface TreatmentsSectionProps {
  treatments: Treatment[];
  onSelectTreatment: (treatmentId: string) => void;
}

export function TreatmentsSection({ treatments, onSelectTreatment }: TreatmentsSectionProps) {
  return (
    <section
      id="treatments"
      className="theme-surface scroll-mt-16 border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 bg-[#EFEAE0]/70 dark:bg-[#151B18] px-6 py-24 lg:px-10 lg:py-32"
    >
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end"
        >
          <div className="lg:col-span-7">
            <p className="text-xs font-medium tracking-wide text-[#9A7E56] dark:text-[#CDB186]">
              Clinical Disciplines
            </p>
            <h2
              className="mt-3 font-editorial text-4xl font-normal tracking-tight text-[#1C201E] dark:text-[#F4EFE6] sm:text-5xl"
              style={{ textWrap: 'balance' }}
            >
              Thoughtful Treatments, Planned Around You
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[#4C524F] dark:text-[#B9BFB9] lg:col-span-5">
            Every clinical pathway—from implant rehabilitation to discreet Invisalign orthodontics
            and digital smile design—is planned with diagnostic clarity and unhurried precision.
          </p>
        </motion.div>

        <div className="mt-14 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {treatments.map((treatment, idx) => (
            <motion.article
              key={treatment.id}
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{
                duration: 0.55,
                delay: Math.min(idx * 0.06, 0.28),
                ease: [0.16, 1, 0.3, 1],
              }}
              className="theme-surface group relative flex flex-col justify-between border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#FCFBF8] dark:bg-[#18201D] transition-all duration-300 hover:-translate-y-1 hover:border-[#1B3B30]/45 dark:hover:border-[#CDB186]/50"
            >
              <div>
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#EAE3D8] dark:bg-[#212B27]">
                  <img
                    src={treatment.imageUrl}
                    alt={treatment.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-106"
                  />
                </div>

                <div className="p-6">
                  <div className="flex items-center gap-2 text-xs text-[#6B716D] dark:text-[#A4ACA6]">
                    <span className="font-mono tabular-nums text-[#9A7E56] dark:text-[#CDB186]">
                      0{idx + 1}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{treatment.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{treatment.durationMinutes} min</span>
                  </div>

                  <h3 className="mt-3 font-editorial text-2xl font-normal text-[#1C201E] dark:text-[#F4EFE6] transition-colors group-hover:text-[#1B3B30] dark:group-hover:text-[#CDB186]">
                    {treatment.name}
                  </h3>
                  <p className="mt-2 text-sm font-medium text-[#3C423F] dark:text-[#D1D6D1]">
                    {treatment.summary}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-[#545A57] dark:text-[#B1B8B3]">
                    {treatment.description}
                  </p>
                </div>
              </div>

              <div className="relative border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 px-6 py-4">
                <button
                  type="button"
                  onClick={() => onSelectTreatment(treatment.id)}
                  className="inline-flex w-full items-center justify-between text-sm font-medium text-[#1B3B30] dark:text-[#F4EFE6] transition-colors group-hover:text-[#142D24] dark:group-hover:text-[#CDB186] cursor-pointer"
                >
                  <span>Book {treatment.name}</span>
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 left-0 h-[2px] w-0 bg-[#1B3B30] dark:bg-[#CDB186] transition-all duration-300 group-hover:w-full"
                />
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
