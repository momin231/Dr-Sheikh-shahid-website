import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, MessageCircle } from 'lucide-react';
import type {
  Appointment,
  AvailabilityConfig,
  ClinicContact,
  TimeSlotInfo,
  Treatment,
} from '../shared/types';
import {
  buildWhatsAppLink,
  formatTime12h,
  getNextAvailableDates,
} from '../shared/scheduling';
import {
  createStaticFallbackAppointment,
  getStaticFallbackSlots,
} from '../shared/defaultSiteData';

interface BookingSectionProps {
  treatments: Treatment[];
  availability: AvailabilityConfig;
  contact: ClinicContact;
  preselectedTreatmentId: string;
  onBookingCreated: () => void;
}

function formatDateChip(iso: string): { weekday: string; day: string; month: string } {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return {
    weekday: dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
    day: String(d),
    month: dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
  };
}

export function BookingSection({
  treatments,
  availability,
  contact,
  preselectedTreatmentId,
  onBookingCreated,
}: BookingSectionProps) {
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const upcomingDates = useMemo(
    () => getNextAvailableDates(todayIso, availability, 10),
    [todayIso, availability],
  );

  const [treatmentId, setTreatmentId] = useState(
    preselectedTreatmentId || treatments[0]?.id || '',
  );
  const [selectedDate, setSelectedDate] = useState(upcomingDates[0] || todayIso);
  const [slots, setSlots] = useState<TimeSlotInfo[]>([]);
  const [closedReason, setClosedReason] = useState<string | undefined>();
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState('');

  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedAppt, setConfirmedAppt] = useState<Appointment | null>(null);

  useEffect(() => {
    if (preselectedTreatmentId && treatments.some((t) => t.id === preselectedTreatmentId)) {
      setTreatmentId(preselectedTreatmentId);
    } else if (!treatmentId && treatments[0]) {
      setTreatmentId(treatments[0].id);
    }
  }, [preselectedTreatmentId, treatments, treatmentId]);

  useEffect(() => {
    if (!selectedDate && upcomingDates[0]) {
      setSelectedDate(upcomingDates[0]);
    }
  }, [selectedDate, upcomingDates]);

  const fetchSlots = useCallback(
    async (date: string, tId: string) => {
      if (!date) return;
      setLoadingSlots(true);
      setErrorMsg('');
      const selectedDuration = treatments.find((t) => t.id === tId)?.durationMinutes;
      const applySlots = (nextSlots: TimeSlotInfo[], reason?: string) => {
        setSlots(nextSlots);
        setClosedReason(reason);
        setSelectedSlot((prev) => {
          const stillOpen = nextSlots.some((s) => s.time === prev && s.available);
          return stillOpen ? prev : '';
        });
      };
      try {
        const params = new URLSearchParams({ date });
        if (tId) params.set('treatmentId', tId);
        const res = await fetch(`/api/public/slots?${params.toString()}`);
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          const fallback = getStaticFallbackSlots(date, availability, selectedDuration);
          applySlots(fallback.slots, fallback.closedReason);
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || 'Unable to load available time slots.');
          setSlots([]);
          setClosedReason(undefined);
        } else {
          applySlots(data.slots || [], data.closedReason);
        }
      } catch {
        const fallback = getStaticFallbackSlots(date, availability, selectedDuration);
        applySlots(fallback.slots, fallback.closedReason);
      } finally {
        setLoadingSlots(false);
      }
    },
    [availability, treatments],
  );

  useEffect(() => {
    fetchSlots(selectedDate, treatmentId);
  }, [selectedDate, treatmentId, fetchSlots]);

  const selectedTreatment = treatments.find((t) => t.id === treatmentId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!treatmentId) {
      setErrorMsg('Please select a treatment.');
      return;
    }
    if (!selectedDate) {
      setErrorMsg('Please select an appointment date.');
      return;
    }
    if (!selectedSlot) {
      setErrorMsg('Please select an available time slot.');
      return;
    }
    if (patientName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (patientPhone.trim().length < 6) {
      setErrorMsg('Please enter a valid contact phone number.');
      return;
    }
    if (!patientEmail.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    const completeStaticBooking = () => {
      if (!selectedTreatment) {
        setErrorMsg('Please select a treatment.');
        return;
      }
      const result = createStaticFallbackAppointment({
        treatment: selectedTreatment,
        date: selectedDate,
        timeSlot: selectedSlot,
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim(),
        patientEmail: patientEmail.trim(),
        message: message.trim(),
        availability,
      });
      if (!result.ok) {
        setErrorMsg(result.error);
        fetchSlots(selectedDate, treatmentId);
        return;
      }
      setConfirmedAppt(result.appointment);
      setSelectedSlot('');
      setPatientName('');
      setPatientPhone('');
      setPatientEmail('');
      setMessage('');
      fetchSlots(selectedDate, treatmentId);
    };
    try {
      const res = await fetch('/api/public/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          treatmentId,
          date: selectedDate,
          timeSlot: selectedSlot,
          patientName: patientName.trim(),
          patientPhone: patientPhone.trim(),
          patientEmail: patientEmail.trim(),
          message: message.trim(),
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        completeStaticBooking();
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not complete your booking request.');
        // Refresh slots immediately in case of concurrent conflict
        fetchSlots(selectedDate, treatmentId);
        return;
      }

      setConfirmedAppt(data.appointment);
      setSelectedSlot('');
      setPatientName('');
      setPatientPhone('');
      setPatientEmail('');
      setMessage('');
      onBookingCreated();
      fetchSlots(selectedDate, treatmentId);
    } catch {
      setErrorMsg('Network error submitting booking request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="booking"
      data-testid="booking-section"
      className="theme-surface scroll-mt-16 border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 bg-[#EFEAE0]/75 dark:bg-[#151B18] px-6 py-24 lg:px-10 lg:py-32"
    >
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Left Editorial Summary */}
          <div className="lg:col-span-4">
            <p className="text-xs font-medium tracking-wide text-[#9A7E56] dark:text-[#CDB186]">
              Private Appointment Request
            </p>
            <h2
              className="mt-3 font-editorial text-4xl font-normal tracking-tight text-[#1C201E] dark:text-[#F4EFE6] sm:text-5xl"
              style={{ textWrap: 'balance' }}
            >
              Reserve Your Consultation
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#4C524F] dark:text-[#B9BFB9]">
              Select your preferred treatment, date, and open time slot. Availability updates in
              real time directly from Dr. Sheikh Shahid’s clinic schedule to guarantee dedicated
              chair time.
            </p>

            <div className="mt-10 space-y-5 border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 pt-6 text-sm">
              <div>
                <p className="text-xs font-medium text-[#9A7E56] dark:text-[#CDB186]">
                  Selected Treatment
                </p>
                <p className="mt-1 font-semibold text-[#1C201E] dark:text-[#F4EFE6]">
                  {selectedTreatment?.name || 'Choose a treatment'}
                </p>
                {selectedTreatment && (
                  <p className="mt-0.5 font-mono text-xs tabular-nums text-[#545A57] dark:text-[#B5BCB7]">
                    {selectedTreatment.durationMinutes} minutes · {selectedTreatment.category}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-[#9A7E56] dark:text-[#CDB186]">Clinic Hours</p>
                <p className="mt-1 text-[#484E4B] dark:text-[#C8CEC9]">{contact.hoursSummary}</p>
              </div>
            </div>
          </div>

          {/* Right Interactive Booking Engine */}
          <div className="lg:col-span-8">
            {confirmedAppt ? (
              <div
                data-testid="booking-confirmation"
                className="theme-surface border border-[#1B3B30]/35 dark:border-[#CDB186]/45 bg-[#FCFBF8] dark:bg-[#18201D] p-8 sm:p-10"
              >
                <div className="flex items-start gap-4">
                  <CheckCircle2 className="mt-1 h-6 w-6 shrink-0 text-[#1B3B30] dark:text-[#CDB186]" />
                  <div className="w-full">
                    <p className="text-xs font-medium tracking-wide text-[#9A7E56] dark:text-[#CDB186]">
                      Booking Request Received · Status: {confirmedAppt.status}
                    </p>
                    <h3 className="mt-2 font-editorial text-3xl font-normal text-[#1C201E] dark:text-[#F4EFE6]">
                      Thank you, {confirmedAppt.patientName}.
                    </h3>
                    <p className="mt-2 text-sm text-[#4C524F] dark:text-[#B9BFB9]">
                      Dr. Sheikh Shahid’s clinic has been notified and your selected time slot has
                      been reserved pending confirmation.
                    </p>

                    <dl className="mt-6 grid grid-cols-1 gap-4 border-y border-[#1C201E]/10 dark:border-[#F4EFE6]/10 py-5 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-xs text-[#6B716D] dark:text-[#A4ACA6]">Reference</dt>
                        <dd className="mt-1 font-mono font-medium tabular-nums text-[#1C201E] dark:text-[#F4EFE6]">
                          {confirmedAppt.referenceCode}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#6B716D] dark:text-[#A4ACA6]">Treatment</dt>
                        <dd className="mt-1 font-medium text-[#1C201E] dark:text-[#F4EFE6]">
                          {confirmedAppt.treatmentName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#6B716D] dark:text-[#A4ACA6]">Date & Time</dt>
                        <dd className="mt-1 font-mono tabular-nums text-[#1C201E] dark:text-[#F4EFE6]">
                          {confirmedAppt.date} · {formatTime12h(confirmedAppt.timeSlot)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#6B716D] dark:text-[#A4ACA6]">Contact</dt>
                        <dd className="mt-1 text-[#1C201E] dark:text-[#F4EFE6]">
                          {confirmedAppt.patientEmail}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-6 flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => setConfirmedAppt(null)}
                        className="rounded-sm bg-[#1B3B30] px-6 py-2.5 text-xs font-medium tracking-wide text-[#F8F5EE] hover:bg-[#142D24] dark:bg-[#CDB186] dark:text-[#111614] dark:hover:bg-[#DBC29A] transition-colors cursor-pointer"
                      >
                        Book Another Appointment
                      </button>

                      {contact.whatsappNumber && (
                        <a
                          href={buildWhatsAppLink(
                            contact.whatsappNumber,
                            `Hello Dr. Sheikh Shahid's Clinic, I just requested appointment ${confirmedAppt.referenceCode} for ${confirmedAppt.treatmentName} on ${confirmedAppt.date} at ${formatTime12h(confirmedAppt.timeSlot)}.`,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-sm border border-[#1C201E]/20 dark:border-[#F4EFE6]/20 px-5 py-2.5 text-xs font-medium text-[#1C201E] dark:text-[#F4EFE6] hover:border-[#1B3B30] dark:hover:border-[#CDB186]"
                        >
                          <MessageCircle className="h-3.5 w-3.5 text-[#1B3B30] dark:text-[#CDB186]" />
                          <span>Message Clinic on WhatsApp</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="theme-surface space-y-8 border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#FCFBF8] dark:bg-[#18201D] p-6 sm:p-10"
              >
                {/* 1. Treatment Selector */}
                <div>
                  <label
                    htmlFor="booking-treatment"
                    className="block text-xs font-medium tracking-wide text-[#4C524F] dark:text-[#C4CAC5]"
                  >
                    1. Select Treatment
                  </label>
                  <select
                    id="booking-treatment"
                    value={treatmentId}
                    onChange={(e) => setTreatmentId(e.target.value)}
                    className="mt-2 w-full rounded-sm border border-[#1C201E]/18 dark:border-[#F4EFE6]/18 bg-[#F8F5EE] dark:bg-[#111614] px-4 py-3 text-sm text-[#1C201E] dark:text-[#F4EFE6] focus:border-[#1B3B30] dark:focus:border-[#CDB186] focus:outline-none"
                  >
                    {treatments.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.durationMinutes} min)
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Date Selection */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="booking-date"
                      className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#4C524F] dark:text-[#C4CAC5]"
                    >
                      <Calendar className="h-3.5 w-3.5 text-[#9A7E56] dark:text-[#CDB186]" />
                      2. Choose Date
                    </label>
                    <input
                      id="booking-date"
                      type="date"
                      min={todayIso}
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="rounded-sm border border-[#1C201E]/18 dark:border-[#F4EFE6]/18 bg-[#F8F5EE] dark:bg-[#111614] px-3 py-1.5 font-mono text-xs tabular-nums text-[#1C201E] dark:text-[#F4EFE6] focus:border-[#1B3B30] dark:focus:border-[#CDB186] focus:outline-none"
                    />
                  </div>

                  {/* Quick Upcoming Open Dates */}
                  <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-10">
                    {upcomingDates.map((iso) => {
                      const parts = formatDateChip(iso);
                      const active = selectedDate === iso;
                      return (
                        <button
                          key={iso}
                          type="button"
                          onClick={() => setSelectedDate(iso)}
                          aria-pressed={active}
                          className={`flex flex-col items-center rounded-sm border px-2 py-2 text-center transition-colors cursor-pointer ${
                            active
                              ? 'border-[#1B3B30] bg-[#1B3B30] text-[#F8F5EE] dark:border-[#CDB186] dark:bg-[#CDB186] dark:text-[#111614]'
                              : 'border-[#1C201E]/15 dark:border-[#F4EFE6]/15 bg-[#F8F5EE] dark:bg-[#111614] text-[#484E4B] dark:text-[#C4CAC5] hover:border-[#1B3B30]/60 dark:hover:border-[#CDB186]/60'
                          }`}
                        >
                          <span className="text-[10px] opacity-80">{parts.weekday}</span>
                          <span className="font-mono text-sm font-medium tabular-nums">
                            {parts.day}
                          </span>
                          <span className="text-[10px] opacity-75">{parts.month}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Live Available Time Slots */}
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#4C524F] dark:text-[#C4CAC5]">
                      <Clock className="h-3.5 w-3.5 text-[#9A7E56] dark:text-[#CDB186]" />
                      3. Available Time Slots
                    </span>
                    <span className="font-mono text-xs tabular-nums text-[#6B716D] dark:text-[#A4ACA6]">
                      {slots.filter((s) => s.available).length} open
                    </span>
                  </div>

                  {loadingSlots ? (
                    <p className="mt-3 text-sm text-[#545A57] dark:text-[#B5BCB7]">
                      Checking live availability...
                    </p>
                  ) : closedReason ? (
                    <p className="mt-3 border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#F8F5EE] dark:bg-[#111614] px-4 py-3 text-sm text-[#545A57] dark:text-[#B5BCB7]">
                      {closedReason}
                    </p>
                  ) : slots.length === 0 ? (
                    <p className="mt-3 border border-[#1C201E]/12 dark:border-[#F4EFE6]/12 bg-[#F8F5EE] dark:bg-[#111614] px-4 py-3 text-sm text-[#545A57] dark:text-[#B5BCB7]">
                      No slots available on this date. Please select another day.
                    </p>
                  ) : (
                    <div
                      data-testid="booking-slots-grid"
                      className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
                    >
                      {slots.map((slot) => {
                        const isSelected = selectedSlot === slot.time;
                        return (
                          <button
                            key={slot.time}
                            type="button"
                            disabled={!slot.available}
                            onClick={() => setSelectedSlot(slot.time)}
                            data-slot-time={slot.time}
                            data-slot-available={slot.available ? 'true' : 'false'}
                            className={`rounded-sm border px-3 py-2.5 font-mono text-xs tabular-nums transition-colors whitespace-nowrap ${
                              !slot.available
                                ? 'cursor-not-allowed border-[#1C201E]/10 dark:border-[#F4EFE6]/10 bg-[#EAE4D9]/70 dark:bg-[#1F2723] text-[#8E9490] line-through'
                                : isSelected
                                  ? 'cursor-pointer border-[#1B3B30] bg-[#1B3B30] text-[#F8F5EE] dark:border-[#CDB186] dark:bg-[#CDB186] dark:text-[#111614]'
                                  : 'cursor-pointer border-[#1C201E]/18 dark:border-[#F4EFE6]/18 bg-[#F8F5EE] dark:bg-[#111614] text-[#1C201E] dark:text-[#F4EFE6] hover:border-[#1B3B30] dark:hover:border-[#CDB186]'
                            }`}
                          >
                            {slot.label}
                            {!slot.available ? ' · Reserved' : ''}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 4. Patient Information */}
                <div className="space-y-4 border-t border-[#1C201E]/10 dark:border-[#F4EFE6]/10 pt-6">
                  <p className="text-xs font-medium tracking-wide text-[#4C524F] dark:text-[#C4CAC5]">
                    4. Your Contact Details
                  </p>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="patient-name"
                        className="block text-xs text-[#545A57] dark:text-[#B5BCB7]"
                      >
                        Full Name *
                      </label>
                      <input
                        id="patient-name"
                        type="text"
                        required
                        value={patientName}
                        onChange={(e) => setPatientName(e.target.value)}
                        placeholder="Your full name"
                        className="mt-1.5 w-full rounded-sm border border-[#1C201E]/18 dark:border-[#F4EFE6]/18 bg-[#F8F5EE] dark:bg-[#111614] px-4 py-2.5 text-sm text-[#1C201E] dark:text-[#F4EFE6] focus:border-[#1B3B30] dark:focus:border-[#CDB186] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="patient-phone"
                        className="block text-xs text-[#545A57] dark:text-[#B5BCB7]"
                      >
                        Phone / WhatsApp *
                      </label>
                      <input
                        id="patient-phone"
                        type="tel"
                        required
                        value={patientPhone}
                        onChange={(e) => setPatientPhone(e.target.value)}
                        placeholder="+91 90000 00000"
                        className="mt-1.5 w-full rounded-sm border border-[#1C201E]/18 dark:border-[#F4EFE6]/18 bg-[#F8F5EE] dark:bg-[#111614] px-4 py-2.5 text-sm text-[#1C201E] dark:text-[#F4EFE6] focus:border-[#1B3B30] dark:focus:border-[#CDB186] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="patient-email"
                      className="block text-xs text-[#545A57] dark:text-[#B5BCB7]"
                    >
                      Email Address *
                    </label>
                    <input
                      id="patient-email"
                      type="email"
                      required
                      value={patientEmail}
                      onChange={(e) => setPatientEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="mt-1.5 w-full rounded-sm border border-[#1C201E]/18 dark:border-[#F4EFE6]/18 bg-[#F8F5EE] dark:bg-[#111614] px-4 py-2.5 text-sm text-[#1C201E] dark:text-[#F4EFE6] focus:border-[#1B3B30] dark:focus:border-[#CDB186] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="patient-message"
                      className="block text-xs text-[#545A57] dark:text-[#B5BCB7]"
                    >
                      Notes or Clinical Goals (Optional)
                    </label>
                    <textarea
                      id="patient-message"
                      rows={3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Share any questions, smile goals, or preferred communication notes..."
                      className="mt-1.5 w-full rounded-sm border border-[#1C201E]/18 dark:border-[#F4EFE6]/18 bg-[#F8F5EE] dark:bg-[#111614] px-4 py-2.5 text-sm text-[#1C201E] dark:text-[#F4EFE6] focus:border-[#1B3B30] dark:focus:border-[#CDB186] focus:outline-none"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <p
                    role="alert"
                    className="border border-red-800/30 bg-red-50/80 dark:bg-red-950/40 px-4 py-3 text-sm text-red-900 dark:text-red-200"
                  >
                    {errorMsg}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <p className="text-xs text-[#646B67] dark:text-[#A4ACA6]">
                    No payment is charged online. You will receive confirmation directly from our
                    practice.
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-sm bg-[#1B3B30] px-8 py-3.5 text-sm font-medium tracking-wide text-[#F8F5EE] transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#142D24] disabled:opacity-50 dark:bg-[#CDB186] dark:text-[#111614] dark:hover:bg-[#DBC29A] whitespace-nowrap cursor-pointer"
                  >
                    {submitting ? 'Submitting Request...' : 'Submit Booking Request'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
