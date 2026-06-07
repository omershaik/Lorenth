import { create } from 'zustand';
import { api } from '../lib/api';

// ─── DEV BYPASS ───────────────────────────────────────────────────────────────
// Set to true to skip all auth and run as enterprise user for end-to-end testing.
// Flip back to false before deploying to production.
const DEV_BYPASS = true;

const DEV_USER = {
  id: 'dev-test-user',
  name: 'Omer (Dev)',
  email: 'omer@axiom.dev',
  tier: 'enterprise',
  role: 'admin',
  organization: { name: 'Axiom Dev', tier: 'enterprise' },
  reports_used: 0,
  reports_limit: 9999,
  workspaces: [{ id: 'dev-ws', name: 'Dev Workspace' }],
};
// ─────────────────────────────────────────────────────────────────────────────

export const useAuthStore = create((set, get) => ({
  user: DEV_BYPASS ? DEV_USER : null,
  loading: false,
  initialized: true,

  initialize: async () => {
    if (DEV_BYPASS) {
      set({ user: DEV_USER, loading: false, initialized: true });
      return;
    }
    const token = localStorage.getItem('lorenth_token');
    if (!token) {
      set({ loading: false, initialized: true });
      return;
    }
    try {
      const user = await api.getMe();
      set({ user, loading: false, initialized: true });
    } catch {
      api.clearTokens();
      set({ user: null, loading: false, initialized: true });
    }
  },

  login: async (email, password) => {
    const data = await api.login({ email, password });
    api.setToken(data.access_token);
    api.setRefreshToken(data.refresh_token);
    set({ user: data.user });
    return data;
  },

  register: async (email, password, name) => {
    const data = await api.register({ email, password, name });
    api.setToken(data.access_token);
    api.setRefreshToken(data.refresh_token);
    set({ user: data.user });
    return data;
  },

  loginWithGoogle: async (code) => {
    const data = await api.loginGoogle(code);
    api.setToken(data.access_token);
    api.setRefreshToken(data.refresh_token);
    set({ user: data.user });
    return data;
  },

  logout: () => {
    api.clearTokens();
    set({ user: null });
  },

  updateUser: (updates) => {
    set((state) => ({ user: { ...state.user, ...updates } }));
  },
}));
