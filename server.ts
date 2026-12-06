import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  computeAvailableSlots,
  generateReferenceCode,
  isSlotBookable,
  isValidDateString,
} from './src/shared/scheduling.ts';
import type { Appointment, AppointmentStatus, DashboardMetrics } from './src/shared/types.ts';
import {
  createSessionToken,
  hashPassword,
  readDb,
  revokeSessionToken,
  verifyEnvPassword,
  verifySecret,
  verifySessionToken,
  withDbLock,
} from './server/store.ts';
import { dispatchAppointmentNotification } from './server/notifications.ts';
import { generateClinicMusic, generateStudioImage } from './server/gemini.ts';

const app = express();
const PORT = 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'data', 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

app.use(express.json({ limit: '15mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

function getBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const token = getBearerToken(req);
  if (!verifySessionToken(token)) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

function isSafeImageOrPath(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/uploads/')
  ) {
    return true;
  }
  if (trimmed.startsWith('data:image/jpeg;base64,') || trimmed.startsWith('data:image/png;base64,') || trimmed.startsWith('data:image/webp;base64,')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function saveDataImageToUploads(dataUrl: string): string {
  const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) {
    throw new Error('Unsupported image format. Use JPEG, PNG, or WebP.');
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.byteLength > 8 * 1024 * 1024) {
    throw new Error('Uploaded image exceeds 8 MB limit.');
  }
  const filename = `img-${crypto.randomUUID()}.${ext}`;
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload path.');
  }
  fs.writeFileSync(resolved, buffer);
  return `/uploads/${filename}`;
}

function normalizeImageInput(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith('data:image/')) {
    return saveDataImageToUploads(trimmed);
  }
  if (!isSafeImageOrPath(trimmed)) {
    throw new Error('Invalid image URL.');
  }
  return trimmed;
}

// ---------------- PUBLIC API ROUTES ----------------

app.get('/api/public/site', (_req, res) => {
  const db = readDb();
  res.json({
    profile: db.profile,
    treatments: db.treatments
      .filter((t) => t.active)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    gallery: db.gallery.filter((g) => g.published && g.patientConsentVerified),
    testimonials: db.testimonials.filter((t) => t.published && t.consentVerified),
    contact: db.contact,
    availability: db.availability,
    mediaAssets: db.mediaAssets.slice(0, 12),
  });
});

app.get('/api/public/slots', (req, res) => {
  const date = String(req.query.date || '').trim();
  const treatmentId = String(req.query.treatmentId || '').trim();
  const excludeAppointmentId = String(req.query.excludeAppointmentId || '').trim() || undefined;

  if (!isValidDateString(date)) {
    res.status(400).json({ error: 'Valid YYYY-MM-DD date is required.' });
    return;
  }

  const db = readDb();
  const treatment = db.treatments.find((t) => t.id === treatmentId);
  const duration = treatment?.durationMinutes || db.availability.slotDurationMinutes;
  const result = computeAvailableSlots(
    date,
    db.availability,
    db.appointments,
    duration,
    excludeAppointmentId,
  );
  res.json(result);
});

const createBookingSchema = z.object({
  treatmentId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeSlot: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  patientName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  patientPhone: z.string().trim().min(6, 'Please enter a valid phone number.').max(40),
  patientEmail: z.string().trim().email('Please enter a valid email address.').max(160),
  message: z.string().trim().max(1000).optional().default(''),
});

app.post('/api/public/appointments', async (req, res) => {
  const parsed = createBookingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please check your booking details.',
    });
    return;
  }

  const input = parsed.data;
  try {
    const created = await withDbLock(async (db) => {
      const treatment = db.treatments.find((t) => t.id === input.treatmentId && t.active);
      if (!treatment) {
        throw Object.assign(new Error('Selected treatment is not available.'), { status: 400 });
      }

      const check = isSlotBookable(
        input.date,
        input.timeSlot,
        db.availability,
        db.appointments,
        treatment.durationMinutes,
      );
      if (!check.ok) {
        throw Object.assign(new Error(check.reason || 'Time slot is unavailable.'), { status: 409 });
      }

      const now = new Date().toISOString();
      const sameDayCount = db.appointments.filter((a) => a.date === input.date).length + 1;
      const appointment: Appointment = {
        id: `appt-${crypto.randomUUID().slice(0, 10)}`,
        referenceCode: generateReferenceCode(input.date, sameDayCount),
        treatmentId: treatment.id,
        treatmentName: treatment.name,
        date: input.date,
        timeSlot: input.timeSlot,
        durationMinutes: treatment.durationMinutes,
        patientName: input.patientName,
        patientPhone: input.patientPhone,
        patientEmail: input.patientEmail,
        message: input.message,
        status: 'Pending',
        internalNotes: '',
        createdAt: now,
        updatedAt: now,
      };

      db.appointments.unshift(appointment);

      const ntf = await dispatchAppointmentNotification({
        appointment,
        contact: db.contact,
        event: 'requested',
      });
      db.notifications.unshift(ntf);

      return appointment;
    });

    res.status(201).json({ appointment: created });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status || 500;
    const message = err instanceof Error ? err.message : 'Unable to submit booking request.';
    res.status(status).json({ error: message });
  }
});

