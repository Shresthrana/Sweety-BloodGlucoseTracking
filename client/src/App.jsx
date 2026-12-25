import { useCallback, useState } from 'react';
import Auth from './Auth.jsx';
import Popup from './Popup.jsx';
import Readings from './Readings.jsx';
import Reports from './Reports.jsx';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [page, setPage] = useState('readings');
  const [popup, setPopup] = useState(null);
  const closePopup = useCallback(() => setPopup(null), []);

  function login(newToken) {
    localStorage.setItem('token', newToken);
    setToken(newToken);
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
        setPage('readings');
      },
    });
  }

  if (!token) return <Auth onLogin={login} />;
  return (
    <main>
      <header>
        <h1>Sweety – Blood Glucose Tracker</h1>
        <nav>
          {['readings', 'reports'].map((name) => (
            <button
              key={name}
              className={name === 'readings' ? 'readings-button' : 'reports-button'}
              aria-current={page === name}
              onClick={() => setPage(name)}
            >
              {name === 'readings' ? 'Readings' : 'Reports'}
            </button>
          ))}
        </nav>
        <button className="logout-button" onClick={logout}>Log out</button>
      </header>
      {page === 'readings'
        ? <Readings onPopup={setPopup} />
        : <Reports />}
      <Popup popup={popup} onClose={closePopup} />
    </main>
  );
}
