import { create } from 'zustand';

// IndexedDB-backed offline queue key
const OFFLINE_QUEUE_KEY = 'civiclens_offline_queue';

function loadQueue() {
  try { return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]'); }
  catch { return []; }
}

function saveQueue(queue) {
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
}

const useReportStore = create((set, get) => ({
  // List of citizen's own reports
  reports: [],
  loading: false,
  error:   null,

  // Offline queue
  offlineQueue: loadQueue(),

  setReports: (reports) => set({ reports }),
  setLoading: (loading) => set({ loading }),
  setError:   (error)   => set({ error }),

  addToOfflineQueue: (reportData) => {
    const queue = [...get().offlineQueue, { ...reportData, queuedAt: Date.now() }];
    saveQueue(queue);
    set({ offlineQueue: queue });
  },

  removeFromOfflineQueue: (queuedAt) => {
    const queue = get().offlineQueue.filter(r => r.queuedAt !== queuedAt);
    saveQueue(queue);
    set({ offlineQueue: queue });
  },

  updateReportStatus: (reportId, status) =>
    set((state) => ({
      reports: state.reports.map(r =>
        r.id === reportId ? { ...r, status } : r
      ),
    })),
}));

export default useReportStore;