// ---------------- ADMIN AUTH ROUTES ----------------

app.get('/api/admin/auth/status', (req, res) => {
  const db = readDb();
  const envManaged = Boolean(process.env.ADMIN_PASSWORD?.trim());
  const setupRequired = !envManaged && !db.adminAuth.passwordHash;
  const authenticated = verifySessionToken(getBearerToken(req));
  res.json({ setupRequired, envManaged, authenticated });
});

const adminSetupSchema = z.object({
  password: z.string().min(8, 'Admin password must be at least 8 characters.').max(128),
});

app.post('/api/admin/auth/setup', async (req, res) => {
  if (process.env.ADMIN_PASSWORD?.trim()) {
    res.status(409).json({ error: 'Admin password is managed via server environment.' });
    return;
  }

  const parsed = adminSetupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password.' });
    return;
  }

  try {
    const token = await withDbLock((db) => {
      if (db.adminAuth.passwordHash) {
        throw Object.assign(new Error('Admin portal has already been initialized. Please sign in.'), {
          status: 409,
        });
      }
      const { hash, salt } = hashPassword(parsed.data.password);
      db.adminAuth = {
        passwordHash: hash,
        passwordSalt: salt,
        claimedAt: new Date().toISOString(),
      };
      return createSessionToken();
    });
    res.status(201).json({ token });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status || 500;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Setup failed.' });
  }
});

app.post('/api/admin/auth/login', (req, res) => {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password) {
    res.status(400).json({ error: 'Password is required.' });
    return;
  }

  const envPass = process.env.ADMIN_PASSWORD?.trim();
  if (envPass) {
    if (!verifyEnvPassword(password, envPass)) {
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }
    res.json({ token: createSessionToken() });
    return;
  }

  const db = readDb();
  if (!db.adminAuth.passwordHash || !db.adminAuth.passwordSalt) {
    res.status(409).json({ error: 'Admin portal password has not been set up yet.' });
    return;
  }

  const valid = verifySecret(password, db.adminAuth.passwordHash, db.adminAuth.passwordSalt);
  if (!valid) {
    res.status(401).json({ error: 'Incorrect admin password.' });
    return;
  }

  res.json({ token: createSessionToken() });
});

app.post('/api/admin/auth/logout', (req, res) => {
  revokeSessionToken(getBearerToken(req));
  res.json({ ok: true });
});

// ---------------- PROTECTED ADMIN ROUTES ----------------

function computeMetrics(appointments: Appointment[]): DashboardMetrics {
  const todayIso = new Date().toISOString().slice(0, 10);
  return {
    total: appointments.length,
    today: appointments.filter((a) => a.date === todayIso && a.status !== 'Cancelled').length,
    pending: appointments.filter((a) => a.status === 'Pending').length,
    confirmed: appointments.filter((a) => a.status === 'Confirmed').length,
    completed: appointments.filter((a) => a.status === 'Completed').length,
    cancelled: appointments.filter((a) => a.status === 'Cancelled').length,
  };
}

app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
  const db = readDb();
  res.json({
    metrics: computeMetrics(db.appointments),
    appointments: db.appointments,
    availability: db.availability,
    profile: db.profile,
    treatments: [...db.treatments].sort((a, b) => a.sortOrder - b.sortOrder),
    gallery: db.gallery,
    testimonials: db.testimonials,
    contact: db.contact,
    notifications: db.notifications.slice(0, 50),
    mediaAssets: db.mediaAssets,
  });
});

const patchAppointmentSchema = z.object({
  status: z.enum(['Pending', 'Confirmed', 'Completed', 'Cancelled']).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  timeSlot: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional(),
  internalNotes: z.string().max(2000).optional(),
});

