import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  Appointment,
  AvailabilityConfig,
  ClinicContact,
  DoctorProfile,
  GalleryItem,
  NotificationLog,
  StudioMediaAsset,
  Testimonial,
  Treatment,
} from '../src/shared/types.ts';

export interface ClinicDatabase {
  profile: DoctorProfile;
  treatments: Treatment[];
  gallery: GalleryItem[];
  testimonials: Testimonial[];
  contact: ClinicContact;
  availability: AvailabilityConfig;
  appointments: Appointment[];
  notifications: NotificationLog[];
  mediaAssets: StudioMediaAsset[];
  adminAuth: {
    passwordHash: string | null;
    passwordSalt: string | null;
    claimedAt: string | null;
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'clinic-store.json');

// Curated photography & Dr. Sheikh Shahid's real doctor portraits
export const SEED_IMAGES = {
  doctorPortrait: '/assets/aistudio/Image_20261206_141039_353_3238d015.jpeg',
  doctorClinical: '/assets/aistudio/Image_20261206_141039_256_86f3a2c6.jpeg',
  editorialSmile: '/src/assets/images/hero_editorial_smile_1796542577318.jpg',
  implants: '/src/assets/images/treatment_implants_1796542576496.jpg',
  invisalign: '/src/assets/images/treatment_invisalign_1796542579404.jpg',
  clinicAtelier: '/src/assets/images/clinic_interior_atelier_1796542580268.jpg',
  galleryPortrait: '/src/assets/images/smile_gallery_portrait_1796542580864.jpg',
};

function buildInitialDatabase(): ClinicDatabase {
  const now = new Date().toISOString();
  return {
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
      portraitUrl: SEED_IMAGES.doctorPortrait,
      clinicalPhotoUrl: SEED_IMAGES.doctorClinical,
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
          detail: 'Advanced surgical and prosthetic training in contemporary dental implant rehabilitation.',
        },
        {
          id: 'cred-3',
          year: 'Orthodontics',
          title: 'Certified Invisalign Provider',
          detail: 'Accredited in digital clear aligner biomechanics and discreet orthodontic planning.',
        },
        {
          id: 'cred-4',
          year: 'Aesthetics',
          title: 'Certified Smile Designer',
          detail: 'Specialized training in facial-driven digital smile design and natural ceramic artistry.',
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
        imageUrl: SEED_IMAGES.implants,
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
        imageUrl: SEED_IMAGES.invisalign,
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
        imageUrl: SEED_IMAGES.editorialSmile,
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
        imageUrl: SEED_IMAGES.galleryPortrait,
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
        imageUrl: SEED_IMAGES.clinicAtelier,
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
        imageUrl: SEED_IMAGES.doctorClinical,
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
          'Illustrative aesthetic tone & proportion preview. Upload consented patient before-and-after cases directly from the Admin Portal.',
        beforeImageUrl: SEED_IMAGES.editorialSmile,
        afterImageUrl: SEED_IMAGES.editorialSmile,
        beforeToneFilter: 'saturate(0.75) contrast(0.92) sepia(0.18) brightness(0.92)',
        patientConsentVerified: true,
        published: true,
        createdAt: now,
      },
      {
        id: 'gal-2',
        title: 'Ceramic Implant & Prosthetic Finish',
        category: 'Dental Implants',
        description:
          'Studio demonstration of natural porcelain translucency and precision prosthetic emergence profile.',
        beforeImageUrl: SEED_IMAGES.implants,
        afterImageUrl: SEED_IMAGES.implants,
        beforeToneFilter: 'grayscale(0.6) contrast(0.9) brightness(0.88)',
        patientConsentVerified: true,
        published: true,
        createdAt: now,
      },
      {
        id: 'gal-3',
        title: 'Clear Aligner Aesthetic Balance',
        category: 'Invisalign',
        description:
          'Illustrative cosmetic lighting study showcasing natural enamel reflection after alignment.',
        beforeImageUrl: SEED_IMAGES.galleryPortrait,
        afterImageUrl: SEED_IMAGES.galleryPortrait,
        beforeToneFilter: 'saturate(0.7) sepia(0.16) brightness(0.91)',
        patientConsentVerified: true,
        published: true,
        createdAt: now,
      },
    ],
    // Strictly empty by default: never publish fabricated reviews.
    // Verified patient reviews can be added & published by Dr. Sheikh Shahid in /admin.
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
        { dayOfWeek: 6, dayName: 'Saturday', enabled: true, start: '10:00', end: '15:00' },
      ],
      breaks: [
        { id: 'brk-lunch', label: 'Midday Break', start: '13:15', end: '14:15' },
      ],
      blockedDates: [],
    },
    appointments: [],
    notifications: [],
    mediaAssets: [],
    adminAuth: {
      passwordHash: null,
      passwordSalt: null,
      claimedAt: null,
    },
  };
}

let cachedDb: ClinicDatabase | null = null;
let lockTail: Promise<void> = Promise.resolve();

export function readDb(): ClinicDatabase {
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      cachedDb = JSON.parse(raw) as ClinicDatabase;
      return cachedDb;
    } catch (err) {
      console.error('Failed to parse clinic-store.json, initializing fresh store:', err);
    }
  }
  cachedDb = buildInitialDatabase();
  persistDb(cachedDb);
  return cachedDb;
}

export function persistDb(db: ClinicDatabase): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  cachedDb = db;
}

export async function withDbLock<T>(fn: (db: ClinicDatabase) => Promise<T> | T): Promise<T> {
  const prev = lockTail;
  let release!: () => void;
  lockTail = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;
  try {
    const db = readDb();
    const result = await fn(db);
    persistDb(db);
    return result;
  } finally {
    release();
  }
}

// --- Secure Admin Authentication (scrypt + in-memory Bearer sessions) ---
const activeSessions = new Map<string, { createdAt: number; expiresAt: number }>();
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifySecret(input: string, expectedHash: string, salt: string): boolean {
  const candidate = crypto.scryptSync(input, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function verifyEnvPassword(input: string, envPass: string): boolean {
  const a = crypto.createHash('sha256').update(input).digest();
  const b = crypto.createHash('sha256').update(envPass).digest();
  return crypto.timingSafeEqual(a, b);
}

export function createSessionToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  activeSessions.set(token, { createdAt: now, expiresAt: now + SESSION_TTL_MS });
  return token;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const session = activeSessions.get(token);
  if (!session) return false;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    return false;
  }
  return true;
}

export function revokeSessionToken(token: string | undefined): void {
  if (token) activeSessions.delete(token);
}
