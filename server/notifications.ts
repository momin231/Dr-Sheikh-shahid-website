import crypto from 'node:crypto';
import type { Appointment, ClinicContact, NotificationLog } from '../src/shared/types.ts';
import { buildWhatsAppLink, formatTime12h } from '../src/shared/scheduling.ts';

interface DispatchArgs {
  appointment: Appointment;
  contact: ClinicContact;
  event: 'requested' | 'confirmed' | 'cancelled' | 'rescheduled';
}

async function sendViaResend(to: string, subject: string, text: string): Promise<{ ok: boolean; provider: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim() || 'appointments@drsheikhshahid.com';
  if (!apiKey) {
    return { ok: false, provider: 'local-log' };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        text,
      }),
    });
    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      console.error('Resend email dispatch failed:', response.status, errBody);
      return { ok: false, provider: 'resend' };
    }
    return { ok: true, provider: 'resend' };
  } catch (err) {
    console.error('Resend email dispatch error:', err);
    return { ok: false, provider: 'resend' };
  }
}

export async function dispatchAppointmentNotification({
  appointment,
  contact,
  event,
}: DispatchArgs): Promise<NotificationLog> {
  const slotLabel = formatTime12h(appointment.timeSlot);
  const now = new Date().toISOString();

  if (event === 'requested') {
    const doctorEmail = process.env.DOCTOR_NOTIFICATION_EMAIL?.trim() || contact.email;
    const subject = `New Appointment Request · ${appointment.patientName} (${appointment.date} at ${slotLabel})`;
    const body = [
      `New appointment request received for ${contact.clinicName}.`,
      `Reference: ${appointment.referenceCode}`,
      `Patient: ${appointment.patientName}`,
      `Phone: ${appointment.patientPhone}`,
      `Email: ${appointment.patientEmail}`,
      `Treatment: ${appointment.treatmentName}`,
      `Requested Slot: ${appointment.date} at ${slotLabel}`,
      appointment.message ? `Notes: ${appointment.message}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const sent = await sendViaResend(doctorEmail, subject, body);
    return {
      id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
      appointmentId: appointment.id,
      recipientType: 'doctor',
      channel: 'email',
      recipient: doctorEmail,
      subject,
      body,
      status: sent.provider === 'resend' ? (sent.ok ? 'sent' : 'failed') : 'logged',
      provider: sent.provider,
      whatsappUrl: buildWhatsAppLink(
        contact.whatsappNumber,
        `New booking request ${appointment.referenceCode}: ${appointment.patientName} for ${appointment.treatmentName} on ${appointment.date} at ${slotLabel}.`,
      ),
      createdAt: now,
    };
  }

  const statusHeadline =
    event === 'confirmed'
      ? 'Your Appointment Is Confirmed'
      : event === 'cancelled'
        ? 'Your Appointment Update (Cancelled)'
        : 'Your Appointment Has Been Rescheduled';

  const subject = `${statusHeadline} · Dr. Sheikh Shahid (${appointment.referenceCode})`;
  const body = [
    `Dear ${appointment.patientName},`,
    '',
    event === 'confirmed'
      ? `Your appointment with Dr. Sheikh Shahid for ${appointment.treatmentName} is confirmed for ${appointment.date} at ${slotLabel}.`
      : event === 'cancelled'
        ? `Your appointment (${appointment.referenceCode}) for ${appointment.treatmentName} on ${appointment.date} at ${slotLabel} has been cancelled. Please reach out if you would like to arrange another time.`
        : `Your appointment with Dr. Sheikh Shahid for ${appointment.treatmentName} has been rescheduled to ${appointment.date} at ${slotLabel}.`,
    '',
    `Clinic: ${contact.clinicName}`,
    `Phone: ${contact.phone}`,
    `Reference: ${appointment.referenceCode}`,
  ].join('\n');

  const sent = await sendViaResend(appointment.patientEmail, subject, body);

  return {
    id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
    appointmentId: appointment.id,
    recipientType: 'patient',
    channel: 'email',
    recipient: appointment.patientEmail,
    subject,
    body,
    status: sent.provider === 'resend' ? (sent.ok ? 'sent' : 'failed') : 'logged',
    provider: sent.provider,
    whatsappUrl: buildWhatsAppLink(
      appointment.patientPhone,
      `Hello ${appointment.patientName}, this is ${contact.clinicName}. ${statusHeadline}: ${appointment.treatmentName} on ${appointment.date} at ${slotLabel} (Ref: ${appointment.referenceCode}).`,
    ),
    createdAt: now,
  };
}
