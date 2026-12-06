import { APIProvider, AdvancedMarker, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { motion } from 'motion/react';
import { ExternalLink, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { ClinicContact } from '../shared/types';
import { buildWhatsAppLink } from '../shared/scheduling';

interface ContactSectionProps {
  contact: ClinicContact;
  mapsQuotaExceeded: boolean;
}

export function ContactSection({ contact, mapsQuotaExceeded }: ContactSectionProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const center = { lat: contact.mapLat, lng: contact.mapLng };
  const externalMapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${contact.mapLat},${contact.mapLng}`,
  )}`;
  const whatsappUrl = buildWhatsAppLink(
    contact.whatsappNumber,
    `Hello ${contact.clinicName}, I would like to inquire about an appointment with Dr. Sheikh Shahid.`,
  );

  return (
    <section
      id="contact"
      className="mx-auto max-w-7xl scroll-mt-16 px-6 py-24 lg:px-10 lg:py-32"
    >
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
        {/* Left: Configurable Clinic Details */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col justify-between lg:col-span-5"
        >
          <div>
            <p className="text-xs font-medium tracking-wide text-[#9A7E56] dark:text-[#CDB186]">
              Visit & Contact
            </p>
            <h2
              className="mt-3 font-editorial text-4xl font-normal tracking-tight text-[#1C201E] dark:text-[#F4EFE6] sm:text-5xl"
              style={{ textWrap: 'balance' }}
            >
              {contact.clinicName}
            </h2>
            <p className="mt-3 text-sm text-[#4C524F] dark:text-[#B9BFB9]">
              {contact.hoursSummary}
            </p>

            <dl className="mt-10 divide-y divide-[#1C201E]/10 dark:divide-[#F4EFE6]/10 text-sm">
              <div className="flex items-start gap-4 py-4">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#9A7E56] dark:text-[#CDB186]" />
                <div>
                  <dt className="text-xs text-[#6B716D] dark:text-[#A4ACA6]">Clinic Address</dt>
                  <dd className="mt-1 text-[#1C201E] dark:text-[#F4EFE6]">{contact.address}</dd>
                  <dd className="text-[#545A57] dark:text-[#B5BCB7]">{contact.cityLine}</dd>
                </div>
              </div>

              <div className="flex items-start gap-4 py-4">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#9A7E56] dark:text-[#CDB186]" />
                <div>
                  <dt className="text-xs text-[#6B716D] dark:text-[#A4ACA6]">Telephone</dt>
                  <dd className="mt-1">
                    <a
                      href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}
                      className="font-mono tabular-nums text-[#1C201E] dark:text-[#F4EFE6] hover:text-[#1B3B30] dark:hover:text-[#CDB186] transition-colors"
                    >
                      {contact.phone}
                    </a>
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-4 py-4">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#9A7E56] dark:text-[#CDB186]" />
                <div>
                  <dt className="text-xs text-[#6B716D] dark:text-[#A4ACA6]">Email</dt>
                  <dd className="mt-1">
                    <a
                      href={`mailto:${contact.email}`}
                      className="text-[#1C201E] dark:text-[#F4EFE6] hover:text-[#1B3B30] dark:hover:text-[#CDB186] transition-colors"
                    >
                      {contact.email}
                    </a>
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-sm bg-[#1B3B30] px-6 py-3 text-xs font-medium tracking-wide text-[#F8F5EE] transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#142D24] dark:bg-[#CDB186] dark:text-[#111614] dark:hover:bg-[#DBC29A]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>WhatsApp Concierge</span>
              </a>
            )}
            <a
              href={externalMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-sm border border-[#1B3B30]/25 dark:border-[#F4EFE6]/20 px-5 py-3 text-xs font-medium text-[#1B3B30] dark:text-[#F4EFE6] transition-colors hover:border-[#1B3B30] dark:hover:border-[#CDB186]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Open in Google Maps</span>
            </a>
          </div>
        </motion.div>

        {/* Right: Interactive Google Maps (@vis.gl/react-google-maps) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.65, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7"
        >
          <div className="h-[420px] w-full overflow-hidden border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#EAE3D8] dark:bg-[#18201D]">
            {apiKey && !mapsQuotaExceeded ? (
              <APIProvider apiKey={apiKey} language="en" region="US">
                <GoogleMap
                  key={`${contact.mapLat}-${contact.mapLng}-${contact.mapZoom}`}
                  style={{ width: '100%', height: '100%' }}
                  defaultCenter={center}
                  defaultZoom={contact.mapZoom}
                  mapId="DEMO_MAP_ID"
                  gestureHandling="cooperative"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                >
                  <AdvancedMarker position={center} title={contact.clinicName}>
                    <Pin
                      background="#1B3B30"
                      borderColor="#CDB186"
                      glyphColor="#CDB186"
                    />
                  </AdvancedMarker>
                </GoogleMap>
              </APIProvider>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center">
                <MapPin className="h-8 w-8 text-[#9A7E56] dark:text-[#CDB186]" />
                <p className="mt-3 font-editorial text-2xl text-[#1C201E] dark:text-[#F4EFE6]">
                  {contact.clinicName}
                </p>
                <p className="mt-1 text-sm text-[#4C524F] dark:text-[#B5BCB7]">
                  {contact.address}
                </p>
                <p className="mt-1 font-mono text-xs tabular-nums text-[#6B716D] dark:text-[#A4ACA6]">
                  {contact.mapLat.toFixed(4)}, {contact.mapLng.toFixed(4)}
                </p>
                <a
                  href={externalMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-2 rounded-sm border border-[#1C201E]/20 dark:border-[#F4EFE6]/20 px-4 py-2 text-xs font-medium text-[#1C201E] dark:text-[#F4EFE6]"
                >
                  <span>Directions via Google Maps</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