app.patch('/api/admin/appointments/:id', requireAdmin, async (req, res) => {
  const parsed = patchAppointmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update payload.' });
    return;
  }

  try {
    const result = await withDbLock(async (db) => {
      const appt = db.appointments.find((a) => a.id === req.params.id);
      if (!appt) {
        throw Object.assign(new Error('Appointment not found.'), { status: 404 });
      }

      const nextDate = parsed.data.date ?? appt.date;
      const nextTime = parsed.data.timeSlot ?? appt.timeSlot;
      const nextStatus: AppointmentStatus = parsed.data.status ?? appt.status;
      const rescheduled = nextDate !== appt.date || nextTime !== appt.timeSlot;
      const statusChanged = nextStatus !== appt.status;

      if (rescheduled || (statusChanged && nextStatus !== 'Cancelled')) {
        const check = isSlotBookable(
          nextDate,
          nextTime,
          db.availability,
          db.appointments,
          appt.durationMinutes,
          appt.id,
        );
        if (!check.ok && rescheduled) {
          throw Object.assign(new Error(check.reason || 'New slot conflicts with another booking.'), {
            status: 409,
          });
        }
      }

      appt.date = nextDate;
      appt.timeSlot = nextTime;
      appt.status = nextStatus;
      if (parsed.data.internalNotes !== undefined) {
        appt.internalNotes = parsed.data.internalNotes;
      }
      appt.updatedAt = new Date().toISOString();

      let notification = null;
      if (rescheduled) {
        notification = await dispatchAppointmentNotification({
          appointment: appt,
          contact: db.contact,
          event: 'rescheduled',
        });
        db.notifications.unshift(notification);
      } else if (statusChanged && (nextStatus === 'Confirmed' || nextStatus === 'Cancelled')) {
        notification = await dispatchAppointmentNotification({
          appointment: appt,
          contact: db.contact,
          event: nextStatus === 'Confirmed' ? 'confirmed' : 'cancelled',
        });
        db.notifications.unshift(notification);
      }

      return { appointment: appt, notification };
    });

    res.json(result);
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status || 500;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Update failed.' });
  }
});

app.delete('/api/admin/appointments/:id', requireAdmin, async (req, res) => {
  await withDbLock((db) => {
    db.appointments = db.appointments.filter((a) => a.id !== req.params.id);
  });
  res.json({ ok: true });
});

const availabilitySchema = z.object({
  slotDurationMinutes: z.number().int().min(15).max(180),
  weeklySchedule: z.array(
    z.object({
      dayOfWeek: z.number().int().min(0).max(6),
      dayName: z.string().min(1),
      enabled: z.boolean(),
      start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
      end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    }),
  ),
  breaks: z.array(
    z.object({
      id: z.string().min(1),
      label: z.string().min(1).max(80),
      start: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
      end: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
    }),
  ),
  blockedDates: z.array(
    z.object({
      id: z.string().min(1),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      reason: z.string().max(160),
    }),
  ),
});

app.put('/api/admin/availability', requireAdmin, async (req, res) => {
  const parsed = availabilitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid availability settings.' });
    return;
  }
  const updated = await withDbLock((db) => {
    db.availability = parsed.data;
    return db.availability;
  });
  res.json({ availability: updated });
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  subtitle: z.string().trim().min(2).max(180),
  graduationYear: z.string().trim().min(4).max(20),
  credentials: z.array(z.string().trim().min(2).max(160)).min(1),
  introduction: z.string().trim().min(10).max(1500),
  philosophy: z.string().trim().min(10).max(1500),
  portraitUrl: z.string().trim().min(1),
  timeline: z.array(
    z.object({
      id: z.string().min(1),
      year: z.string().trim().min(1).max(40),
      title: z.string().trim().min(2).max(140),
      detail: z.string().trim().min(2).max(400),
    }),
  ),
});

app.put('/api/admin/profile', requireAdmin, async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
    return;
  }
  try {
    const portraitUrl = normalizeImageInput(parsed.data.portraitUrl);
    const updated = await withDbLock((db) => {
      db.profile = { ...parsed.data, portraitUrl };
      return db.profile;
    });
    res.json({ profile: updated });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid profile image.' });
  }
});

const treatmentSchema = z.object({
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(80),
  summary: z.string().trim().min(5).max(300),
  description: z.string().trim().min(10).max(1500),
  durationMinutes: z.number().int().min(15).max(240),
  imageUrl: z.string().trim().min(1),
  active: z.boolean().default(true),
});

