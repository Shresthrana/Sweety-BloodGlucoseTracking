import { useState } from 'react';
import Auth from './Auth.jsx';
import Readings from './Readings.jsx';
import Reports from './Reports.jsx';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [page, setPage] = useState('readings');

  function login(newToken) {
    localStorage.setItem('token', newToken);
    setToken(newToken);
  }
  function logout() {
    localStorage.removeItem('token');
    setToken(null);
    setPage('readings');
  }

  if (!token) return <Auth onLogin={login} />;
  return (
    <main>
      <header>
        <h1>Sweety</h1>
        <nav>
          {['readings', 'reports'].map((name) => (
            <button key={name} aria-current={page === name} onClick={() => setPage(name)}>
              {name === 'readings' ? 'Readings' : 'Reports'}
            </button>
          ))}
          <button onClick={logout}>Log out</button>
        </nav>
      </header>
      {page === 'readings' ? <Readings /> : <Reports />}
    </main>
  );
}
