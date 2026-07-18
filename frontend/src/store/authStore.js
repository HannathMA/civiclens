import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { disconnectSocket } from '../services/socket';

const useAuthStore = create(
  persist(
    (set) => ({
      user:  null,
      token: null,

      login: (user, token) => set({ user, token }),

      logout: () => {
        disconnectSocket();
        set({ user: null, token: null });
      },

      updateUser: (updates) =>
        set((state) => ({ user: { ...state.user, ...updates } })),
    }),
    {
      name: 'civiclens_auth',
      partialize: (state) => ({ user: state.user, token: state.token }),
    }
  )
);

export default useAuthStore;
