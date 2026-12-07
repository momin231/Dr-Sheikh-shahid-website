import type {
  Appointment,
  AvailabilityConfig,
  PublicSitePayload,
  TimeSlotInfo,
  Treatment,
} from './types';
import {
  computeAvailableSlots,
  generateReferenceCode,
  isSlotBookable,
} from './scheduling';

const STATIC_APPOINTMENTS_STORAGE_KEY = 'dr_sheikh_shahid_static_appointments_v1';

export const DEFAULT_PUBLIC_SITE_DATA: PublicSitePayload = {
  profile: {
    name: 'Dr. Sheikh Shahid',
    subtitle: 'Oral Implantology · Invisalign · Smile Design',
    graduationYear: '2016',
    credentials: [
      'Graduation Year: 2016',
      'Fellowship in Oral Implantology',
      'Certified Invisalign Provider',
      'Certified Smile Designer',
    ],
    introduction:
      'Dr. Sheikh Shahid approaches modern dentistry at the intersection of clinical precision and quiet aesthetic craft. Every treatment plan begins with unhurried listening, digital diagnostic analysis, and deep respect for natural facial harmony.',
    philosophy:
      'Rather than pursuing uniform, artificial results, each restoration, aligner sequence, and implant is tailored to your anatomy—preserving natural tooth structure while elevating function and confidence.',
    portraitUrl: '/assets/aistudio/Image_20261206_141039_353_3238d015.jpeg',
    clinicalPhotoUrl: '/assets/aistudio/Image_20261206_141039_256_86f3a2c6.jpeg',
    timeline: [
      {
        id: 'cred-1',
        year: '2016',
        title: 'Dental Graduation',
        detail: 'Completed foundational dental degree and entered clinical practice.',
      },
      {
        id: 'cred-2',
        year: 'Implantology',
        title: 'Fellowship in Oral Implantology',
        detail:
          'Advanced surgical and prosthetic training in contemporary dental implant rehabilitation.',
      },
      {
        id: 'cred-3',
        year: 'Orthodontics',
        title: 'Certified Invisalign Provider',
        detail:
          'Accredited in digital clear aligner biomechanics and discreet orthodontic planning.',
      },
      {
        id: 'cred-4',
        year: 'Aesthetics',
        title: 'Certified Smile Designer',
        detail:
          'Specialized training in facial-driven digital smile design and natural ceramic artistry.',
      },
    ],
  },
  treatments: [
    {
      id: 'dental-implants',
      slug: 'dental-implants',
      name: 'Dental Implants',
      category: 'Implantology',
      summary: 'Biocompatible titanium foundations paired with lifelike ceramic crowns.',
      description:
        'Guided by Dr. Sheikh Shahid’s Fellowship in Oral Implantology, single-tooth and full-arch implant restorations are planned digitally for long-term stability, bone preservation, and seamless emergence profiles.',
      durationMinutes: 60,
      imageUrl: '/src/assets/images/treatment_implants_1796542576496.jpg',
      active: true,
      sortOrder: 1,
    },
    {
      id: 'invisalign',
      slug: 'invisalign',
      name: 'Invisalign',
      category: 'Clear Orthodontics',
      summary: 'Discreet, custom-calibrated clear aligner therapy mapped in 3D.',
      description:
        'As a Certified Invisalign Provider, Dr. Sheikh Shahid designs predictable clear aligner sequences that gently align teeth and balance occlusion without interrupting your daily life.',
      durationMinutes: 45,
      imageUrl: '/src/assets/images/treatment_invisalign_1796542579404.jpg',
      active: true,
      sortOrder: 2,
    },
    {
      id: 'smile-designing',
      slug: 'smile-designing',
      name: 'Smile Designing',
      category: 'Bespoke Aesthetics',
      summary: 'Facial-proportion digital blueprints previewed before treatment begins.',
      description:
        'Combining photography, proportion mapping, and tactile mock-ups, Certified Smile Designer Dr. Sheikh Shahid collaborates with you to preview subtle, natural-looking harmony tailored to your expressions.',
      durationMinutes: 60,
      imageUrl: '/src/assets/images/hero_editorial_smile_1796542577318.jpg',
      active: true,
      sortOrder: 3,
    },
    {
      id: 'cosmetic-dentistry',
      slug: 'cosmetic-dentistry',
      name: 'Cosmetic Dentistry',
      category: 'Aesthetic Care',
      summary: 'Ultra-thin porcelain veneers, conservative bonding, and gentle brightening.',
      description:
        'Minimally invasive aesthetic refinements focused on natural enamel translucency, balanced contour, and refined shade matching under studio lighting.',
      durationMinutes: 45,
      imageUrl: '/src/assets/images/smile_gallery_portrait_1796542580864.jpg',
      active: true,
      sortOrder: 4,
    },
    {
      id: 'restorative-dentistry',
      slug: 'restorative-dentistry',
      name: 'Restorative Dentistry',
      category: 'Functional Rehabilitation',
      summary: 'Durable ceramic crowns, inlays, and precision bite rehabilitation.',
      description:
        'Thoughtfully engineered restorations that repair worn, fractured, or compromised teeth—restoring comfortable chewing function alongside indistinguishable natural appearance.',
      durationMinutes: 45,
      imageUrl: '/src/assets/images/clinic_interior_atelier_1796542580268.jpg',
      active: true,
      sortOrder: 5,
    },
    {
      id: 'general-dental-care',
      slug: 'general-dental-care',
      name: 'General Dental Care',
      category: 'Preventive Wellness',
      summary: 'Comprehensive diagnostic exams, gentle hygiene, and preventive stewardship.',
      description:
        'Calm, thorough routine consultations designed to protect gum health, monitor enamel longevity, and keep your smile healthy through every stage of life.',
      durationMinutes: 45,
      imageUrl: '/assets/aistudio/Image_20261206_141039_256_86f3a2c6.jpeg',
      active: true,
      sortOrder: 6,
    },
  ],
  gallery: [
    {
      id: 'gal-1',
      title: 'Editorial Smile Harmony Study',
      category: 'Smile Designing',
      description:
        'Illustrative aesthetic tone and facial proportion preview tailored to natural enamel translucency.',
      beforeImageUrl: '/src/assets/images/hero_editorial_smile_1796542577318.jpg',
      afterImageUrl: '/src/assets/images/hero_editorial_smile_1796542577318.jpg',
      beforeToneFilter: 'saturate(0.75) contrast(0.92) sepia(0.18) brightness(0.92)',
      patientConsentVerified: true,
      published: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'gal-2',
      title: 'Ceramic Implant & Prosthetic Finish',
      category: 'Dental Implants',
      description:
        'Studio demonstration of natural porcelain translucency and precision prosthetic emergence profile.',
      beforeImageUrl: '/src/assets/images/treatment_implants_1796542576496.jpg',
      afterImageUrl: '/src/assets/images/treatment_implants_1796542576496.jpg',
      beforeToneFilter: 'saturate(0.55) contrast(0.9) brightness(0.9)',
      patientConsentVerified: true,
      published: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'gal-3',
      title: 'Clear Aligner Aesthetic Balance',
      category: 'Invisalign',
      description:
        'Illustrative cosmetic lighting study showcasing natural enamel reflection after alignment.',
      beforeImageUrl: '/src/assets/images/smile_gallery_portrait_1796542580864.jpg',
      afterImageUrl: '/src/assets/images/smile_gallery_portrait_1796542580864.jpg',
      beforeToneFilter: 'saturate(0.7) sepia(0.16) brightness(0.91)',
      patientConsentVerified: true,
      published: true,
      createdAt: '2026-01-01T00:00:00.000Z',
    },
  ],
  testimonials: [],
  contact: {
    clinicName: 'Dr. Sheikh Shahid Dental Atelier',
    address: 'Srinagar, Jammu & Kashmir',
    cityLine: 'Private Dental Practice · Exact clinic details provided upon appointment confirmation',
    phone: '+91 90000 00000',
    email: 'appointments@drsheikhshahid.com',
    whatsappNumber: '+919000000000',
    mapLat: 34.0837,
    mapLng: 74.7973,
    mapZoom: 13,
    hoursSummary: 'Monday – Saturday · By Appointment',
  },
  availability: {
    slotDurationMinutes: 45,
    weeklySchedule: [
      { dayOfWeek: 0, dayName: 'Sunday', enabled: false, start: '10:00', end: '16:00' },
      { dayOfWeek: 1, dayName: 'Monday', enabled: true, start: '09:30', end: '18:00' },
      { dayOfWeek: 2, dayName: 'Tuesday', enabled: true, start: '09:30', end: '18:00' },
      { dayOfWeek: 3, dayName: 'Wednesday', enabled: true, start: '09:30', end: '18:00' },
      { dayOfWeek: 4, dayName: 'Thursday', enabled: true, start: '09:30', end: '18:00' },
      { dayOfWeek: 5, dayName: 'Friday', enabled: true, start: '09:30', end: '18:00' },
      { dayOfWeek: 6, dayName: 'Saturday', enabled: true, start: '10:00', end: '16:00' },
    ],
    breaks: [{ id: 'brk-lunch', label: 'Midday Clinical Break', start: '13:00', end: '14:00' }],
    blockedDates: [],
  },
  mediaAssets: [],
};

