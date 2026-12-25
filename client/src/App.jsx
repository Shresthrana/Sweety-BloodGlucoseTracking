import { useCallback, useEffect, useState } from 'react';
import Admin from './Admin.jsx';
import Auth from './Auth.jsx';
import Doctor from './Doctor.jsx';
import Popup from './Popup.jsx';
import Readings from './Readings.jsx';
import Reports from './Reports.jsx';
import { api } from './api.js';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [user, setUser] = useState(null);
  const [userError, setUserError] = useState('');
  const [page, setPage] = useState('readings');
  const [popup, setPopup] = useState(null);
  const closePopup = useCallback(() => setPopup(null), []);

  useEffect(() => {
    if (!token) {
      setUser(null);
      return undefined;
    }
    let stale = false;
    api('/auth/me')
      .then(({ user: currentUser }) => {
        if (stale) return;
        setUser(currentUser);
        setPage(currentUser.role === 'admin' ? 'admin' : currentUser.role === 'doctor' ? 'doctor' : 'readings');
      })
      .catch((err) => !stale && setUserError(err.message));
    return () => { stale = true; };
  }, [token]);

  function login(newToken, newUser) {
    localStorage.setItem('token', newToken);
    setToken(newToken);
    setUser(newUser);
    setUserError('');
    setPage(newUser.role === 'admin' ? 'admin' : newUser.role === 'doctor' ? 'doctor' : 'readings');
  }
  function logout() {
    setPopup({
      title: 'Log out?',
      message: 'Do you want to log out?',
      confirmLabel: 'Log Out',
      cancelLabel: 'Cancel',
      onConfirm: () => {
        localStorage.removeItem('token');
        setToken(null);
        setUser(null);
        setPage('readings');
      },
    });
  }

  if (!token) return <Auth onLogin={login} />;
  if (!user) {
    return (
      <main>
        <p role={userError ? 'alert' : undefined}>{userError || 'Loading account...'}</p>
        {userError && <button onClick={() => window.location.reload()}>Retry</button>}
      </main>
    );
  }

  const pages = user.role === 'admin'
    ? [{ id: 'admin', label: 'Administration' }]
    : user.role === 'doctor'
      ? [{ id: 'doctor', label: 'Patients' }]
      : [{ id: 'readings', label: 'Readings' }, { id: 'reports', label: 'Reports' }];

  return (
    <main>
      <header>
        <h1>Sweety – Blood Glucose Tracker</h1>
        <nav>
          {pages.map(({ id, label }) => (
            <button
              key={id}
              className={id === 'readings' ? 'readings-button' : id === 'reports' ? 'reports-button' : ''}
              aria-current={page === id}
              onClick={() => setPage(id)}
            >
              {label}
            </button>
          ))}
        </nav>
        <button className="logout-button" onClick={logout}>Log out</button>
      </header>
      {page === 'admin' ? <Admin onPopup={setPopup} />
        : page === 'doctor' ? <Doctor />
          : page === 'reports' ? <Reports />
            : <Readings onPopup={setPopup} />}
      <Popup popup={popup} onClose={closePopup} />
    </main>
  );
}
