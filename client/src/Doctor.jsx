import { useEffect, useState } from 'react';
import { api } from './api.js';
import Reports from './Reports.jsx';

export default function Doctor() {
  const [patients, setPatients] = useState(null);
  const [patientId, setPatientId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let stale = false;
    api('/doctor/patients')
      .then((data) => {
        if (stale) return;
        setPatients(data);
        setPatientId(data.length ? String(data[0].id) : '');
      })
      .catch((err) => !stale && setError(err.message));
    return () => { stale = true; };
  }, []);

  return (
    <>
      <h2>Assigned patients</h2>
      {error && <p role="alert">{error}</p>}
      {patients?.length > 0 && (
        <>
          <label>
            Patient
            <select value={patientId} onChange={(event) => setPatientId(event.target.value)}>
              {patients.map((patient) => (
                <option key={patient.id} value={patient.id}>{patient.name} ({patient.email})</option>
              ))}
            </select>
          </label>
          {patientId && <Reports key={patientId} patientId={patientId} />}
        </>
      )}
      {patients?.length === 0 && <p>No patients have been assigned to you.</p>}
    </>
  );
}