app.post('/api/admin/treatments', requireAdmin, async (req, res) => {
  const parsed = treatmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid treatment.' });
    return;
  }
  try {
    const imageUrl = normalizeImageInput(parsed.data.imageUrl);
    const created = await withDbLock((db) => {
      const slug = parsed.data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const item = {
        id: `${slug || 'treatment'}-${crypto.randomUUID().slice(0, 6)}`,
        slug: slug || 'treatment',
        ...parsed.data,
        imageUrl,
        sortOrder: db.treatments.length + 1,
      };
      db.treatments.push(item);
      return item;
    });
    res.status(201).json({ treatment: created });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid image.' });
  }
});

app.put('/api/admin/treatments/:id', requireAdmin, async (req, res) => {
  const parsed = treatmentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid treatment.' });
    return;
  }
  try {
    const imageUrl = normalizeImageInput(parsed.data.imageUrl);
    const updated = await withDbLock((db) => {
      const idx = db.treatments.findIndex((t) => t.id === req.params.id);
      if (idx === -1) throw Object.assign(new Error('Treatment not found.'), { status: 404 });
      db.treatments[idx] = { ...db.treatments[idx], ...parsed.data, imageUrl };
      return db.treatments[idx];
    });
    res.json({ treatment: updated });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status || 400;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Update failed.' });
  }
});

app.delete('/api/admin/treatments/:id', requireAdmin, async (req, res) => {
  await withDbLock((db) => {
    db.treatments = db.treatments.filter((t) => t.id !== req.params.id);
  });
  res.json({ ok: true });
});

const gallerySchema = z.object({
  title: z.string().trim().min(2).max(140),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).default(''),
  beforeImageUrl: z.string().trim().min(1),
  afterImageUrl: z.string().trim().min(1),
  beforeToneFilter: z.string().max(200).optional(),
  patientConsentVerified: z.boolean(),
  published: z.boolean(),
});

app.post('/api/admin/gallery', requireAdmin, async (req, res) => {
  const parsed = gallerySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid gallery item.' });
    return;
  }
  if (parsed.data.published && !parsed.data.patientConsentVerified) {
    res.status(400).json({
      error: 'Patient photographic consent must be verified before publishing to the Smile Gallery.',
    });
    return;
  }
  try {
    const beforeImageUrl = normalizeImageInput(parsed.data.beforeImageUrl);
    const afterImageUrl = normalizeImageInput(parsed.data.afterImageUrl);
    const created = await withDbLock((db) => {
      const item = {
        id: `gal-${crypto.randomUUID().slice(0, 8)}`,
        ...parsed.data,
        beforeImageUrl,
        afterImageUrl,
        createdAt: new Date().toISOString(),
      };
      db.gallery.unshift(item);
      return item;
    });
    res.status(201).json({ item: created });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Image upload failed.' });
  }
});

app.put('/api/admin/gallery/:id', requireAdmin, async (req, res) => {
  const parsed = gallerySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid gallery item.' });
    return;
  }
  if (parsed.data.published && !parsed.data.patientConsentVerified) {
    res.status(400).json({
      error: 'Patient photographic consent must be verified before publishing.',
    });
    return;
  }
  try {
    const beforeImageUrl = normalizeImageInput(parsed.data.beforeImageUrl);
    const afterImageUrl = normalizeImageInput(parsed.data.afterImageUrl);
    const updated = await withDbLock((db) => {
      const idx = db.gallery.findIndex((g) => g.id === req.params.id);
      if (idx === -1) throw Object.assign(new Error('Gallery item not found.'), { status: 404 });
      db.gallery[idx] = { ...db.gallery[idx], ...parsed.data, beforeImageUrl, afterImageUrl };
      return db.gallery[idx];
    });
    res.json({ item: updated });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status || 400;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Update failed.' });
  }
});

app.delete('/api/admin/gallery/:id', requireAdmin, async (req, res) => {
  await withDbLock((db) => {
    db.gallery = db.gallery.filter((g) => g.id !== req.params.id);
  });
  res.json({ ok: true });
});

const testimonialSchema = z.object({
  patientName: z.string().trim().min(2).max(120),
  treatmentName: z.string().trim().min(2).max(120),
  quote: z.string().trim().min(10).max(1000),
  visitDate: z.string().trim().min(4).max(40),
  consentVerified: z.boolean(),
  published: z.boolean(),
});

app.post('/api/admin/testimonials', requireAdmin, async (req, res) => {
  const parsed = testimonialSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid testimonial.' });
    return;
  }
  if (parsed.data.published && !parsed.data.consentVerified) {
    res.status(400).json({ error: 'Verified patient consent is required to publish a review.' });
    return;
  }
  const created = await withDbLock((db) => {
    const item = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      createdAt: new Date().toISOString(),
    };
    db.testimonials.unshift(item);
    return item;
  });
  res.status(201).json({ testimonial: created });
});

