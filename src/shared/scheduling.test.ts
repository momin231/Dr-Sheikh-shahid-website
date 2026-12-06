import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAvailableSlots,
  isSlotBookable,
  timeToMinutes,
  minutesToTime,
  formatTime12h,
  isValidDateString,
  buildWhatsAppLink,
} from './scheduling';
import type { Appointment, AvailabilityConfig } from './types';

const sampleAvailability: AvailabilityConfig = {
  slotDurationMinutes: 45,
  weeklySchedule: [
    { dayOfWeek: 0, dayName: 'Sunday', enabled: false, start: '10:00', end: '16:00' },
    { dayOfWeek: 1, dayName: 'Monday', enabled: true, start: '09:30', end: '17:00' },
    { dayOfWeek: 2, dayName: 'Tuesday', enabled: true, start: '09:30', end: '17:00' },
    { dayOfWeek: 3, dayName: 'Wednesday', enabled: true, start: '09:30', end: '17:00' },
    { dayOfWeek: 4, dayName: 'Thursday', enabled: true, start: '09:30', end: '17:00' },
    { dayOfWeek: 5, dayName: 'Friday', enabled: true, start: '09:30', end: '17:00' },
    { dayOfWeek: 6, dayName: 'Saturday', enabled: true, start: '10:00', end: '14:00' },
  ],
  breaks: [{ id: 'lunch', label: 'Midday Break', start: '13:00', end: '14:00' }],
  blockedDates: [{ id: 'hol1', date: '2026-12-25', reason: 'Clinic Holiday' }],
};

const existingBooking: Appointment = {
  id: 'appt-1',
  referenceCode: 'DSS-261207-001',
  treatmentId: 'dental-implants',
  treatmentName: 'Dental Implants',
  date: '2026-12-07', // Monday
  timeSlot: '10:15',
  durationMinutes: 45,
  patientName: 'Amina Farooq',
  patientPhone: '+15550101',
  patientEmail: 'amina@example.com',
  message: 'Implant consultation',
  status: 'Confirmed',
  internalNotes: '',
  createdAt: '2026-12-05T10:00:00Z',
  updatedAt: '2026-12-05T10:00:00Z',
};

test('time conversions and formatting work accurately', () => {
  assert.equal(timeToMinutes('09:30'), 570);
  assert.equal(minutesToTime(570), '09:30');
  assert.equal(formatTime12h('09:30'), '9:30 AM');
  assert.equal(formatTime12h('14:15'), '2:15 PM');
  assert.equal(isValidDateString('2026-12-07'), true);
  assert.equal(isValidDateString('2026-02-30'), false);
});

test('blocked holiday dates return zero slots with reason', () => {
  const result = computeAvailableSlots('2026-12-25', sampleAvailability, []);
  assert.equal(result.slots.length, 0);
  assert.match(result.closedReason ?? '', /Clinic Holiday/);
});

test('disabled day of week (Sunday) returns closed reason', () => {
  // 2026-12-06 is a Sunday
  const result = computeAvailableSlots('2026-12-06', sampleAvailability, []);
  assert.equal(result.slots.length, 0);
  assert.match(result.closedReason ?? '', /closed/i);
});

test('excludes clinic break windows and prevents double booking', () => {
  const result = computeAvailableSlots('2026-12-07', sampleAvailability, [existingBooking]);
  const times = result.slots.map((s) => s.time);

  // Break 13:00-14:00 must exclude overlapping 12:30 (12:30-13:15) and 13:15 (13:15-14:00)
  assert.equal(times.includes('12:30'), false);
  assert.equal(times.includes('13:15'), false);

  // 10:15 slot is booked and must be marked unavailable
  const slot1015 = result.slots.find((s) => s.time === '10:15');
  assert.ok(slot1015);
  assert.equal(slot1015.available, false);
  assert.equal(slot1015.reason, 'booked');

  // Double-booking check must reject 10:15
  const conflict = isSlotBookable('2026-12-07', '10:15', sampleAvailability, [existingBooking]);
  assert.equal(conflict.ok, false);

  // Adjacent open slot 11:00 must be bookable
  const open = isSlotBookable('2026-12-07', '11:00', sampleAvailability, [existingBooking]);
  assert.equal(open.ok, true);
});

test('cancelled appointments free up their slot for new bookings', () => {
  const cancelled: Appointment = { ...existingBooking, status: 'Cancelled' };
  const check = isSlotBookable('2026-12-07', '10:15', sampleAvailability, [cancelled]);
  assert.equal(check.ok, true);
});

test('rescheduling excludes current appointment ID from conflict check', () => {
  const check = isSlotBookable(
    '2026-12-07',
    '10:15',
    sampleAvailability,
    [existingBooking],
    45,
    existingBooking.id,
  );
  assert.equal(check.ok, true);
});

test('WhatsApp link sanitizes phone and encodes message', () => {
  const link = buildWhatsAppLink('+1 (555) 234-5678', 'Hello Dr. Shahid');
  assert.equal(link, 'https://wa.me/15552345678?text=Hello%20Dr.%20Shahid');
});
