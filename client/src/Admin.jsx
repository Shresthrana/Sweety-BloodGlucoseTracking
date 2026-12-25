import { useEffect, useState } from 'react';
import { api } from './api.js';

export default function Admin({ onPopup }) {
  const [overview, setOverview] = useState(null);
  const [doctor, setDoctor] = useState({ name: '', email: '', password: '' });
  const [doctorId, setDoctorId] = useState('');
  const [patientId, setPatientId] = useState('');
  const [error, setError] = useState('');

  const load = () => api('/admin/overview').then(setOverview).catch((err) => setError(err.message));
  useEffect(() => { load(); }, []);

  async function createDoctor(event) {
    event.preventDefault();
    try {
      await api('/admin/doctors', { method: 'POST', body: doctor });
      setDoctor({ name: '', email: '', password: '' });
      await load();
      onPopup({ title: 'Doctor created', message: 'The doctor account has been created.' });
    } catch (err) {
      setError(err.message);
    }
  }

  async function assignPatient(event) {
    event.preventDefault();
    try {
      await api('/admin/assignments', { method: 'POST', body: { doctorId, patientId } });
      await load();
      onPopup({ title: 'Patient assigned', message: 'The patient has been assigned to the doctor.' });
    } catch (err) {
      setError(err.message);
    }
  }

  function removeAssignment(assignment) {
    onPopup({
      title: 'Remove assignment?',
      message: `Remove ${assignment.patientName} from ${assignment.doctorName}'s patients?`,
      confirmLabel: 'Remove',
      cancelLabel: 'Cancel',
      onConfirm: async () => {
        try {
          await api(`/admin/assignments/${assignment.doctorId}/${assignment.patientId}`, { method: 'DELETE' });
          await load();
          onPopup({ title: 'Assignment removed', message: 'The patient assignment has been removed.' });
        } catch (err) {
          setError(err.message);
        }
      },
    });
  }

  return (
    <>
      <h2>Administration</h2>
      {error && <p role="alert">{error}</p>}
      <form onSubmit={createDoctor} noValidate>
        <h3>Create doctor account</h3>
        <label>Name<input value={doctor.name} onChange={(event) => setDoctor({ ...doctor, name: event.target.value })} /></label>
        <label>Email<input type="email" value={doctor.email} onChange={(event) => setDoctor({ ...doctor, email: event.target.value })} /></label>
        <label>Password<input type="password" value={doctor.password} onChange={(event) => setDoctor({ ...doctor, password: event.target.value })} /></label>
        <button className="primary">Create doctor</button>
      </form>

      <form onSubmit={assignPatient} noValidate>
        <h3>Assign patient to doctor</h3>
        <label>
          Doctor
          <select value={doctorId} onChange={(event) => setDoctorId(event.target.value)} required>
            <option value="">Choose a doctor</option>
            {overview?.doctors.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.email})</option>)}
          </select>
        </label>
        <label>
          Patient
          <select value={patientId} onChange={(event) => setPatientId(event.target.value)} required>
            <option value="">Choose a patient</option>
            {overview?.patients.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.email})</option>)}
          </select>
        </label>
        <button className="primary">Assign patient</button>
      </form>

      <section>
        <h3>Doctor assignments</h3>
        {overview?.assignments.length ? (
          <ul>
            {overview.assignments.map((assignment) => (
              <li key={`${assignment.doctorId}-${assignment.patientId}`}>
                <span>{assignment.patientName} — {assignment.doctorName}</span>
                <button className="delete-button" onClick={() => removeAssignment(assignment)}>Remove</button>
              </li>
            ))}
          </ul>
        ) : <p>No doctor assignments yet.</p>}
      </section>

      <section>
        <h3>Daily reminder log</h3>
        {overview?.reminders.length ? (
          <ul>
            {overview.reminders.map((reminder) => (
              <li key={reminder.id}>
                <span>{reminder.date} — {reminder.patientName}</span>
                <strong>{reminder.readingCount} readings</strong>
              </li>
            ))}
          </ul>
        ) : <p>No reminder logs yet.</p>}
      </section>
    </>
  );
}
