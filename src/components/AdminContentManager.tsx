import { useState } from 'react';
import { Plus, Save, Trash2, Upload } from 'lucide-react';
import type {
  ClinicContact,
  DoctorProfile,
  GalleryItem,
  Testimonial,
  Treatment,
} from '../shared/types';

interface AdminContentManagerProps {
  token: string;
  profile: DoctorProfile;
  treatments: Treatment[];
  gallery: GalleryItem[];
  testimonials: Testimonial[];
  contact: ClinicContact;
  onRefresh: () => Promise<void>;
}

type SubTab = 'profile' | 'treatments' | 'gallery' | 'testimonials' | 'contact';

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function AdminContentManager({
  token,
  profile,
  treatments,
  gallery,
  testimonials,
  contact,
  onRefresh,
}: AdminContentManagerProps) {
  const [subTab, setSubTab] = useState<SubTab>('profile');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Editable Doctor Profile
  const [profileDraft, setProfileDraft] = useState<DoctorProfile>(profile);

  // New Treatment Form
  const [newTreatment, setNewTreatment] = useState({
    name: '',
    category: 'Aesthetic Care',
    summary: '',
    description: '',
    durationMinutes: 45,
    imageUrl: '/src/assets/images/clinic_interior_atelier_1796542580268.jpg',
    active: true,
  });

  // New Gallery Item Form
  const [newGallery, setNewGallery] = useState({
    title: '',
    category: 'Smile Designing',
    description: '',
    beforeImageUrl: '',
    afterImageUrl: '',
    patientConsentVerified: false,
    published: true,
  });

  // New Verified Testimonial Form
  const [newReview, setNewReview] = useState({
    patientName: '',
    treatmentName: 'Smile Designing',
    quote: '',
    visitDate: new Date().toISOString().slice(0, 7),
    consentVerified: false,
    published: true,
  });

  // Contact Draft
  const [contactDraft, setContactDraft] = useState<ClinicContact>(contact);

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };

  const notify = (msg: string) => {
    setErrorMsg('');
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(''), 4000);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = await fetch('/api/admin/profile', {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify(profileDraft),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to save doctor profile.');
      return;
    }
    await onRefresh();
    notify('Doctor profile and credentials updated.');
  };

  const addTreatment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = await fetch('/api/admin/treatments', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(newTreatment),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to add treatment.');
      return;
    }
    setNewTreatment({
      name: '',
      category: 'Aesthetic Care',
      summary: '',
      description: '',
      durationMinutes: 45,
      imageUrl: '/src/assets/images/clinic_interior_atelier_1796542580268.jpg',
      active: true,
    });
    await onRefresh();
    notify('Treatment added to public catalog.');
  };

  const toggleTreatmentActive = async (t: Treatment) => {
    await fetch(`/api/admin/treatments/${t.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        name: t.name,
        category: t.category,
        summary: t.summary,
        description: t.description,
        durationMinutes: t.durationMinutes,
        imageUrl: t.imageUrl,
        active: !t.active,
      }),
    });
    await onRefresh();
    notify(`${t.name} ${t.active ? 'hidden from' : 'published to'} website.`);
  };

  const deleteTreatment = async (id: string) => {
    await fetch(`/api/admin/treatments/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    await onRefresh();
    notify('Treatment deleted.');
  };

  const addGalleryItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = await fetch('/api/admin/gallery', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(newGallery),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to publish gallery case.');
      return;
    }
    setNewGallery({
      title: '',
      category: 'Smile Designing',
      description: '',
      beforeImageUrl: '',
      afterImageUrl: '',
      patientConsentVerified: false,
      published: true,
    });
    await onRefresh();
    notify('Smile Gallery item saved.');
  };

  const deleteGalleryItem = async (id: string) => {
    await fetch(`/api/admin/gallery/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    await onRefresh();
    notify('Gallery item removed.');
  };

  const addTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = await fetch('/api/admin/testimonials', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(newReview),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to add verified review.');
      return;
    }
    setNewReview({
      patientName: '',
      treatmentName: 'Smile Designing',
      quote: '',
      visitDate: new Date().toISOString().slice(0, 7),
      consentVerified: false,
      published: true,
    });
    await onRefresh();
    notify('Verified testimonial published.');
  };

  const deleteTestimonial = async (id: string) => {
    await fetch(`/api/admin/testimonials/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    await onRefresh();
    notify('Testimonial deleted.');
  };

  const saveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const res = await fetch('/api/admin/contact', {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify(contactDraft),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to save clinic contact details.');
      return;
    }
    await onRefresh();
    notify('Clinic contact and Google Maps coordinates updated.');
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[#1A1918]/10 dark:border-[#F4EFE6]/10 pb-4">
        {(
          [
            ['profile', 'Doctor Profile'],
            ['treatments', 'Treatments'],
            ['gallery', 'Smile Gallery'],
            ['testimonials', 'Testimonials'],
            ['contact', 'Contact & Map'],
          ] as Array<[SubTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setSubTab(key);
              setErrorMsg('');
            }}
            className={`rounded-sm px-4 py-2 text-xs font-medium whitespace-nowrap cursor-pointer ${
              subTab === key
                ? 'bg-[#1A1918] text-[#F7F4EE] dark:bg-[#C9AE82] dark:text-[#121110]'
                : 'text-[#5B554D] hover:text-[#1A1918] dark:text-[#B5AEA2] dark:hover:text-[#F4EFE6]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <p className="border border-[#B89B72]/50 bg-[#FDFBF7] dark:bg-[#1B1917] px-4 py-2.5 text-xs font-medium text-[#8C7452] dark:text-[#C9AE82]">
          {statusMsg}
        </p>
      )}
      {errorMsg && (
        <p
          role="alert"
          className="border border-red-800/30 bg-red-50/80 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-900 dark:text-red-200"
        >
          {errorMsg}
        </p>
      )}

      {/* DOCTOR PROFILE */}
      {subTab === 'profile' && (
        <form
          onSubmit={saveProfile}
          className="space-y-5 border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 bg-[#FDFBF7] dark:bg-[#1B1917] p-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-name" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                Doctor Name
              </label>
              <input
                id="prof-name"
                type="text"
                value={profileDraft.name}
                onChange={(e) => setProfileDraft({ ...profileDraft, name: e.target.value })}
                className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prof-grad" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                Graduation Year
              </label>
              <input
                id="prof-grad"
                type="text"
                value={profileDraft.graduationYear}
                onChange={(e) =>
                  setProfileDraft({ ...profileDraft, graduationYear: e.target.value })
                }
                className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-sub" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
              Clinical Focus Subtitle
            </label>
            <input
              id="prof-sub"
              type="text"
              value={profileDraft.subtitle}
              onChange={(e) => setProfileDraft({ ...profileDraft, subtitle: e.target.value })}
              className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="prof-intro" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
              Professional Introduction
            </label>
            <textarea
              id="prof-intro"
              rows={3}
              value={profileDraft.introduction}
              onChange={(e) => setProfileDraft({ ...profileDraft, introduction: e.target.value })}
              className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="prof-phil" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
              Clinical Philosophy
            </label>
            <textarea
              id="prof-phil"
              rows={3}
              value={profileDraft.philosophy}
              onChange={(e) => setProfileDraft({ ...profileDraft, philosophy: e.target.value })}
              className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="prof-creds" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
              Credentials (one per line)
            </label>
            <textarea
              id="prof-creds"
              rows={4}
              value={profileDraft.credentials.join('\n')}
              onChange={(e) =>
                setProfileDraft({
                  ...profileDraft,
                  credentials: e.target.value
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-sm bg-[#1A1918] px-5 py-2.5 text-xs font-medium text-[#F7F4EE] dark:bg-[#C9AE82] dark:text-[#121110] cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Profile</span>
          </button>
        </form>
      )}

      {/* TREATMENTS */}
      {subTab === 'treatments' && (
        <div className="space-y-6">
          <div className="divide-y divide-[#1A1918]/10 dark:divide-[#F4EFE6]/10 border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 bg-[#FDFBF7] dark:bg-[#1B1917]">
            {treatments.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={t.imageUrl}
                    alt={t.name}
                    referrerPolicy="no-referrer"
                    className="h-14 w-16 object-cover bg-[#EAE3D8]"
                  />
                  <div>
                    <p className="text-sm font-medium text-[#1A1918] dark:text-[#F4EFE6]">
                      {t.name}
                    </p>
                    <p className="text-xs text-[#635D54] dark:text-[#B5AEA2]">
                      {t.category} · {t.durationMinutes} min · {t.active ? 'Published' : 'Hidden'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleTreatmentActive(t)}
                    className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 px-3 py-1.5 text-xs cursor-pointer"
                  >
                    {t.active ? 'Hide' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTreatment(t.id)}
                    aria-label={`Delete ${t.name}`}
                    className="rounded-sm border border-red-800/30 p-1.5 text-red-700 dark:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={addTreatment}
            className="space-y-4 border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 bg-[#FDFBF7] dark:bg-[#1B1917] p-6"
          >
            <h3 className="font-editorial text-xl">Add Treatment</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Treatment Name"
                value={newTreatment.name}
                onChange={(e) => setNewTreatment({ ...newTreatment, name: e.target.value })}
                className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Category"
                value={newTreatment.category}
                onChange={(e) => setNewTreatment({ ...newTreatment, category: e.target.value })}
                className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={15}
                max={240}
                value={newTreatment.durationMinutes}
                onChange={(e) =>
                  setNewTreatment({ ...newTreatment, durationMinutes: Number(e.target.value) })
                }
                className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 font-mono text-sm"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Short one-line summary"
              value={newTreatment.summary}
              onChange={(e) => setNewTreatment({ ...newTreatment, summary: e.target.value })}
              className="w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
            />
            <textarea
              rows={3}
              required
              placeholder="Full clinical description"
              value={newTreatment.description}
              onChange={(e) => setNewTreatment({ ...newTreatment, description: e.target.value })}
              className="w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-sm bg-[#1A1918] px-5 py-2.5 text-xs font-medium text-[#F7F4EE] dark:bg-[#C9AE82] dark:text-[#121110] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Treatment</span>
            </button>
          </form>
        </div>
      )}

      {/* SMILE GALLERY */}
      {subTab === 'gallery' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {gallery.map((item) => (
              <div
                key={item.id}
                className="border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 bg-[#FDFBF7] dark:bg-[#1B1917] p-4"
              >
                <img
                  src={item.afterImageUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="aspect-[4/3] w-full object-cover"
                />
                <p className="mt-2 text-sm font-medium">{item.title}</p>
                <p className="text-xs text-[#635D54] dark:text-[#B5AEA2]">
                  {item.category} · {item.patientConsentVerified ? 'Consent Verified' : 'Pending Consent'}
                </p>
                <button
                  type="button"
                  onClick={() => deleteGalleryItem(item.id)}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs text-red-700 dark:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Case</span>
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={addGalleryItem}
            className="space-y-4 border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 bg-[#FDFBF7] dark:bg-[#1B1917] p-6"
          >
            <h3 className="font-editorial text-xl">Upload Consented Before & After Case</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Case Title"
                value={newGallery.title}
                onChange={(e) => setNewGallery({ ...newGallery, title: e.target.value })}
                className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Category (e.g. Dental Implants)"
                value={newGallery.category}
                onChange={(e) => setNewGallery({ ...newGallery, category: e.target.value })}
                className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                  Before Photograph (Upload or URL)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    placeholder="/src/assets/... or upload file"
                    value={newGallery.beforeImageUrl}
                    onChange={(e) =>
                      setNewGallery({ ...newGallery, beforeImageUrl: e.target.value })
                    }
                    className="w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-xs"
                  />
                  <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 px-3 py-2 text-xs">
                    <Upload className="h-3.5 w-3.5" />
                    <span>File</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          const dataUrl = await readFileAsDataUrl(f);
                          setNewGallery((prev) => ({ ...prev, beforeImageUrl: dataUrl }));
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                  After Photograph (Upload or URL)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    placeholder="/src/assets/... or upload file"
                    value={newGallery.afterImageUrl}
                    onChange={(e) =>
                      setNewGallery({ ...newGallery, afterImageUrl: e.target.value })
                    }
                    className="w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-xs"
                  />
                  <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 px-3 py-2 text-xs">
                    <Upload className="h-3.5 w-3.5" />
                    <span>File</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          const dataUrl = await readFileAsDataUrl(f);
                          setNewGallery((prev) => ({ ...prev, afterImageUrl: dataUrl }));
                        }
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>

            <textarea
              rows={2}
              placeholder="Clinical description"
              value={newGallery.description}
              onChange={(e) => setNewGallery({ ...newGallery, description: e.target.value })}
              className="w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
            />

            <label className="flex items-center gap-2 text-xs text-[#46413B] dark:text-[#CEC7BB]">
              <input
                type="checkbox"
                checked={newGallery.patientConsentVerified}
                onChange={(e) =>
                  setNewGallery({ ...newGallery, patientConsentVerified: e.target.checked })
                }
              />
              <span>
                I confirm written patient photographic consent has been obtained for public display.
              </span>
            </label>

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-sm bg-[#1A1918] px-5 py-2.5 text-xs font-medium text-[#F7F4EE] dark:bg-[#C9AE82] dark:text-[#121110] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Save to Smile Gallery</span>
            </button>
          </form>
        </div>
      )}

      {/* VERIFIED TESTIMONIALS */}
      {subTab === 'testimonials' && (
        <div className="space-y-6">
          {testimonials.length > 0 && (
            <div className="divide-y divide-[#1A1918]/10 dark:divide-[#F4EFE6]/10 border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 bg-[#FDFBF7] dark:bg-[#1B1917]">
              {testimonials.map((rev) => (
                <div key={rev.id} className="flex items-start justify-between gap-4 p-4">
                  <div>
                    <p className="text-sm font-medium">
                      {rev.patientName} · {rev.treatmentName} ({rev.visitDate})
                    </p>
                    <p className="mt-1 text-sm text-[#5B554D] dark:text-[#B5AEA2]">“{rev.quote}”</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteTestimonial(rev.id)}
                    aria-label={`Delete review by ${rev.patientName}`}
                    className="rounded-sm border border-red-800/30 p-1.5 text-red-700 dark:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={addTestimonial}
            className="space-y-4 border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 bg-[#FDFBF7] dark:bg-[#1B1917] p-6"
          >
            <h3 className="font-editorial text-xl">Publish Verified Patient Review</h3>
            <p className="text-xs text-[#635D54] dark:text-[#B5AEA2]">
              Only add genuine patient feedback submitted with explicit consent.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Patient Name"
                value={newReview.patientName}
                onChange={(e) => setNewReview({ ...newReview, patientName: e.target.value })}
                className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Treatment Received"
                value={newReview.treatmentName}
                onChange={(e) => setNewReview({ ...newReview, treatmentName: e.target.value })}
                className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Visit Date (e.g. Dec 2026)"
                value={newReview.visitDate}
                onChange={(e) => setNewReview({ ...newReview, visitDate: e.target.value })}
                className="rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={3}
              required
              placeholder="Patient's verified review quote"
              value={newReview.quote}
              onChange={(e) => setNewReview({ ...newReview, quote: e.target.value })}
              className="w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-xs text-[#46413B] dark:text-[#CEC7BB]">
              <input
                type="checkbox"
                checked={newReview.consentVerified}
                onChange={(e) =>
                  setNewReview({ ...newReview, consentVerified: e.target.checked })
                }
              />
              <span>Verified authentic patient review with permission to publish.</span>
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-sm bg-[#1A1918] px-5 py-2.5 text-xs font-medium text-[#F7F4EE] dark:bg-[#C9AE82] dark:text-[#121110] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Publish Review</span>
            </button>
          </form>
        </div>
      )}

      {/* CONTACT & GOOGLE MAPS */}
      {subTab === 'contact' && (
        <form
          onSubmit={saveContact}
          className="space-y-4 border border-[#1A1918]/12 dark:border-[#F4EFE6]/12 bg-[#FDFBF7] dark:bg-[#1B1917] p-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="c-name" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                Clinic Name
              </label>
              <input
                id="c-name"
                type="text"
                value={contactDraft.clinicName}
                onChange={(e) => setContactDraft({ ...contactDraft, clinicName: e.target.value })}
                className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="c-hours" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                Hours Summary
              </label>
              <input
                id="c-hours"
                type="text"
                value={contactDraft.hoursSummary}
                onChange={(e) => setContactDraft({ ...contactDraft, hoursSummary: e.target.value })}
                className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="c-addr" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                Street Address
              </label>
              <input
                id="c-addr"
                type="text"
                value={contactDraft.address}
                onChange={(e) => setContactDraft({ ...contactDraft, address: e.target.value })}
                className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="c-city" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                City & Postal Line
              </label>
              <input
                id="c-city"
                type="text"
                value={contactDraft.cityLine}
                onChange={(e) => setContactDraft({ ...contactDraft, cityLine: e.target.value })}
                className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="c-phone" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                Phone
              </label>
              <input
                id="c-phone"
                type="text"
                value={contactDraft.phone}
                onChange={(e) => setContactDraft({ ...contactDraft, phone: e.target.value })}
                className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="c-wa" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                WhatsApp Number
              </label>
              <input
                id="c-wa"
                type="text"
                value={contactDraft.whatsappNumber}
                onChange={(e) =>
                  setContactDraft({ ...contactDraft, whatsappNumber: e.target.value })
                }
                className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="c-email" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                Email
              </label>
              <input
                id="c-email"
                type="email"
                value={contactDraft.email}
                onChange={(e) => setContactDraft({ ...contactDraft, email: e.target.value })}
                className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="c-lat" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                Map Latitude
              </label>
              <input
                id="c-lat"
                type="number"
                step="0.0001"
                value={contactDraft.mapLat}
                onChange={(e) =>
                  setContactDraft({ ...contactDraft, mapLat: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="c-lng" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                Map Longitude
              </label>
              <input
                id="c-lng"
                type="number"
                step="0.0001"
                value={contactDraft.mapLng}
                onChange={(e) =>
                  setContactDraft({ ...contactDraft, mapLng: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="c-zoom" className="block text-xs text-[#635D54] dark:text-[#B5AEA2]">
                Map Zoom
              </label>
              <input
                id="c-zoom"
                type="number"
                min={5}
                max={20}
                value={contactDraft.mapZoom}
                onChange={(e) =>
                  setContactDraft({ ...contactDraft, mapZoom: Number(e.target.value) })
                }
                className="mt-1 w-full rounded-sm border border-[#1A1918]/20 dark:border-[#F4EFE6]/20 bg-[#F7F4EE] dark:bg-[#121110] px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-sm bg-[#1A1918] px-5 py-2.5 text-xs font-medium text-[#F7F4EE] dark:bg-[#C9AE82] dark:text-[#121110] cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save Contact & Map</span>
          </button>
        </form>
      )}
    </div>
  );
}
