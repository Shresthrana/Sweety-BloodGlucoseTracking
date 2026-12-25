import { lazy, Suspense, useEffect, useState } from 'react';
import { api, SLOTS, today } from './api.js';

const TITLES = { daily: 'Daily', monthToDate: 'Month to date', previousMonth: 'Previous month' };
const MonthlyChart = lazy(() => import('./MonthlyChart.jsx'));

export default function Reports({ patientId }) {
  const [date, setDate] = useState(today);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let stale = false; // ignore slow responses for an older date
    setReport(null);
    setError('');
    const path = patientId
      ? `/doctor/patients/${patientId}/reports?date=${date}`
      : `/reports?date=${date}`;
    api(path)
      .then((data) => !stale && setReport(data))
      .catch((err) => !stale && setError(err.message));
    return () => { stale = true; };
  }, [date, patientId]);

  return (
    <>
      <label>Report date<input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} /></label>
      {error && <p role="alert">{error}</p>}
      {report?.monthlyTrend?.length > 0 && (
        <section>
          <h2>Monthly glucose trend</h2>
          <div className="chart-container">
            <Suspense fallback={<p>Loading chart...</p>}>
              <MonthlyChart data={report.monthlyTrend} />
            </Suspense>
          </div>
        </section>
      )}
      {report && Object.entries(TITLES).map(([key, title]) => {
        const r = report[key];
        return (
          <section key={key}>
            <h2>{title}</h2>
            <p>{r.from === r.to ? r.from : `${r.from} to ${r.to}`}</p>
            {r.count === 0 ? <p>No readings for this period yet.</p> : (
              <dl>
                {[['Highest', r.highest], ['Lowest', r.lowest], ['Average', r.average.toFixed(1)], ['Readings', r.count]].map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
            )}
            {r.readings?.length > 0 && (
              <ul>{r.readings.map((x) => <li key={x.id}><span>{SLOTS[x.slot]}</span><strong>{x.value} mg/dl</strong></li>)}</ul>
            )}
          </section>
        );
      })}
    </>
  );
}
