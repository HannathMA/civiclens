import { io } from 'socket.io-client';
import { toast } from 'react-toastify';

let socket = null;

export function initSocket(token) {
  if (socket?.connected) return socket;

  socket = io('/', {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
  });

  socket.on('connect', () => console.log('[Socket] connected'));
  socket.on('disconnect', () => console.log('[Socket] disconnected'));

  // Listen for status updates on the citizen's own reports
  socket.on('report_status_update', ({ reportId, status, notes }) => {
    const statusLabel = status.replace(/_/g, ' ');
    toast.info(`📋 Report update: status changed to "${statusLabel}"`, {
      autoClose: 6000,
    });
  });

  // Critical alert for authority dashboards
  socket.on('critical_alert', ({ reportId, severity, category, location }) => {
    toast.error(
      `🚨 CRITICAL ALERT: ${category} at ${location || 'unknown location'}`,
      { autoClose: false, closeButton: true }
    );
    // Play alert sound
    try {
      const audio = new Audio('/alert.mp3');
      audio.play().catch(() => {});
    } catch {}
  });

  socket.on('new_report', ({ severity, ai_category, location_address }) => {
    if (['high','critical'].includes(severity)) {
      toast.warning(`⚠️ New ${severity} report: ${ai_category} — ${location_address || 'location TBD'}`, {
        autoClose: 8000,
      });
    }
  });

  socket.on('report_merged', ({ parentId, mergedCount }) => {
    toast.info(`🔗 Duplicate merged. Report now has ${mergedCount} citizen confirmations.`, {
      autoClose: 5000,
    });
  });

  return socket;
}

export function getSocket() { return socket; }

export function disconnectSocket() {
  if (socket) { socket.disconnect(); socket = null; }
}
