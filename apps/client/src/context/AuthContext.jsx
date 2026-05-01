import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, bootSession, setAccessToken, setHouseholdId, setUnauthorizedHandler } from '@/lib/api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [households, setHouseholds] = useState([]);
  const [activeHousehold, setActiveHousehold] = useState(null);
  const [ready, setReady] = useState(false);

  async function loadHouseholds(preferId = null) {
    try {
      const data = await api('/households');
      setHouseholds(data.households);
      const stored = Number(preferId ?? localStorage.getItem('activeHouseholdId') ?? 0);
      const found = data.households.find((h) => h.id === stored) ?? data.households[0] ?? null;
      setActiveHousehold(found);
      setHouseholdId(found?.id ?? null);
      if (found) localStorage.setItem('activeHouseholdId', String(found.id));
      return data.households;
    } catch {
      setHouseholds([]);
      setActiveHousehold(null);
      setHouseholdId(null);
      return [];
    }
  }

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setAccessToken(null);
    });
    (async () => {
      const me = await bootSession();
      if (me) {
        setUser(me);
        await loadHouseholds();
      }
      setReady(true);
    })();
  }, []);

  async function login(username, password) {
    const data = await api('/auth/login', { method: 'POST', body: { username, password } });
    setAccessToken(data.accessToken);
    setUser(data.user);
    await loadHouseholds();
  }

  async function register(payload) {
    const data = await api('/auth/register', { method: 'POST', body: payload });
    setAccessToken(data.accessToken);
    setUser(data.user);
    await loadHouseholds();
  }

  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch {}
    setAccessToken(null);
    setUser(null);
    setHouseholds([]);
    setActiveHousehold(null);
    setHouseholdId(null);
    localStorage.removeItem('activeHouseholdId');
  }

  function selectHousehold(id) {
    const found = households.find((h) => h.id === id);
    if (!found) return;
    setActiveHousehold(found);
    setHouseholdId(found.id);
    localStorage.setItem('activeHouseholdId', String(found.id));
  }

  async function updateProfile(patch) {
    const data = await api('/auth/me', { method: 'PATCH', body: patch });
    setUser(data.user);
  }

  const value = useMemo(
    () => ({
      ready,
      user,
      households,
      activeHousehold,
      login,
      register,
      logout,
      selectHousehold,
      reloadHouseholds: loadHouseholds,
      updateProfile,
    }),
    [ready, user, households, activeHousehold],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth fuera de AuthProvider');
  return ctx;
}
