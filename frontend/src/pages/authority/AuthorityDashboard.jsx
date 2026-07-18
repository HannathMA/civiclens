import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { dashboardApi, reportApi } from '../../services/api';
import useAuthStore from '../../store/authStore';
import LocationPicker from '../../components/LocationPicker';

const SEV_COLOR = {
  low: '#22c55e', medium: '#f59e0b',
  high: '#ef4444', critical: '#7c3aed',
};

const STATUS_FLOW = ['received', 'in_progress', 'resolved', 'false_report'];

const CATEGORY_ICONS = {
  water_leakage: '💧', fire: '🔥', road_accident: '🚗',
  electrical_hazard: '⚡', building_damage: '🏚️', flooding: '🌊',
  waste_overflow: '🗑️', pothole: '🕳️', tree_fall: '🌳', other: '❓',
};

// ── Analytics cards ────────────────────────────────────────
function StatCard({ label, value, icon, color = 'text-white' }) {
  return (
    <div className="glass-darker p-5 flex items-center gap-4">
      <div className="text-3xl">{icon}</div>
      <div>
        <div className={`text-2xl font-bold ${color}`}>{value ?? '—'}</div>
        <div className="text-slate-400 text-sm">{label}</div>
      </div>
    </div>
  );
}

// ── Report row in list ─────────────────────────────────────
function ReportRow({ report, onStatusChange }) {
  const [updating, setUpdating] = useState(false);
  const [notes, setNotes]       = useState('');
  const [showNotes, setShowNotes] = useState(false);

  const cat = report.ai_category || report.category || 'other';

  const handleStatus = async (status) => {
    setUpdating(true);
    try {
      await reportApi.updateStatus(report.id, status, notes || null);
      onStatusChange(report.id, status);
      toast.success(`Status updated to "${status.replace(/_/g, ' ')}"`);
      setShowNotes(false);
      setNotes('');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Update failed');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className={`glass-darker p-4 border-l-4 transition-all
      ${report.severity === 'critical' ? 'border-purple-500' :
        report.severity === 'high'     ? 'border-red-500' :
        report.severity === 'medium'   ? 'border-amber-500' : 'border-green-500'}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <span className="text-2xl flex-shrink-0">{CATEGORY_ICONS[cat] || '❓'}</span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-white font-medium capitalize">
                {cat.replace(/_/g, ' ')}
              </span>
              <span className={`badge-${report.severity}`}>{report.severity}</span>
              <span className={`badge-${report.status}`}>{report.status.replace(/_/g,' ')}</span>
              {report.merged_count > 1 && (
                <span className="text-xs bg-civic-900/60 text-civic-400 px-2 py-0.5 rounded-full border border-civic-800">
                  👥 {report.merged_count} reports
                </span>
              )}
            </div>
            {report.description && (
              <p className="text-slate-400 text-sm mt-1 truncate max-w-md">{report.description}</p>
            )}
            <div className="text-slate-500 text-xs mt-1 flex items-center gap-3">
              {report.location_address && <span>📍 {report.location_address.substring(0, 50)}...</span>}
              <span>{new Date(report.created_at).toLocaleString('en-IN')}</span>
              {report.reporter_name && <span>👤 {report.reporter_name}</span>}
            </div>
          </div>
        </div>

        {/* Action buttons */}
        {!['resolved','false_report'].includes(report.status) && (
          <div className="flex flex-col gap-1.5 flex-shrink-0">
            {STATUS_FLOW.filter(s => s !== report.status).slice(0, 2).map(s => (
              <button
                key={s}
                onClick={() => s === 'false_report' ? setShowNotes(true) : handleStatus(s)}
                disabled={updating}
                className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all
                  ${s === 'resolved'     ? 'bg-green-600/30 text-green-400 hover:bg-green-600/50' :
                    s === 'false_report' ? 'bg-red-600/30 text-red-400 hover:bg-red-600/50' :
                    s === 'in_progress'  ? 'bg-amber-600/30 text-amber-400 hover:bg-amber-600/50' :
                    'bg-blue-600/30 text-blue-400 hover:bg-blue-600/50'}`}
              >
                {s.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Notes input for false report */}
      {showNotes && (
        <div className="mt-3 pt-3 border-t border-slate-700/50">
          <input
            type="text"
            className="input text-sm !py-2 mb-2"
            placeholder="Reason for marking false (optional)"
            value={notes}
            onChange={e => setNotes(e.target.value)}
          />
          <div className="flex gap-2">
            <button onClick={() => handleStatus('false_report')} className="btn-danger !px-3 !py-1.5 text-xs">
              Confirm False Report
            </button>
            <button onClick={() => setShowNotes(false)} className="btn-secondary !px-3 !py-1.5 text-xs">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main dashboard ─────────────────────────────────────────
export default function AuthorityDashboard() {
  const { t }    = useTranslation();
  const { user } = useAuthStore();

  const [reports,    setReports]    = useState([]);
  const [analytics,  setAnalytics]  = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [view,       setView]       = useState('list'); // list | map
  const [filters,    setFilters]    = useState({ status: '', severity: '', category: '' });
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, aRes] = await Promise.all([
        dashboardApi.getReports(Object.fromEntries(Object.entries(filters).filter(([,v]) => v))),
        dashboardApi.getAnalytics(),
      ]);
      setReports(rRes.data.reports);
      setAnalytics(aRes.data);
    } catch (err) {
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, [filters, refreshKey]);

  useEffect(() => { load(); }, [load]);

  // Auto-refresh every 60 seconds
  useEffect(() => {
    const interval = setInterval(() => setRefreshKey(k => k + 1), 60_000);
    return () => clearInterval(interval);
  }, []);

  const handleStatusChange = (reportId, status) => {
    setReports(prev => prev.map(r => r.id === reportId ? { ...r, status } : r));
  };

  // Map markers from reports
  const mapMarkers = reports
    .filter(r => r.lat && r.lng)
    .map(r => ({
      lat: r.lat,
      lng: r.lng,
      color: SEV_COLOR[r.severity] || '#3b82f6',
      popup: `<div style="font-family:sans-serif;min-width:180px">
        <strong>${(r.ai_category || 'Unknown').replace(/_/g,' ')}</strong><br/>
        <span style="color:#94a3b8;font-size:12px">${r.severity} • ${r.status.replace(/_/g,' ')}</span><br/>
        ${r.location_address ? `<span style="font-size:11px">${r.location_address.substring(0,60)}...</span>` : ''}
      </div>`,
    }));

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white mb-1">
            {t('nav.dashboard')}
          </h1>
          <p className="text-slate-400 text-sm">
            {user?.name || user?.phone} · Jurisdiction Reports
          </p>
        </div>
        <button
          onClick={() => setRefreshKey(k => k + 1)}
          className="btn-secondary !px-3 !py-2 text-sm flex items-center gap-2"
        >
          <span className={loading ? 'animate-spin' : ''}>⟳</span>
          Refresh
        </button>
      </div>

      {/* Analytics */}
      {analytics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard icon="📋" label="Open Reports"    value={analytics.totals?.open}         color="text-blue-400" />
          <StatCard icon="🚨" label="Urgent Cases"    value={analytics.totals?.urgent}        color="text-red-400" />
          <StatCard icon="✅" label="Resolved"         value={analytics.totals?.resolved}      color="text-green-400" />
          <StatCard icon="⚡" label="Total Reports"   value={analytics.totals?.total}         color="text-white" />
        </div>
      )}

      {/* Category breakdown */}
      {analytics?.byCategory?.length > 0 && (
        <div className="glass-darker p-5 mb-6">
          <h3 className="text-white font-semibold mb-3 text-sm">Reports by Category</h3>
          <div className="flex flex-wrap gap-2">
            {analytics.byCategory.map(c => (
              <div key={c.category} className="flex items-center gap-1.5 bg-white/5 px-3 py-1.5 rounded-full text-sm">
                <span>{CATEGORY_ICONS[c.category] || '❓'}</span>
                <span className="text-slate-300 capitalize">{c.category.replace(/_/g,' ')}</span>
                <span className="text-civic-400 font-bold">{c.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters + view toggle */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <select
          className="input !w-auto !py-2 text-sm"
          value={filters.status}
          onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
        >
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="received">Received</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
        </select>
        <select
          className="input !w-auto !py-2 text-sm"
          value={filters.severity}
          onChange={e => setFilters(f => ({ ...f, severity: e.target.value }))}
        >
          <option value="">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <div className="ml-auto flex rounded-xl overflow-hidden border border-slate-700">
          <button
            onClick={() => setView('list')}
            className={`px-4 py-2 text-sm transition-colors ${view === 'list' ? 'bg-civic-700 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            ☰ List
          </button>
          <button
            onClick={() => setView('map')}
            className={`px-4 py-2 text-sm transition-colors ${view === 'map' ? 'bg-civic-700 text-white' : 'text-slate-400 hover:text-white'}`}
          >
            🗺 Map
          </button>
        </div>
      </div>

      {/* Map view */}
      {view === 'map' && (
        <div className="mb-6">
          <LocationPicker
            defaultLat={8.5241}
            defaultLng={76.9366}
            markers={mapMarkers}
            readOnly
            height="500px"
          />
          <div className="flex gap-4 mt-3 text-xs text-slate-400">
            {Object.entries(SEV_COLOR).map(([sev, color]) => (
              <div key={sev} className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full" style={{ background: color }} />
                <span className="capitalize">{sev}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* List view */}
      {view === 'list' && (
        <>
          {loading && (
            <div className="flex justify-center py-16">
              <div className="w-8 h-8 border-2 border-civic-500 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
          {!loading && reports.length === 0 && (
            <div className="glass-darker p-12 text-center">
              <div className="text-5xl mb-4">🎉</div>
              <p className="text-slate-400">No open reports matching your filters.</p>
            </div>
          )}
          {!loading && reports.length > 0 && (
            <div className="space-y-3">
              <p className="text-slate-500 text-sm mb-4">{reports.length} report(s)</p>
              {reports.map(r => (
                <ReportRow key={r.id} report={r} onStatusChange={handleStatusChange} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
