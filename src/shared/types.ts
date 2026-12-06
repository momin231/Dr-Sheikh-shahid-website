export type AppointmentStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';

export interface CredentialMilestone {
  id: string;
  year: string;
  title: string;
  detail: string;
}

export interface DoctorProfile {
  name: string;
  subtitle: string;
  graduationYear: string;
  credentials: string[];
  introduction: string;
  philosophy: string;
  portraitUrl: string;
  clinicalPhotoUrl?: string;
  timeline: CredentialMilestone[];
}

export interface Treatment {
  id: string;
  slug: string;
  name: string;
  category: string;
  summary: string;
  description: string;
  durationMinutes: number;
  imageUrl: string;
  active: boolean;
  sortOrder: number;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: string;
  description: string;
  beforeImageUrl: string;
  afterImageUrl: string;
  beforeToneFilter?: string;
  patientConsentVerified: boolean;
  published: boolean;
  createdAt: string;
}

export interface Testimonial {
  id: string;
  patientName: string;
  treatmentName: string;
  quote: string;
  visitDate: string;
  consentVerified: boolean;
  published: boolean;
  createdAt: string;
}

export interface ClinicContact {
  clinicName: string;
  address: string;
  cityLine: string;
  phone: string;
  email: string;
  whatsappNumber: string;
  mapLat: number;
  mapLng: number;
  mapZoom: number;
  hoursSummary: string;
}

export interface DaySchedule {
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  dayName: string;
  enabled: boolean;
  start: string; // HH:mm
  end: string; // HH:mm
}

export interface BreakWindow {
  id: string;
  label: string;
  start: string; // HH:mm
  end: string; // HH:mm
}

export interface BlockedDate {
  id: string;
  date: string; // YYYY-MM-DD
  reason: string;
}

export interface AvailabilityConfig {
  slotDurationMinutes: number;
  weeklySchedule: DaySchedule[];
  breaks: BreakWindow[];
  blockedDates: BlockedDate[];
}

export interface Appointment {
  id: string;
  referenceCode: string;
  treatmentId: string;
  treatmentName: string;
  date: string; // YYYY-MM-DD
  timeSlot: string; // HH:mm
  durationMinutes: number;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  message: string;
  status: AppointmentStatus;
  internalNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationLog {
  id: string;
  appointmentId: string;
  recipientType: 'doctor' | 'patient';
  channel: 'email' | 'whatsapp';
  recipient: string;
  subject: string;
  body: string;
  status: 'sent' | 'logged' | 'failed';
  provider: string;
  whatsappUrl?: string;
  createdAt: string;
}

export interface StudioMediaAsset {
  id: string;
  kind: 'image' | 'music';
  title: string;
  prompt: string;
  model: string;
  specLabel: string;
  dataUrl: string;
  notes?: string;
  createdAt: string;
}

export interface TimeSlotInfo {
  time: string; // HH:mm
  label: string; // e.g. 10:00 AM
  available: boolean;
  reason?: 'booked' | 'break' | 'past';
}

export interface PublicSitePayload {
  profile: DoctorProfile;
  treatments: Treatment[];
  gallery: GalleryItem[];
  testimonials: Testimonial[];
  contact: ClinicContact;
  availability: AvailabilityConfig;
  mediaAssets: StudioMediaAsset[];
}

export interface DashboardMetrics {
  total: number;
  today: number;
  pending: number;
  confirmed: number;
  completed: number;
  cancelled: number;
}

export interface AdminDashboardPayload {
  metrics: DashboardMetrics;
  appointments: Appointment[];
  availability: AvailabilityConfig;
  profile: DoctorProfile;
  treatments: Treatment[];
  gallery: GalleryItem[];
  testimonials: Testimonial[];
  contact: ClinicContact;
  notifications: NotificationLog[];
  mediaAssets: StudioMediaAsset[];
}
