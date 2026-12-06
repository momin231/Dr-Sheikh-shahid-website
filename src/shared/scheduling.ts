import type { Appointment, AvailabilityConfig, TimeSlotInfo } from './types';

export function timeToMinutes(hhmm: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return -1;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.floor(totalMinutes)));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function formatTime12h(hhmm: string): string {
  const mins = timeToMinutes(hhmm);
  if (mins < 0) return hhmm;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function getDayOfWeekFromDateString(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function intervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  return startA < endB && startB < endA;
}

export interface SlotComputationResult {
  date: string;
  closedReason?: string;
  slots: TimeSlotInfo[];
}

/**
 * Computes slots for a given YYYY-MM-DD date respecting:
 * - Blocked dates / holidays
 * - Doctor's working days & hours
 * - Configured break windows
 * - Existing non-cancelled bookings (prevents double booking)
 */
export function computeAvailableSlots(
  dateStr: string,
  availability: AvailabilityConfig,
  appointments: Appointment[],
  requestedDurationMinutes?: number,
  excludeAppointmentId?: string,
): SlotComputationResult {
  if (!isValidDateString(dateStr)) {
    return { date: dateStr, closedReason: 'Please choose a valid date.', slots: [] };
  }

  const blocked = availability.blockedDates.find((b) => b.date === dateStr);
  if (blocked) {
    return {
      date: dateStr,
      closedReason: blocked.reason ? `Clinic unavailable: ${blocked.reason}` : 'Clinic is closed on this date.',
      slots: [],
    };
  }

  const dayOfWeek = getDayOfWeekFromDateString(dateStr);
  const dayConfig = availability.weeklySchedule.find((d) => d.dayOfWeek === dayOfWeek);
  if (!dayConfig || !dayConfig.enabled) {
    return {
      date: dateStr,
      closedReason: 'Clinic is closed on this day of the week.',
      slots: [],
    };
  }

  const workStart = timeToMinutes(dayConfig.start);
  const workEnd = timeToMinutes(dayConfig.end);
  const step = Math.max(15, availability.slotDurationMinutes || 45);
  const duration = Math.max(15, requestedDurationMinutes || step);

  if (workStart < 0 || workEnd <= workStart) {
    return { date: dateStr, closedReason: 'No working hours configured for this day.', slots: [] };
  }

  const activeBookings = appointments.filter(
    (appt) =>
      appt.date === dateStr &&
      appt.status !== 'Cancelled' &&
      appt.id !== excludeAppointmentId,
  );

  const slots: TimeSlotInfo[] = [];

  for (let start = workStart; start + duration <= workEnd; start += step) {
    const end = start + duration;
    const time = minutesToTime(start);

    const overlapsBreak = availability.breaks.some((brk) => {
      const bStart = timeToMinutes(brk.start);
      const bEnd = timeToMinutes(brk.end);
      return bStart >= 0 && bEnd > bStart && intervalsOverlap(start, end, bStart, bEnd);
    });

    if (overlapsBreak) {
      continue;
    }

    const overlapsBooking = activeBookings.some((appt) => {
      const aStart = timeToMinutes(appt.timeSlot);
      const aDur = Math.max(15, appt.durationMinutes || step);
      return aStart >= 0 && intervalsOverlap(start, end, aStart, aStart + aDur);
    });

    slots.push({
      time,
      label: formatTime12h(time),
      available: !overlapsBooking,
      reason: overlapsBooking ? 'booked' : undefined,
    });
  }

  return { date: dateStr, slots };
}

export function isSlotBookable(
  dateStr: string,
  timeSlot: string,
  availability: AvailabilityConfig,
  appointments: Appointment[],
  requestedDurationMinutes?: number,
  excludeAppointmentId?: string,
): { ok: boolean; reason?: string } {
  const result = computeAvailableSlots(
    dateStr,
    availability,
    appointments,
    requestedDurationMinutes,
    excludeAppointmentId,
  );
  if (result.closedReason) {
    return { ok: false, reason: result.closedReason };
  }
  const match = result.slots.find((s) => s.time === timeSlot);
  if (!match) {
    return { ok: false, reason: 'Selected time is outside working hours or during a clinic break.' };
  }
  if (!match.available) {
    return { ok: false, reason: 'This time slot has already been reserved. Please select another slot.' };
  }
  return { ok: true };
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function generateReferenceCode(dateStr: string, seq: number): string {
  const compact = dateStr.replace(/-/g, '').slice(2);
  return `DSS-${compact}-${String(seq).padStart(3, '0')}`;
}

export function getNextAvailableDates(
  fromDateStr: string,
  availability: AvailabilityConfig,
  count = 14,
): string[] {
  if (!isValidDateString(fromDateStr)) return [];
  const [y, m, d] = fromDateStr.split('-').map(Number);
  const cursor = new Date(Date.UTC(y, m - 1, d));
  const dates: string[] = [];

  for (let i = 0; i < 60 && dates.length < count; i++) {
    const iso = cursor.toISOString().slice(0, 10);
    const blocked = availability.blockedDates.some((b) => b.date === iso);
    const dow = cursor.getUTCDay();
    const dayCfg = availability.weeklySchedule.find((s) => s.dayOfWeek === dow);
    if (!blocked && dayCfg?.enabled) {
      dates.push(iso);
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dates;
}
