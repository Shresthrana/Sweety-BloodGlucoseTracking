import { useEffect, useState } from 'react';
import { api, SLOTS, today } from './api.js';

const emptyForm = () => ({ date: today(), slot: 'morning_fasting', value: '' });

export default function Readings() {
  const [readings, setReadings] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState('');

  const load = () => api('/readings').then(setReadings).catch((err) => setError(err.message));
  useEffect(() => { load(); }, []);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  function reset() {
    setForm(emptyForm());
    setEditId(null);
    setError('');
  }

  async function submit(e) {
    e.preventDefault();
    try {
      await api(editId ? `/readings/${editId}` : '/readings', { method: editId ? 'PUT' : 'POST', body: form });
      reset();
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(reading) {
    if (!window.confirm(`Delete the ${SLOTS[reading.slot]} reading for ${reading.date}?`)) return;
    try {
      await api(`/readings/${reading.id}`, { method: 'DELETE' });
      if (editId === reading.id) reset();
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <form onSubmit={submit} noValidate>
        <h2>{editId ? 'Edit reading' : 'Add reading'}</h2>
        <label>Date<input type="date" name="date" max={today()} value={form.date} onChange={change} /></label>
        <label>
          Time slot
          <select name="slot" value={form.slot} onChange={change}>
            {Object.entries(SLOTS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label>Value (mg/dl)<input type="number" inputMode="numeric" name="value" value={form.value} onChange={change} /></label>
        {error && <p role="alert">{error}</p>}
        <button className="primary">{editId ? 'Save changes' : 'Add reading'}</button>
        {editId && <button type="button" onClick={reset}>Cancel</button>}
      </form>

      {readings?.length === 0 && <p>No readings yet. Add your first one above.</p>}
      <ul>
        {readings?.map((r) => (
          <li key={r.id}>
            <span>{r.date}, {SLOTS[r.slot]}</span>
            <strong>{r.value} mg/dl</strong>
            <button onClick={() => { setForm(r); setEditId(r.id); setError(''); }}>Edit</button>
            <button onClick={() => remove(r)}>Delete</button>
          </li>
        ))}
      </ul>
    </>
  );
}
