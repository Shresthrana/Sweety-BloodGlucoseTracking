import { useState } from 'react';
import { api } from './api.js';

export default function Auth({ onLogin }) {
  const [isNew, setIsNew] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');

  const field = (key, label, type) => (
    <label>
      {label}
      <input type={type} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );

  async function submit(e) {
    e.preventDefault();
    try {
      const { token, user } = await api(`/auth/${isNew ? 'register' : 'login'}`, { method: 'POST', body: form });
      onLogin(token, user);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="narrow">
      <h1>Sweety – Blood Glucose Tracker</h1>
      <p>Keep track of your blood glucose.</p>
      <form onSubmit={submit} noValidate>
        {isNew && field('name', 'Name', 'text')}
        {field('email', 'Email', 'email')}
        {field('password', 'Password', 'password')}
        {error && <p role="alert">{error}</p>}
        <button className="primary">{isNew ? 'Sign up' : 'Log in'}</button>
      </form>
      <button onClick={() => { setIsNew(!isNew); setError(''); }}>
        {isNew ? 'I already have an account' : 'Create an account'}
      </button>
    </main>
  );
}
