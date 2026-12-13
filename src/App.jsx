import { useCallback, useMemo, useState } from 'react';
import Gallery from './components/Gallery.jsx';
import Home from './components/Home.jsx';

export default function App() {
  const [token, setToken] = useState(null);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState('register');

  const isLoggedIn = useMemo(() => Boolean(token), [token]);

  const handleLogin = useCallback((newToken) => {
    setToken(newToken);
    setShowAuth(false);
  }, []);

  const handleLogout = useCallback(async () => {
    if (token) {
      await fetch('/api/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    setToken(null);
  }, [token]);

  const handleUnauthorized = useCallback(() => {
    setToken(null);
    setAuthMode('login');
    setShowAuth(true);
  }, []);

  if (isLoggedIn) {
    return (
      <Gallery
        token={token}
        onLogout={handleLogout}
        onUnauthorized={handleUnauthorized}
      />
    );
  }

  return (
    <Home
      showAuth={showAuth}
      setShowAuth={setShowAuth}
      authMode={authMode}
      setAuthMode={setAuthMode}
      onLogin={handleLogin}
    />
  );
}
