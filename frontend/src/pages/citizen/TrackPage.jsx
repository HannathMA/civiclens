import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { reportApi } from '../../services/api';
import useAuthStore from '../../store/authStore';

const STATUS_COLORS = {
  pending:      'badge-pending',
  received:     'badge-received',
  in_progress:  'badge-in_progress',
  resolved:     'badge-resolved',
  false_report: 'bg-red-500/20 text-red-400 border border-red-500/30 px-2 py-0.5 rounded-full text-xs',
  moderation:   'bg-slate-500/20 text-slate-400 border border-slate-500/30 px-2 py-0.5 rounded-full text-xs',
};

const SEV_COLORS = {
  low:      'badge-low',
  medium:   'badge-medium',
  high:     'badge-high',
  critical: 'badge-critical',
};

const CATEGORY_ICONS = {
  water_leakage:     '💧',
  fire:              '🔥',
  road_accident:     '🚗',
  electrical_hazard: '⚡',
  building_damage:   '🏚️',
  flooding:          '🌊',
  waste_overflow:    '🗑️',
  pothole:           '🕳️',
  tree_fall:         '🌳',
  other:             '❓',
};

function ReportCard({ report }) {
  const { t } = useTranslation();
  const cat = report.ai_category || report.category || 'other';
  const photos = (report.media_urls || []).filter(m => m.type === 'photo');

  return (
    <div className="glass-darker p-5 hover:bg-white/5 transition-all">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{CATEGORY_ICONS[cat] || '❓'}</span>
          <div>
            <div className="text-white font-medium capitalize">
              {cat.replace(/_/g, ' ')}
            </div>
            <div className="text-slate-500 text-xs mt-0.5">
              {new Date(report.created_at).toLocaleDateString('en-IN', {
                day: 'numeric', month: 'short', year: 'numeric',
                hour: '2-digit', minute: '2-digit',
              })}
            </div>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span className={SEV_COLORS[report.severity]}>
            {t(`severity.${report.severity}`)}
          </span>
          <span className={STATUS_COLORS[report.status] || 'badge-pending'}>
            {t(`status.${report.status}`)}
          </span>
        </div>
      </div>

      {report.description && (
        <p className="text-slate-300 text-sm mb-3 line-clamp-2">{report.description}</p>
      )}

      {photos.length > 0 && (
        <div className="flex gap-2 mb-3">
          {photos.slice(0, 3).map((p, i) => (
            <img key={i} src={p.url} alt="" className="w-16 h-16 object-cover rounded-lg border border-slate-700/50" />
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-slate-500">
        <div className="flex items-center gap-1">
          {report.location_address && (
            <><span>📍</span><span className="truncate max-w-[200px]">{report.location_address}</span></>
          )}
        </div>
        <div className="flex items-center gap-2">
          {report.authority_name && (
            <span className="text-slate-400">→ {report.authority_name}</span>
          )}
          {report.merged_count > 1 && (
            <span className="bg-civic-900/50 text-civic-400 px-2 py-0.5 rounded-full border border-civic-800">
              {report.merged_count} citizens
            </span>
          )}
        </div>
      </div>

      {/* ID */}
      <div className="mt-2 text-slate-600 text-xs font-mono">
        ID: {report.id.substring(0, 8).toUpperCase()}
      </div>
    </div>
  );
}

export default function TrackPage() {
  const { t }   = useTranslation();
  const { user } = useAuthStore();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  useEffect(() => {
    if (!user) return;
    reportApi.getMine()
      .then(res => setReports(res.data.reports))
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 animate-fade-in">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white mb-1">{t('track.title')}</h1>
          <p className="text-slate-400 text-sm">{t('track.subtitle')}</p>
        </div>
        <Link to="/report" className="btn-primary !px-4 !py-2 text-sm">
          + New Report
        </Link>
      </div>

      {!user && (
        <div className="glass-darker p-8 text-center">
          <div className="text-5xl mb-4">🔒</div>
          <p className="text-slate-400 mb-4">Sign in to view and track your submitted reports.</p>
          <Link to="/login" className="btn-primary">Sign In</Link>
        </div>
      )}

      {user && loading && (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-civic-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {user && !loading && error && (
        <div className="glass-darker p-6 text-center text-red-400">
          <p>{t('common.error')}: {error}</p>
          <button onClick={() => window.location.reload()} className="btn-secondary mt-4 !py-2 !px-4 text-sm">
            {t('common.retry')}
          </button>
        </div>
      )}

      {user && !loading && !error && reports.length === 0 && (
        <div className="glass-darker p-12 text-center">
          <div className="text-6xl mb-4">📭</div>
          <p className="text-slate-400 mb-6">{t('track.empty')}</p>
          <Link to="/report" className="btn-primary">Report Your First Hazard</Link>
        </div>
      )}

      {user && !loading && !error && reports.length > 0 && (
        <div className="space-y-4">
          {reports.map(r => (
            <ReportCard key={r.id} report={r} />
          ))}
        </div>
      )}
    </div>
  );
}