function readStaticAppointments(): Appointment[] {
  try {
    const raw = window.localStorage.getItem(STATIC_APPOINTMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Appointment[]) : [];
  } catch {
    return [];
  }
}

function saveStaticAppointments(list: Appointment[]): void {
  try {
    window.localStorage.setItem(STATIC_APPOINTMENTS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota restrictions
  }
}

export function getStaticFallbackSlots(
  date: string,
  availability: AvailabilityConfig,
  durationMinutes?: number,
): { slots: TimeSlotInfo[]; closedReason?: string } {
  const existing = readStaticAppointments();
  const result = computeAvailableSlots(date, availability, existing, durationMinutes);
  return { slots: result.slots, closedReason: result.closedReason };
}

export function createStaticFallbackAppointment(input: {
  treatment: Treatment;
  date: string;
  timeSlot: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  message: string;
  availability: AvailabilityConfig;
}): { ok: true; appointment: Appointment } | { ok: false; error: string } {
  const existing = readStaticAppointments();
  const check = isSlotBookable(
    input.date,
    input.timeSlot,
    input.availability,
    existing,
    input.treatment.durationMinutes,
  );
  if (!check.ok) {
    return { ok: false, error: check.reason || 'Selected time slot is no longer available.' };
  }

  const now = new Date().toISOString();
  const appointment: Appointment = {
    id: `static-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    referenceCode: generateReferenceCode(input.date, existing.length + 1),
    treatmentId: input.treatment.id,
    treatmentName: input.treatment.name,
    date: input.date,
    timeSlot: input.timeSlot,
    durationMinutes: input.treatment.durationMinutes,
    patientName: input.patientName,
    patientPhone: input.patientPhone,
    patientEmail: input.patientEmail,
    message: input.message,
    status: 'Pending',
    internalNotes: '',
    createdAt: now,
    updatedAt: now,
  };

  saveStaticAppointments([appointment, ...existing]);
  return { ok: true, appointment };
}
