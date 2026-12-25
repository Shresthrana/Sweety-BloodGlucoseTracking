import { useEffect, useState } from 'react';
import { api, SLOTS, today } from './api.js';

const emptyForm = () => ({ date: today(), slot: 'morning_fasting', value: '' });

export default function Readings({ onPopup }) {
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
      const wasEditing = editId !== null;
      await api(wasEditing ? `/readings/${editId}` : '/readings', { method: wasEditing ? 'PUT' : 'POST', body: form });
      reset();
      load();
      onPopup({
        title: wasEditing ? 'Reading updated' : 'Reading added',
        message: wasEditing ? 'The changes have been saved successfully.' : 'Readings added successfully.',
      });
    } catch (err) {
      setError(err.message);
    }
  }

  function remove(reading) {
    onPopup({
      title: 'Delete reading?',
      message: `Do you want to delete the ${SLOTS[reading.slot]} reading for ${reading.date}?`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      onConfirm: async () => {
        try {
          await api(`/readings/${reading.id}`, { method: 'DELETE' });
          if (editId === reading.id) reset();
          load();
          onPopup({ title: 'Reading deleted', message: 'The reading has been deleted successfully.' });
        } catch (err) {
          setError(err.message);
        }
      },
    });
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
            <button className="edit-button" onClick={() => { setForm(r); setEditId(r.id); setError(''); }}>Edit</button>
            <button className="delete-button" onClick={() => remove(r)}>Delete</button>
          </li>
        ))}
      </ul>
    </>
  );
}
