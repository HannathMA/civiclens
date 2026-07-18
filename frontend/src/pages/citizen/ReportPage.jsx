import { useState, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import imageCompression from 'browser-image-compression';
import { reportApi } from '../../services/api';
import { useGeolocation } from '../../hooks/useGeolocation';
import LocationPicker from '../../components/LocationPicker';
import SafetyTipsModal from '../../components/SafetyTipsModal';

const CATEGORIES = [
  { value: '',                   label: 'Auto-detect (recommended)' },
  { value: 'water_leakage',      label: '💧 Water Leakage / Pipe Burst' },
  { value: 'fire',               label: '🔥 Fire / Smoke' },
  { value: 'road_accident',      label: '🚗 Road Accident' },
  { value: 'electrical_hazard',  label: '⚡ Electrical Hazard / Wire Down' },
  { value: 'building_damage',    label: '🏚️ Building Damage / Collapse' },
  { value: 'flooding',           label: '🌊 Flooding / Waterlogging' },
  { value: 'waste_overflow',     label: '🗑️ Waste / Sewage Overflow' },
  { value: 'pothole',            label: '🕳️ Pothole / Broken Road' },
  { value: 'tree_fall',          label: '🌳 Tree Fall / Branch' },
  { value: 'other',              label: '❓ Other' },
];

const SEVERITIES = [
  { value: 'low',      label: '🟢 Low',              desc: 'Minor issue, not urgent' },
  { value: 'medium',   label: '🟡 Medium',            desc: 'Needs attention soon' },
  { value: 'high',     label: '🔴 High',              desc: 'Significant hazard' },
  { value: 'critical', label: '🟣 Critical / Emergency', desc: 'Immediate danger to life' },
];

export default function ReportPage() {
  const { t }            = useTranslation();
  const geo              = useGeolocation();

  // Form state
  const [photos, setPhotos]           = useState([]);   // { file, preview, compressed }
  const [audioBlob, setAudioBlob]     = useState(null);
  const [audioUrl, setAudioUrl]       = useState(null);
  const [description, setDescription] = useState('');
  const [severity, setSeverity]       = useState('medium');
  const [category, setCategory]       = useState('');
  const [location, setLocation]       = useState(null); // { lat, lng, address }
  const [recording, setRecording]     = useState(false);
  const [submitting, setSubmitting]   = useState(false);
  const [safetyTips, setSafetyTips]   = useState(null);

  const mediaRef = useRef(null);
  const fileInputRef = useRef(null);

  // ── Location: use GPS or manual pin ────────────────────
  const effectiveLoc = location || (geo.lat ? { lat: geo.lat, lng: geo.lng, address: geo.address } : null);

  // ── Photo compression ───────────────────────────────────
  const handlePhotoAdd = useCallback(async (files) => {
    const newPhotos = [];
    for (const file of Array.from(files)) {
      if (photos.length + newPhotos.length >= 5) break;
      try {
        const compressed = await imageCompression(file, {
          maxSizeMB: 1,
          maxWidthOrHeight: 1920,
          useWebWorker: true,
        });
        const preview = URL.createObjectURL(compressed);
        newPhotos.push({ file: compressed, preview, original: file.name });
      } catch {
        newPhotos.push({ file, preview: URL.createObjectURL(file), original: file.name });
      }
    }
    setPhotos(prev => [...prev, ...newPhotos].slice(0, 5));
  }, [photos]);

  const removePhoto = (idx) => setPhotos(prev => prev.filter((_, i) => i !== idx));

  // ── Voice recording ─────────────────────────────────────
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      mediaRef.current = new MediaRecorder(stream);
      mediaRef.current.ondataavailable = e => chunks.push(e.data);
      mediaRef.current.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach(t => t.stop());
      };
      mediaRef.current.start();
      setRecording(true);
    } catch {
      toast.error('Microphone permission denied');
    }
  };

  const stopRecording = () => {
    if (mediaRef.current?.state === 'recording') {
      mediaRef.current.stop();
      setRecording(false);
    }
  };

  // ── Submit ──────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!description && photos.length === 0 && !audioBlob) {
      toast.error(t('report.error_min_input'));
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      photos.forEach(p => fd.append('files', p.file, p.original || 'photo.jpg'));
      if (audioBlob) fd.append('files', audioBlob, 'voice.webm');
      if (description) fd.append('description', description);
      fd.append('severity', severity);
      if (category) fd.append('category', category);
      if (effectiveLoc) {
        fd.append('lat', effectiveLoc.lat);
        fd.append('lng', effectiveLoc.lng);
        if (effectiveLoc.address) fd.append('location_address', effectiveLoc.address);
      }

      const res = await reportApi.create(fd);
      toast.success(t('report.success'));

      if (res.data.safetyTips?.length) {
        setSafetyTips(res.data.safetyTips);
      }

      // Reset form
      setPhotos([]); setAudioBlob(null); setAudioUrl(null);
      setDescription(''); setSeverity('medium'); setCategory('');
    } catch (err) {
      if (!navigator.onLine) {
        toast.info(t('report.offline_queued'));
        // TODO: save to offline queue
      } else {
        toast.error(err.response?.data?.error || t('common.error'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 animate-fade-in">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">{t('report.title')}</h1>
        <p className="text-slate-400">{t('report.subtitle')}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* ── Section: Media ─────────────────────────────── */}
        <div className="glass-darker p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <span className="text-2xl">📸</span> {t('report.section_media')}
          </h2>

          {/* Photos */}
          <div className="mb-5">
            <label className="label">{t('report.photo_label')}</label>
            <p className="text-slate-500 text-xs mb-3">{t('report.photo_hint')}</p>

            {/* Photo grid */}
            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mb-3">
                {photos.map((p, i) => (
                  <div key={i} className="relative aspect-square rounded-lg overflow-hidden group">
                    <img src={p.preview} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removePhoto(i)}
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-500 text-white text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >×</button>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full border-2 border-dashed border-slate-600 hover:border-civic-500 rounded-xl p-6 text-slate-400 hover:text-civic-400 transition-colors text-center"
            >
              <div className="text-3xl mb-1">📷</div>
              <div className="text-sm">Tap to add photos ({photos.length}/5)</div>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              capture="environment"
              className="hidden"
              onChange={e => handlePhotoAdd(e.target.files)}
            />
          </div>

          {/* Voice recording */}
          <div>
            <label className="label">{t('report.voice_label')}</label>
            <div className="flex items-center gap-3">
              {!audioUrl ? (
                <button
                  type="button"
                  onMouseDown={startRecording}
                  onMouseUp={stopRecording}
                  onTouchStart={startRecording}
                  onTouchEnd={stopRecording}
                  onClick={recording ? stopRecording : startRecording}
                  className={`flex-1 py-4 rounded-xl border-2 transition-all font-medium flex items-center justify-center gap-3
                    ${recording
                      ? 'border-red-500 bg-red-500/10 text-red-400 recording-pulse'
                      : 'border-slate-600 hover:border-civic-500 text-slate-400 hover:text-civic-400'
                    }`}
                >
                  <span className={`w-3 h-3 rounded-full ${recording ? 'bg-red-500' : 'bg-slate-500'}`} />
                  {recording ? t('report.voice_stop') : t('report.voice_record')}
                </button>
              ) : (
                <div className="flex-1 flex items-center gap-3">
                  <audio src={audioUrl} controls className="flex-1 h-10" />
                  <button
                    type="button"
                    onClick={() => { setAudioBlob(null); setAudioUrl(null); }}
                    className="text-slate-400 hover:text-red-400 text-sm transition-colors"
                  >
                    {t('report.voice_retake')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Section: Location ──────────────────────────── */}
        <div className="glass-darker p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <span className="text-2xl">📍</span> {t('report.section_location')}
          </h2>

          {/* GPS status */}
          <div className={`mb-4 px-4 py-3 rounded-xl text-sm flex items-center gap-2
            ${geo.loading ? 'bg-slate-700/30 text-slate-400'
              : geo.error  ? 'bg-red-900/20 text-red-400'
              : 'bg-green-900/20 text-green-400'}`}
          >
            {geo.loading && (
              <><span className="w-3 h-3 border border-slate-400 border-t-transparent rounded-full animate-spin" />
              {t('report.gps_detecting')}</>
            )}
            {!geo.loading && !geo.error && (
              <><span>✓</span> {t('report.gps_found')}: {geo.address?.substring(0, 60)}...</>
            )}
            {!geo.loading && geo.error && (
              <><span>⚠</span> {t('report.gps_error')}</>
            )}
          </div>

          {/* Map pin picker */}
          <LocationPicker
            defaultLat={geo.lat || 8.5241}
            defaultLng={geo.lng || 76.9366}
            onChange={setLocation}
          />
        </div>

        {/* ── Section: Details ───────────────────────────── */}
        <div className="glass-darker p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <span className="text-2xl">📝</span> {t('report.section_details')}
          </h2>

          {/* Description */}
          <div className="mb-5">
            <label className="label">{t('report.description_label')}</label>
            <textarea
              className="input min-h-[100px] resize-none"
              placeholder={t('report.description_placeholder')}
              value={description}
              onChange={e => setDescription(e.target.value)}
              maxLength={1000}
            />
            <div className="text-right text-slate-600 text-xs mt-1">{description.length}/1000</div>
          </div>

          {/* Category */}
          <div className="mb-5">
            <label className="label">{t('report.category_label')}</label>
            <select
              className="input"
              value={category}
              onChange={e => setCategory(e.target.value)}
            >
              {CATEGORIES.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>

          {/* Severity */}
          <div>
            <label className="label">{t('report.severity_label')}</label>
            <div className="grid grid-cols-2 gap-3">
              {SEVERITIES.map(s => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => setSeverity(s.value)}
                  className={`p-3 rounded-xl border-2 text-left transition-all
                    ${severity === s.value
                      ? `border-current ${
                          s.value === 'low'      ? 'border-green-500 bg-green-500/10 text-green-400' :
                          s.value === 'medium'   ? 'border-amber-500 bg-amber-500/10 text-amber-400' :
                          s.value === 'high'     ? 'border-red-500 bg-red-500/10 text-red-400' :
                          'border-purple-500 bg-purple-500/10 text-purple-400'
                        }`
                      : 'border-slate-600 text-slate-400 hover:border-slate-500'
                    }`}
                >
                  <div className="font-medium text-sm">{s.label}</div>
                  <div className="text-xs opacity-70 mt-0.5">{s.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── Submit ─────────────────────────────────────── */}
        <button
          type="submit"
          disabled={submitting}
          className="btn-primary w-full text-lg py-4 flex items-center justify-center gap-3"
        >
          {submitting ? (
            <><span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            {t('report.submitting')}</>
          ) : (
            <><span>🚨</span> {t('report.submit')}</>
          )}
        </button>

        <p className="text-center text-slate-500 text-xs">
          Reports are processed by AI and routed to the relevant authority within seconds.
        </p>
      </form>

      {/* Safety tips modal */}
      {safetyTips && (
        <SafetyTipsModal tips={safetyTips} onClose={() => setSafetyTips(null)} />
      )}
    </div>
  );
}
