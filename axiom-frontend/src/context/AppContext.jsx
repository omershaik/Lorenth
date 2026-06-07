import { create } from 'zustand';
import { api } from '../lib/api';

export const useAppStore = create((set, get) => ({
  // Usage
  usage: null,
  usageLoading: false,

  fetchUsage: async () => {
    set({ usageLoading: true });
    try {
      const usage = await api.getUsage();
      set({ usage, usageLoading: false });
    } catch {
      set({ usageLoading: false });
    }
  },

  // Reports
  reports: [],
  reportsLoading: false,

  fetchReports: async (params = {}) => {
    set({ reportsLoading: true });
    try {
      const data = await api.listReports(params);
      set({ reports: data.items || data, reportsLoading: false });
    } catch {
      set({ reportsLoading: false });
    }
  },

  // Briefs
  briefs: [],
  briefsLoading: false,

  fetchBriefs: async (params = {}) => {
    set({ briefsLoading: true });
    try {
      const data = await api.listBriefs(params);
      set({ briefs: data.items || data, briefsLoading: false });
    } catch {
      set({ briefsLoading: false });
    }
  },

  // Toasts
  toasts: [],
  addToast: (message, type = 'info') => {
    const id = Date.now();
    set((state) => ({ toasts: [...state.toasts, { id, message, type }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 4000);
  },

  // Upgrade modal
  showUpgradeModal: false,
  upgradeReason: '',
  openUpgradeModal: (reason = '') => set({ showUpgradeModal: true, upgradeReason: reason }),
  closeUpgradeModal: () => set({ showUpgradeModal: false, upgradeReason: '' }),
}));
