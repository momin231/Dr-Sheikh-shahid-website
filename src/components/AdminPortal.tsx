import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Calendar as CalendarIcon,
  Check,
  Clock,
  FileEdit,
  LayoutList,
  Lock,
  LogOut,
  MessageCircle,
  Moon,
  Plus,
  Save,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AdminDashboardPayload,
  Appointment,
  AppointmentStatus,
  AvailabilityConfig,
  TimeSlotInfo,
} from '../shared/types';
import { buildWhatsAppLink, formatTime12h } from '../shared/scheduling';
import { AdminContentManager } from './AdminContentManager';

interface AdminPortalProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onExitAdmin: () => void;
  onPublicDataChanged: () => void;
}

type AdminTab = 'appointments' | 'availability' | 'content' | 'notifications';

export function AdminPortal({
  isDark,
  onToggleTheme,
  onExitAdmin,
  onPublicDataChanged,
}: AdminPortalProps) {
  // Keep admin token strictly in React memory (never localStorage)
  const [token, setToken] = useState<string>('');
  const [setupRequired, setSetupRequired] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState('');

  const [dashboard, setDashboard] = useState<AdminDashboardPayload | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('appointments');
  const [apptView, setApptView] = useState<'table' | 'calendar'>('table');

  // Appointment filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterTreatment, setFilterTreatment] = useState('All');
  const [filterStatus, setFilterStatus] = useState<AppointmentStatus | 'All'>('All');

  // Appointment Detail / Reschedule Drawer
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [reschedDate, setReschedDate] = useState('');
  const [reschedSlot, setReschedSlot] = useState('');
  const [reschedSlots, setReschedSlots] = useState<TimeSlotInfo[]>([]);
  const [drawerMsg, setDrawerMsg] = useState('');

  // Availability Draft
  const [availDraft, setAvailDraft] = useState<AvailabilityConfig | null>(null);
  const [newBreak, setNewBreak] = useState({ label: 'Afternoon Break', start: '15:30', end: '16:00' });
  const [newBlock, setNewBlock] = useState({ date: '', reason: 'Clinic Holiday' });
  const [availMsg, setAvailMsg] = useState('');

  useEffect(() => {
    fetch('/api/admin/auth/status')
      .then((r) => r.json())
      .then((d) => {
        setSetupRequired(Boolean(d.setupRequired));
      })
      .catch(() => {})
      .finally(() => setAuthLoading(false));
  }, []);

  const loadDashboard = useCallback(
    async (activeToken: string) => {
      if (!activeToken) return;
      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      if (res.status === 401) {
        setToken('');
        setDashboard(null);
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as AdminDashboardPayload;
        setDashboard(data);
        setAvailDraft(data.availability);
        onPublicDataChanged();
      }
    },
    [onPublicDataChanged],
  );

  useEffect(() => {
    if (token) {
      loadDashboard(token);
    }
  }, [token, loadDashboard]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (setupRequired) {
      if (passwordInput.length < 8) {
        setAuthError('Please choose a password of at least 8 characters.');
        return;
      }
      if (passwordInput !== confirmPasswordInput) {
        setAuthError('Passwords do not match.');
        return;
      }
      const res = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Could not initialize admin portal.');
        return;
      }
      setSetupRequired(false);
      setPasswordInput('');
      setConfirmPasswordInput('');
      setToken(data.token);
      return;
    }

    const res = await fetch('/api/admin/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: passwordInput }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error || 'Incorrect password.');
      return;
    }
    setPasswordInput('');
    setToken(data.token);
  };

  const handleLogout = async () => {
    if (token) {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    setToken('');
    setDashboard(null);
  };

  const openAppointmentDrawer = (appt: Appointment) => {
    setSelectedAppt(appt);
    setNotesDraft(appt.internalNotes);
    setReschedDate(appt.date);
    setReschedSlot(appt.timeSlot);
    setDrawerMsg('');
  };

  useEffect(() => {
    if (!selectedAppt || !reschedDate) return;
    const params = new URLSearchParams({
      date: reschedDate,
      treatmentId: selectedAppt.treatmentId,
      excludeAppointmentId: selectedAppt.id,
    });
    fetch(`/api/public/slots?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setReschedSlots(d.slots || []))
      .catch(() => setReschedSlots([]));
  }, [selectedAppt, reschedDate]);

  const updateAppointment = async (
    id: string,
    payload: Partial<{
      status: AppointmentStatus;
      date: string;
      timeSlot: string;
      internalNotes: string;
    }>,
  ) => {
    setDrawerMsg('');
    const res = await fetch(`/api/admin/appointments/${id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setDrawerMsg(data.error || 'Update failed.');
      return;
    }
    setSelectedAppt(data.appointment);
    setDrawerMsg('Appointment updated and synced with live schedule.');
    await loadDashboard(token);
  };

  const saveAvailability = async () => {
    if (!availDraft) return;
    setAvailMsg('');
    const res = await fetch('/api/admin/availability', {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(availDraft),
    });
    const data = await res.json();
    if (!res.ok) {
      setAvailMsg(data.error || 'Failed to save availability.');
      return;
    }
    setAvailMsg('Availability schedule saved and active on booking page.');
    await loadDashboard(token);
  };

  const filteredAppointments = useMemo(() => {
    if (!dashboard) return [];
    const q = searchQuery.trim().toLowerCase();
    return dashboard.appointments.filter((a) => {
      if (q && !a.patientName.toLowerCase().includes(q) && !a.patientPhone.toLowerCase().includes(q)) {
        return false;
      }
      if (filterDate && a.date !== filterDate) return false;
      if (filterTreatment !== 'All' && a.treatmentName !== filterTreatment) return false;
      if (filterStatus !== 'All' && a.status !== filterStatus) return false;
      return true;
    });
  }, [dashboard, searchQuery, filterDate, filterTreatment, filterStatus]);

  // Calendar grouping by date
  const calendarDays = useMemo(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstWeekday = new Date(year, month, 1).getDay();
    const items: Array<{ iso: string | null; dayNum: number | null; count: number }> = [];
    for (let i = 0; i < firstWeekday; i++) {
      items.push({ iso: null, dayNum: null, count: 0 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const count = (dashboard?.appointments || []).filter(
        (a) => a.date === iso && a.status !== 'Cancelled',
      ).length;
      items.push({ iso, dayNum: d, count });
    }
    return {
      monthLabel: today.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      items,
    };
  }, [dashboard]);

  // ---------------- AUTH GATE SCREEN ----------------
  if (!token) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F4EE] dark:bg-[#121110] px-6 py-12 text-[#1A1918] dark:text-[#F4EFE6]">
        <div className="w-full max-w-md border border-[#1A1918]/15 dark:border-[#F4EFE6]/15 bg-[#FDFBF7] dark:bg-[#1B1917] p-8 sm:p-10">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 text-xs text-[#635D54] hover:text-[#1A1918] dark:text-[#B5AEA2] dark:hover:text-[#F4EFE6] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return to Website</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="text-[#635D54] dark:text-[#B5AEA2] cursor-pointer"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          <div className="mt-8">
            <Lock className="h-6 w-6 text-[#B89B72]" />
            <h1 className="mt-3 font-editorial text-3xl font-normal">
              {setupRequired ? 'Initialize Admin Portal' : 'Clinic Admin Portal'}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#635D54] dark:text-[#B5AEA2]">
              {setupRequired
                ? 'Create a secure password for Dr. Sheikh Shahid’s practice management portal. This one-time setup locks automatically once claimed.'
                : 'Sign in to manage appointments, availability, clinic content, and patient notifications.'}
            </p>
          </div>

          {authLoading ? (
            <p className="mt-6 text-sm text-[#635D54]">Checking portal security status...</p>
          ) : (
            <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs text-[#635D54] dark:text-[#B5AEA2]"
                >
                  {setupRequired ? 'Choose Admin Password (min. 8 characters)' : 'Admin Password'}
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  minLength={setupRequired ? 8 : 1}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="mt-1.5 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-4 py-2.5 text-sm"
                />
              </div>

              {setupRequired && (
                <div>
                  <label
                    htmlFor="admin-password-confirm"
                    className="block text-xs text-[#635D54] dark:text-[#B5AEA2]"
                  >
                    Confirm Admin Password
                  </label>
                  <input
                    id="admin-password-confirm"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    className="mt-1.5 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-4 py-2.5 text-sm"
                  />
                </div>
              )}

              {authError && (
                <p
                  role="alert"
                  className="border border-red-800/30 bg-red-50/80 dark:bg-red-950/40 px-3.5 py-2 text-xs text-red-900 dark:text-red-200"
                >
                  {authError}
                </p>
              )}

              <button
                type="submit"
                className="w-full rounded-sm bg-[#1A1918] py-3 text-xs font-medium tracking-wide text-[#F7F4EE] hover:bg-[#33302D] dark:bg-[#C9AE82] dark:text-[#121110] cursor-pointer"
              >
                {setupRequired ? 'Claim Admin Access' : 'Sign In to Admin Portal'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ---------------- AUTHENTICATED ADMIN DASHBOARD ----------------
  return (
    <div className="min-h-screen bg-[#F7F4EE] dark:bg-[#121110] text-[#1A1918] dark:text-[#F4EFE6]">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#1A1918]/10 dark:border-[#F4EFE6]/10 bg-[#FDFBF7]/95 dark:bg-[#161513]/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-6 lg:px-10">
          <div className="flex items-center gap-5">
            <span className="font-editorial text-xl font-medium whitespace-nowrap">
              Dr. Sheikh Shahid · Admin
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 text-[#5B554D] hover:text-[#1A1918] dark:text-[#B5AEA2] dark:hover:text-[#F4EFE6] whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Public Site</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="text-[#5B554D] dark:text-[#B5AEA2] cursor-pointer"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 px-3 py-1.5 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10 lg:px-10">
        {!dashboard ? (
          <p className="text-sm text-[#635D54]">Loading practice dashboard...</p>
        ) : (
          <div className="space-y-8">
            {/* KPI Summary Row */}
            <section aria-label="Appointment Overview" className="grid grid-cols-2 gap-4 md:grid-cols-5">
              {[
                { label: 'Total Appointments', value: dashboard.metrics.total },
                { label: "Today's Schedule", value: dashboard.metrics.today },
                { label: 'Pending Review', value: dashboard.metrics.pending },
                { label: 'Confirmed', value: dashboard.metrics.confirmed },
                { label: 'Completed', value: dashboard.metrics.completed },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 bg-[#FDFBF7] dark:bg-[#1B1917] p-5"
                >
                  <p className="text-xs text-[#6E675E] dark:text-[#ABA397]">{kpi.label}</p>
                  <p className="mt-2 font-mono text-3xl font-medium tabular-nums">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </section>

            {/* Primary Admin Section Tabs */}
            <nav
              aria-label="Admin Portal Sections"
              className="flex flex-wrap items-center gap-2 border-b border-[#1A1918]/10 dark:border-[#F4EFE6]/10 pb-3"
            >
              {(
                [
                  ['appointments', 'Appointments', LayoutList],
                  ['availability', 'Availability & Hours', Clock],
                  ['content', 'Website Content', FileEdit],
                  ['notifications', `Notifications (${dashboard.notifications.length})`, Bell],
                ] as Array<[AdminTab, string, typeof LayoutList]>
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`inline-flex items-center gap-2 rounded-sm px-4 py-2 text-xs font-medium whitespace-nowrap cursor-pointer ${
                    activeTab === key
                      ? 'bg-[#1A1918] text-[#F7F4EE] dark:bg-[#C9AE82] dark:text-[#121110]'
                      : 'text-[#5B554D] hover:text-[#1A1918] dark:text-[#B5AEA2] dark:hover:text-[#F4EFE6]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </nav>

            {/* TAB 1: APPOINTMENTS */}
            {activeTab === 'appointments' && (
              <div className="space-y-5">
                {/* Filters & View Switch */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#786F64]" />
                      <input
                        type="search"
                        aria-label="Search by patient name or phone"
                        placeholder="Search name or phone..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#FDFBF7] dark:bg-[#1B1917] py-2 pr-3 pl-8 text-xs"
                      />
                    </div>
                    <input
                      type="date"
                      aria-label="Filter by date"
                      value={filterDate}
                      onChange={(e) => setFilterDate(e.target.value)}
                      className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#FDFBF7] dark:bg-[#1B1917] px-3 py-2 font-mono text-xs"
                    />
                    <select
                      aria-label="Filter by treatment"
                      value={filterTreatment}
                      onChange={(e) => setFilterTreatment(e.target.value)}
                      className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#FDFBF7] dark:bg-[#1B1917] px-3 py-2 text-xs"
                    >
                      <option value="All">All Treatments</option>
                      {dashboard.treatments.map((t) => (
                        <option key={t.id} value={t.name}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter by status"
                      value={filterStatus}
                      onChange={(e) =>
                        setFilterStatus(e.target.value as AppointmentStatus | 'All')
                      }
                      className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#FDFBF7] dark:bg-[#1B1917] px-3 py-2 text-xs"
                    >
                      <option value="All">All Statuses</option>
                      <option value="Pending">Pending</option>
                      <option value="Confirmed">Confirmed</option>
                      <option value="Completed">Completed</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                    {(searchQuery || filterDate || filterTreatment !== 'All' || filterStatus !== 'All') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setFilterDate('');
                          setFilterTreatment('All');
                          setFilterStatus('All');
                        }}
                        className="text-xs underline text-[#8C7452] cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1 rounded-sm border border-[#1A1918]/15 dark:border-[#F4EFE6]/15 bg-[#FDFBF7] dark:bg-[#1B1917] p-1">
                    <button
                      type="button"
                      onClick={() => setApptView('table')}
                      className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs cursor-pointer ${
                        apptView === 'table'
                          ? 'bg-[#1A1918] text-[#F7F4EE] dark:bg-[#C9AE82] dark:text-[#121110]'
                          : 'text-[#5B554D] dark:text-[#B5AEA2]'
                      }`}
                    >
                      <LayoutList className="h-3.5 w-3.5" />
                      <span>Table</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setApptView('calendar')}
                      className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs cursor-pointer ${
                        apptView === 'calendar'
                          ? 'bg-[#1A1918] text-[#F7F4EE] dark:bg-[#C9AE82] dark:text-[#121110]'
                          : 'text-[#5B554D] dark:text-[#B5AEA2]'
                      }`}
                    >
                      <CalendarIcon className="h-3.5 w-3.5" />
                      <span>Calendar</span>
                    </button>
                  </div>
                </div>

                {apptView === 'calendar' ? (
                  <div className="border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 bg-[#FDFBF7] dark:bg-[#1B1917] p-6">
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="font-editorial text-2xl">{calendarDays.monthLabel}</h2>
                      <span className="text-xs text-[#635D54] dark:text-[#B5AEA2]">
                        Click any date to filter table
                      </span>
                    </div>
                    <div className="grid grid-cols-7 gap-2 text-center text-xs text-[#786F64] mb-2">
                      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                        <div key={d}>{d}</div>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-2">
                      {calendarDays.items.map((cell, idx) =>
                        cell.iso ? (
                          <button
                            key={cell.iso}
                            type="button"
                            onClick={() => {
                              setFilterDate(cell.iso || '');
                              setApptView('table');
                            }}
                            className={`flex min-h-[72px] flex-col items-start justify-between border p-2.5 text-left transition-colors cursor-pointer ${
                              filterDate === cell.iso
                                ? 'border-[#B89B72] bg-[#F2EDE4] dark:bg-[#2A2621]'
                                : 'border-[#1A1918]/10 dark:border-[#F4EFE6]/10 hover:border-[#B89B72]'
                            }`}
                          >
                            <span className="font-mono text-xs tabular-nums">{cell.dayNum}</span>
                            {cell.count > 0 && (
                              <span className="font-mono text-[11px] font-medium text-[#8C7452] dark:text-[#C9AE82]">
                                {cell.count} booked
                              </span>
                            )}
                          </button>
                        ) : (
                          <div key={`empty-${idx}`} />
                        ),
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 bg-[#FDFBF7] dark:bg-[#1B1917]">
                    {filteredAppointments.length === 0 ? (
                      <div className="p-10 text-center text-sm text-[#635D54] dark:text-[#B5AEA2]">
                        No appointments match the current filters.
                      </div>
                    ) : (
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-[#1A1918]/10 dark:border-[#F4EFE6]/10 text-xs text-[#6E675E] dark:text-[#ABA397]">
                          <tr>
                            <th className="px-4 py-3 font-medium">Ref</th>
                            <th className="px-4 py-3 font-medium">Patient</th>
                            <th className="px-4 py-3 font-medium">Treatment</th>
                            <th className="px-4 py-3 font-medium">Date & Time</th>
                            <th className="px-4 py-3 font-medium">Status</th>
                            <th className="px-4 py-3 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1A1918]/10 dark:divide-[#F4EFE6]/10">
                          {filteredAppointments.map((appt) => (
                            <tr key={appt.id} className="hover:bg-[#F7F4EE]/60 dark:hover:bg-[#23201D]">
                              <td className="px-4 py-3 font-mono text-xs tabular-nums">
                                {appt.referenceCode}
                              </td>
                              <td className="px-4 py-3">
                                <p className="font-medium">{appt.patientName}</p>
                                <p className="font-mono text-xs text-[#635D54] dark:text-[#B5AEA2]">
                                  {appt.patientPhone}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-xs">{appt.treatmentName}</td>
                              <td className="px-4 py-3 font-mono text-xs tabular-nums">
                                {appt.date} · {formatTime12h(appt.timeSlot)}
                              </td>
                              <td className="px-4 py-3 text-xs font-medium">
                                <span
                                  className={
                                    appt.status === 'Confirmed'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : appt.status === 'Cancelled'
                                        ? 'text-red-700 dark:text-red-400'
                                        : appt.status === 'Completed'
                                          ? 'text-[#8C7452] dark:text-[#C9AE82]'
                                          : 'text-amber-700 dark:text-amber-400'
                                  }
                                >
                                  {appt.status}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => openAppointmentDrawer(appt)}
                                  className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 px-3 py-1.5 text-xs font-medium hover:border-[#B89B72] whitespace-nowrap cursor-pointer"
                                >
                                  Manage
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: AVAILABILITY MANAGEMENT */}
            {activeTab === 'availability' && availDraft && (
              <div className="space-y-6 border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 bg-[#FDFBF7] dark:bg-[#1B1917] p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1A1918]/10 dark:border-[#F4EFE6]/10 pb-4">
                  <div>
                    <h2 className="font-editorial text-2xl">Clinic Schedule & Slot Rules</h2>
                    <p className="text-xs text-[#635D54] dark:text-[#B5AEA2]">
                      Changes immediately control the live slots shown on the public booking page.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label htmlFor="slot-dur" className="text-xs text-[#635D54] dark:text-[#B5AEA2]">
                      Default Slot Step (min)
                    </label>
                    <select
                      id="slot-dur"
                      value={availDraft.slotDurationMinutes}
                      onChange={(e) =>
                        setAvailDraft({ ...availDraft, slotDurationMinutes: Number(e.target.value) })
                      }
                      className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-1.5 font-mono text-xs"
                    >
                      <option value={30}>30 min</option>
                      <option value={45}>45 min</option>
                      <option value={60}>60 min</option>
                    </select>
                  </div>
                </div>

                {/* Working Days & Hours */}
                <div className="space-y-2">
                  <h3 className="text-xs font-medium text-[#8C7452] dark:text-[#C9AE82]">
                    Working Days & Hours
                  </h3>
                  <div className="divide-y divide-[#1A1918]/10 dark:divide-[#F4EFE6]/10">
                    {availDraft.weeklySchedule.map((day, idx) => (
                      <div
                        key={day.dayOfWeek}
                        className="flex flex-wrap items-center justify-between gap-4 py-2.5 text-sm"
                      >
                        <label className="flex w-36 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={day.enabled}
                            onChange={(e) => {
                              const next = [...availDraft.weeklySchedule];
                              next[idx] = { ...day, enabled: e.target.checked };
                              setAvailDraft({ ...availDraft, weeklySchedule: next });
                            }}
                          />
                          <span className="font-medium">{day.dayName}</span>
                        </label>
                        <div className="flex items-center gap-2 font-mono text-xs">
                          <input
                            type="time"
                            disabled={!day.enabled}
                            value={day.start}
                            onChange={(e) => {
                              const next = [...availDraft.weeklySchedule];
                              next[idx] = { ...day, start: e.target.value };
                              setAvailDraft({ ...availDraft, weeklySchedule: next });
                            }}
                            className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-2.5 py-1 disabled:opacity-40"
                          />
                          <span>to</span>
                          <input
                            type="time"
                            disabled={!day.enabled}
                            value={day.end}
                            onChange={(e) => {
                              const next = [...availDraft.weeklySchedule];
                              next[idx] = { ...day, end: e.target.value };
                              setAvailDraft({ ...availDraft, weeklySchedule: next });
                            }}
                            className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-2.5 py-1 disabled:opacity-40"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Breaks & Blocked Dates */}
                <div className="grid grid-cols-1 gap-8 border-t border-[#1A1918]/10 dark:border-[#F4EFE6]/10 pt-6 md:grid-cols-2">
                  {/* Breaks */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-medium text-[#8C7452] dark:text-[#C9AE82]">
                      Daily Break Windows
                    </h3>
                    {availDraft.breaks.map((brk) => (
                      <div
                        key={brk.id}
                        className="flex items-center justify-between border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 px-3 py-2 text-xs"
                      >
                        <span>
                          {brk.label} · <span className="font-mono">{brk.start}–{brk.end}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setAvailDraft({
                              ...availDraft,
                              breaks: availDraft.breaks.filter((b) => b.id !== brk.id),
                            })
                          }
                          aria-label={`Remove ${brk.label}`}
                          className="text-red-700 dark:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <input
                        type="text"
                        placeholder="Break label"
                        value={newBreak.label}
                        onChange={(e) => setNewBreak({ ...newBreak, label: e.target.value })}
                        className="w-36 rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="time"
                        value={newBreak.start}
                        onChange={(e) => setNewBreak({ ...newBreak, start: e.target.value })}
                        className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-2 py-1.5 font-mono text-xs"
                      />
                      <input
                        type="time"
                        value={newBreak.end}
                        onChange={(e) => setNewBreak({ ...newBreak, end: e.target.value })}
                        className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-2 py-1.5 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newBreak.label.trim()) return;
                          setAvailDraft({
                            ...availDraft,
                            breaks: [
                              ...availDraft.breaks,
                              { id: `brk-${Date.now()}`, ...newBreak },
                            ],
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 px-3 py-1.5 text-xs cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>

                  {/* Blocked Dates / Holidays */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-medium text-[#8C7452] dark:text-[#C9AE82]">
                      Blocked Dates & Holidays
                    </h3>
                    {availDraft.blockedDates.map((blk) => (
                      <div
                        key={blk.id}
                        className="flex items-center justify-between border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 px-3 py-2 text-xs"
                      >
                        <span>
                          <span className="font-mono">{blk.date}</span> · {blk.reason}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setAvailDraft({
                              ...availDraft,
                              blockedDates: availDraft.blockedDates.filter((d) => d.id !== blk.id),
                            })
                          }
                          aria-label={`Unblock ${blk.date}`}
                          className="text-red-700 dark:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <input
                        type="date"
                        aria-label="Date to block"
                        value={newBlock.date}
                        onChange={(e) => setNewBlock({ ...newBlock, date: e.target.value })}
                        className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-2.5 py-1.5 font-mono text-xs"
                      />
                      <input
                        type="text"
                        placeholder="Holiday / Reason"
                        value={newBlock.reason}
                        onChange={(e) => setNewBlock({ ...newBlock, reason: e.target.value })}
                        className="w-40 rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newBlock.date) return;
                          setAvailDraft({
                            ...availDraft,
                            blockedDates: [
                              ...availDraft.blockedDates,
                              { id: `blk-${Date.now()}`, ...newBlock },
                            ],
                          });
                          setNewBlock({ date: '', reason: 'Clinic Holiday' });
                        }}
                        className="inline-flex items-center gap-1 rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 px-3 py-1.5 text-xs cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                        <span>Block Date</span>
                      </button>
                    </div>
                  </div>
                </div>

                {availMsg && (
                  <p className="text-xs font-medium text-[#8C7452] dark:text-[#C9AE82]">
                    {availMsg}
                  </p>
                )}

                <button
                  type="button"
                  onClick={saveAvailability}
                  className="inline-flex items-center gap-2 rounded-sm bg-[#1A1918] px-6 py-2.5 text-xs font-medium text-[#F7F4EE] dark:bg-[#C9AE82] dark:text-[#121110] cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Save Availability Schedule</span>
                </button>
              </div>
            )}

            {/* TAB 3: CONTENT MANAGEMENT */}
            {activeTab === 'content' && (
              <AdminContentManager
                token={token}
                profile={dashboard.profile}
                treatments={dashboard.treatments}
                gallery={dashboard.gallery}
                testimonials={dashboard.testimonials}
                contact={dashboard.contact}
                onRefresh={() => loadDashboard(token)}
              />
            )}

            {/* TAB 4: NOTIFICATIONS AUDIT */}
            {activeTab === 'notifications' && (
              <div className="divide-y divide-[#1A1918]/10 dark:divide-[#F4EFE6]/10 border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 bg-[#FDFBF7] dark:bg-[#1B1917]">
                {dashboard.notifications.length === 0 ? (
                  <p className="p-8 text-center text-sm text-[#635D54]">
                    Doctor and patient appointment notifications will appear here automatically.
                  </p>
                ) : (
                  dashboard.notifications.map((ntf) => (
                    <div key={ntf.id} className="p-5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-[#1A1918] dark:text-[#F4EFE6]">
                          {ntf.subject}
                        </p>
                        <span className="font-mono text-[#8C7452] dark:text-[#C9AE82]">
                          {ntf.recipientType.toUpperCase()} · {ntf.provider} · {ntf.status}
                        </span>
                      </div>
                      <p className="mt-1 text-[#635D54] dark:text-[#B5AEA2]">To: {ntf.recipient}</p>
                      <p className="mt-2 whitespace-pre-line text-[#46413B] dark:text-[#CEC7BB]">
                        {ntf.body}
                      </p>
                      {ntf.whatsappUrl && (
                        <a
                          href={ntf.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 inline-flex items-center gap-1.5 text-[#8C7452] underline dark:text-[#C9AE82]"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Send WhatsApp Copy</span>
                        </a>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Appointment Detail & Action Modal */}
      {selectedAppt && dashboard && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Manage appointment ${selectedAppt.referenceCode}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#121110]/80 p-4 overflow-y-auto"
          onClick={() => setSelectedAppt(null)}
        >
          <div
            className="my-auto w-full max-w-xl border border-[#1A1918]/15 dark:border-[#F4EFE6]/15 bg-[#FDFBF7] dark:bg-[#1B1917] p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#1A1918]/10 dark:border-[#F4EFE6]/10 pb-4">
              <div>
                <p className="font-mono text-xs text-[#8C7452] dark:text-[#C9AE82]">
                  {selectedAppt.referenceCode} · {selectedAppt.status}
                </p>
                <h3 className="mt-1 font-editorial text-2xl">{selectedAppt.patientName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAppt(null)}
                aria-label="Close appointment details"
                className="p-1.5 text-[#635D54] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-[#786F64]">Treatment</dt>
                <dd className="mt-0.5 font-medium">{selectedAppt.treatmentName}</dd>
              </div>
              <div>
                <dt className="text-[#786F64]">Scheduled</dt>
                <dd className="mt-0.5 font-mono">
                  {selectedAppt.date} · {formatTime12h(selectedAppt.timeSlot)}
                </dd>
              </div>
              <div>
                <dt className="text-[#786F64]">Phone</dt>
                <dd className="mt-0.5 font-mono">{selectedAppt.patientPhone}</dd>
              </div>
              <div>
                <dt className="text-[#786F64]">Email</dt>
                <dd className="mt-0.5">{selectedAppt.patientEmail}</dd>
              </div>
            </dl>

            {selectedAppt.message && (
              <div className="mt-4 border border-[#1A1918]/10 dark:border-[#F4EFE6]/10 bg-[#F7F4EE] dark:bg-[#121110] p-3 text-xs">
                <p className="text-[#786F64]">Patient Message</p>
                <p className="mt-1">{selectedAppt.message}</p>
              </div>
            )}

            {/* Quick Status Actions */}
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => updateAppointment(selectedAppt.id, { status: 'Confirmed' })}
                className="inline-flex items-center gap-1.5 rounded-sm bg-[#1A1918] px-3.5 py-2 text-xs font-medium text-[#F7F4EE] dark:bg-[#C9AE82] dark:text-[#121110] cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Confirm</span>
              </button>
              <button
                type="button"
                onClick={() => updateAppointment(selectedAppt.id, { status: 'Completed' })}
                className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 px-3.5 py-2 text-xs font-medium cursor-pointer"
              >
                Mark Completed
              </button>
              <button
                type="button"
                onClick={() => updateAppointment(selectedAppt.id, { status: 'Cancelled' })}
                className="rounded-sm border border-red-800/30 px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-300 cursor-pointer"
              >
                Cancel Booking
              </button>
              <a
                href={buildWhatsAppLink(
                  selectedAppt.patientPhone,
                  `Hello ${selectedAppt.patientName}, regarding your appointment with Dr. Sheikh Shahid (${selectedAppt.referenceCode}) for ${selectedAppt.treatmentName} on ${selectedAppt.date} at ${formatTime12h(selectedAppt.timeSlot)}.`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 px-3.5 py-2 text-xs"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#8C7452]" />
                <span>WhatsApp</span>
              </a>
            </div>

            {/* Reschedule Section */}
            <div className="mt-5 border-t border-[#1A1918]/10 dark:border-[#F4EFE6]/10 pt-4">
              <p className="text-xs font-medium text-[#635D54] dark:text-[#B5AEA2]">
                Reschedule Date & Slot
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={reschedDate}
                  onChange={(e) => setReschedDate(e.target.value)}
                  className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-1.5 font-mono text-xs"
                />
                <select
                  value={reschedSlot}
                  onChange={(e) => setReschedSlot(e.target.value)}
                  className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-1.5 font-mono text-xs"
                >
                  {reschedSlots
                    .filter((s) => s.available)
                    .map((s) => (
                      <option key={s.time} value={s.time}>
                        {s.label}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    updateAppointment(selectedAppt.id, {
                      date: reschedDate,
                      timeSlot: reschedSlot,
                    })
                  }
                  className="rounded-sm border border-[#B89B72] px-3.5 py-1.5 text-xs font-medium text-[#8C7452] dark:text-[#C9AE82] cursor-pointer"
                >
                  Apply Reschedule
                </button>
              </div>
            </div>

            {/* Private Internal Notes */}
            <div className="mt-5 border-t border-[#1A1918]/10 dark:border-[#F4EFE6]/10 pt-4">
              <label
                htmlFor="internal-notes"
                className="block text-xs font-medium text-[#635D54] dark:text-[#B5AEA2]"
              >
                Private Internal Clinical Notes
              </label>
              <textarea
                id="internal-notes"
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Private notes visible only inside the Admin Portal..."
                className="mt-1.5 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => updateAppointment(selectedAppt.id, { internalNotes: notesDraft })}
                className="mt-2 inline-flex items-center gap-1.5 rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 px-4 py-1.5 text-xs font-medium cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Notes</span>
              </button>
            </div>

            {drawerMsg && (
              <p className="mt-4 text-xs font-medium text-[#8C7452] dark:text-[#C9AE82]">
                {drawerMsg}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