app.delete('/api/admin/testimonials/:id', requireAdmin, async (req, res) => {
  await withDbLock((db) => {
    db.testimonials = db.testimonials.filter((t) => t.id !== req.params.id);
  });
  res.json({ ok: true });
});

const contactSchema = z.object({
  clinicName: z.string().trim().min(2).max(160),
  address: z.string().trim().min(4).max(300),
  cityLine: z.string().trim().min(2).max(200),
  phone: z.string().trim().min(5).max(40),
  email: z.string().trim().email().max(160),
  whatsappNumber: z.string().trim().min(5).max(40),
  mapLat: z.number().min(-90).max(90),
  mapLng: z.number().min(-180).max(180),
  mapZoom: z.number().int().min(1).max(20),
  hoursSummary: z.string().trim().min(2).max(160),
});

app.put('/api/admin/contact', requireAdmin, async (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid contact information.' });
    return;
  }
  const updated = await withDbLock((db) => {
    db.contact = parsed.data;
    return db.contact;
  });
  res.json({ contact: updated });
});

// ---------------- STUDIO MEDIA GENERATION (GEMINI IMAGE 1K/2K/4K & LYRIA MUSIC) ----------------

const studioImageSchema = z.object({
  title: z.string().trim().min(2).max(120).default('Clinic Editorial Visual'),
  prompt: z.string().trim().min(8, 'Please describe the visual you want to generate.').max(1200),
  imageSize: z.enum(['1K', '2K', '4K']).default('2K'),
  aspectRatio: z.enum(['1:1', '3:4', '4:3', '16:9']).default('4:3'),
});

app.post('/api/studio/generate-image', async (req, res) => {
  const parsed = studioImageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid image request.' });
    return;
  }

  try {
    const generated = await generateStudioImage(parsed.data);
    const savedPath = saveDataImageToUploads(generated.dataUrl);
    const asset = await withDbLock((db) => {
      const item = {
        id: `med-${crypto.randomUUID().slice(0, 8)}`,
        kind: 'image' as const,
        title: parsed.data.title,
        prompt: parsed.data.prompt,
        model: generated.model,
        specLabel: `${parsed.data.imageSize} · ${parsed.data.aspectRatio}`,
        dataUrl: savedPath,
        notes: generated.notes,
        createdAt: new Date().toISOString(),
      };
      db.mediaAssets.unshift(item);
      return item;
    });
    res.status(201).json({ asset });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Image generation failed.';
    const isAuthOrQuota = /API_KEY|PERMISSION_DENIED|RESOURCE_EXHAUSTED|403|429|quota/i.test(msg);
    res.status(isAuthOrQuota ? 402 : 500).json({
      error: isAuthOrQuota
        ? 'High-resolution image generation (gemini-3-pro-image-preview) requires a billing-enabled Gemini API key in Settings > Secrets.'
        : msg,
    });
  }
});

const studioMusicSchema = z.object({
  title: z.string().trim().min(2).max(120).default('Atelier Lounge Soundscape'),
  prompt: z.string().trim().min(8, 'Please describe the clinic ambiance music.').max(1000),
  mode: z.enum(['clip', 'full']).default('clip'),
});

app.post('/api/studio/generate-music', async (req, res) => {
  const parsed = studioMusicSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid music request.' });
    return;
  }

  try {
    const generated = await generateClinicMusic(parsed.data);
    const asset = await withDbLock((db) => {
      const item = {
        id: `aud-${crypto.randomUUID().slice(0, 8)}`,
        kind: 'music' as const,
        title: parsed.data.title,
        prompt: parsed.data.prompt,
        model: generated.model,
        specLabel: parsed.data.mode === 'full' ? 'Full Track · Lyria Pro' : '30s Clip · Lyria Clip',
        dataUrl: generated.dataUrl,
        notes: generated.notes,
        createdAt: new Date().toISOString(),
      };
      db.mediaAssets.unshift(item);
      return item;
    });
    res.status(201).json({ asset });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Music generation failed.';
    const isAuthOrQuota = /API_KEY|PERMISSION_DENIED|RESOURCE_EXHAUSTED|403|429|quota/i.test(msg);
    res.status(isAuthOrQuota ? 402 : 500).json({
      error: isAuthOrQuota
        ? 'Lyria music generation requires a billing-enabled Gemini API key in Settings > Secrets.'
        : msg,
    });
  }
});

// ---------------- VITE / STATIC SPA SERVING ----------------

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist', 'index.html'));

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dr. Sheikh Shahid Dental Atelier running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
