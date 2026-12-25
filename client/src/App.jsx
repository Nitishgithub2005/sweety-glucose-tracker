import { useCallback, useEffect, useState } from 'react';
import {
  apiRequest,
  clearStoredAuth,
  getStoredAuth,
  setStoredAuth,
} from './api/client.js';

const SLOTS = [
  { value: 'morning_fasting', label: 'Morning Fasting' },
  { value: 'after_breakfast', label: 'After Breakfast' },
  { value: 'after_lunch', label: 'After Lunch' },
  { value: 'after_dinner', label: 'After Dinner' },
];

const SLOT_LABELS = Object.fromEntries(SLOTS.map((s) => [s.value, s.label]));

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}
function formatDisplayDate(isoDate) {
  if (!isoDate) return '';
  const [year, month, day] = String(isoDate).split('-');
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

function AuthView({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login' ? { email, password } : { name, email, password };
      const data = await apiRequest(endpoint, { method: 'POST', body: payload });
      setStoredAuth(data.token, data.user);
      onAuth(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function fillDemo() {
    setMode('login');
    setEmail('demo@sweety.app');
    setPassword('SweetyDemo123!');
    setError('');
  }

  return (
    <div className="container">
      <div className="card auth-card">
        <h1 style={{ marginTop: 0, marginBottom: 4 }}>Sweety</h1>
        <p className="muted" style={{ marginTop: 0, marginBottom: 20 }}>
          Blood Glucose Tracker — {mode === 'login' ? 'Sign in' : 'Create account'}
        </p>

        {error && <div className="error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="name">Name</label>
              <input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={mode === 'register' ? 6 : 1}
              required
            />
          </div>

          <div className="actions-row" style={{ marginTop: 16 }}>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : 'Register'}
            </button>
            <button type="button" className="btn-secondary" onClick={fillDemo}>
              Use Demo Account
            </button>
          </div>
        </form>

        <p className="muted" style={{ marginTop: 16, marginBottom: 0 }}>
          {mode === 'login' ? 'Need an account?' : 'Already have an account?'}{' '}
          <button
            type="button"
            className="btn-link"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
            }}
          >
            {mode === 'login' ? 'Register' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  );
}

export default function App() {
  const initialAuth = getStoredAuth();
  const [token, setToken] = useState(initialAuth?.token || null);
  const [user, setUser] = useState(initialAuth?.user || null);

  const today = getTodayDateString();
  const [selectedDate, setSelectedDate] = useState(today);
  const [period, setPeriod] = useState('daily');

  const [readings, setReadings] = useState([]);
  const [report, setReport] = useState(null);

  const [slot, setSlot] = useState('morning_fasting');
  const [valueMgDl, setValueMgDl] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loadingData, setLoadingData] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchDashboard = useCallback(async () => {
    if (!token) return;
    setLoadingData(true);
    try {
      const [readingsRes, reportRes] = await Promise.all([
        apiRequest(`/api/readings?date=${selectedDate}`, { token }),
        apiRequest(`/api/reports?period=${period}&date=${selectedDate}`, { token }),
      ]);
      setReadings(readingsRes.readings || []);
      setReport(reportRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingData(false);
    }
  }, [token, selectedDate, period]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  function handleAuth(nextToken, nextUser) {
    setToken(nextToken);
    setUser(nextUser);
    setError('');
  }

  function handleLogout() {
    clearStoredAuth();
    setToken(null);
    setUser(null);
    setReadings([]);
    setReport(null);
  }

  async function handleSaveReading(e) {
    e.preventDefault();
    setError('');
    setNotice('');

    const parsedValue = Number(valueMgDl);
    if (!Number.isInteger(parsedValue) || parsedValue < 40 || parsedValue > 600) {
      setError('Value must be a whole number between 40 and 600 mg/dL.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await apiRequest(`/api/readings/${editingId}`, {
          method: 'PUT',
          token,
          body: {
            reading_date: selectedDate,
            slot,
            value_mg_dl: parsedValue,
          },
        });
        setNotice('Reading updated.');
      } else {
        await apiRequest('/api/readings', {
          method: 'POST',
          token,
          body: {
            reading_date: selectedDate,
            slot,
            value_mg_dl: parsedValue,
          },
        });
        setNotice('Reading added.');
      }

      setEditingId(null);
      setValueMgDl('');
      await fetchDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleEdit(reading) {
    setEditingId(reading.id);
    setSlot(reading.slot);
    setValueMgDl(String(reading.value_mg_dl));
    setError('');
    setNotice('');
  }

  function requestDelete(reading) {
    setPendingDelete(reading);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setError('');
    setNotice('');
    setDeleting(true);
    try {
      await apiRequest(`/api/readings/${target.id}`, { method: 'DELETE', token });
      if (editingId === target.id) {
        setEditingId(null);
        setValueMgDl('');
      }
      setPendingDelete(null);
      setNotice('Reading deleted.');
      await fetchDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  if (!token) {
    return <AuthView onAuth={handleAuth} />;
  }

  // return (
  //   <div className="container">
  //     <div className="header">
  //       <div>
  //         <h1>Sweety</h1>
  //         <p>Signed in as {user?.name || user?.email}</p>
  //       </div>
  //       <button type="button" className="btn-secondary" onClick={handleLogout}>
  //         Sign Out
  //       </button>
  //     </div>

  //     {error && <div className="error">{error}</div>}
  //     {notice && <div className="success">{notice}</div>}

  //     <div className="card">
  //       <div className="actions-row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
  //         <h2 style={{ margin: 0, fontSize: '1.15rem' }}>
  //           {editingId ? 'Edit Reading' : 'Log Reading'}
  //         </h2>
  //         <div className="actions-row">
  //           <label htmlFor="selectedDate">Date</label>
  //           <input
  //             id="selectedDate"
  //             type="date"
  //             max={today}
  //             value={selectedDate}
  //             onChange={(e) => {
  //               setSelectedDate(e.target.value);
  //               setEditingId(null);
  //               setError('');
  //               setNotice('');
  //             }}
  //           />
  //         </div>
  //       </div>

  //       <form className="form-grid" onSubmit={handleSaveReading}>
  //         <div className="field">
  //           <label htmlFor="slot">Slot</label>
  //           <select
  //             id="slot"
  //             value={slot}
  //             onChange={(e) => setSlot(e.target.value)}
  //           >
  //             {SLOTS.map((s) => (
  //               <option key={s.value} value={s.value}>
  //                 {s.label}
  //               </option>
  //             ))}
  //           </select>
  //         </div>

  //         <div className="field">
  //           <label htmlFor="valueMgDl">Glucose (mg/dL)</label>
  //           <input
  //             id="valueMgDl"
  //             type="number"
  //             min="40"
  //             max="600"
  //             step="1"
  //             placeholder="e.g. 110"
  //             value={valueMgDl}
  //             onChange={(e) => setValueMgDl(e.target.value)}
  //             required
  //           />
  //         </div>

  //         <div className="actions-row">
  //           <button type="submit" className="btn-primary" disabled={submitting}>
  //             {submitting ? 'Saving...' : editingId ? 'Update' : 'Add Reading'}
  //           </button>
  //           {editingId && (
  //             <button
  //               type="button"
  //               className="btn-secondary"
  //               onClick={() => {
  //                 setEditingId(null);
  //                 setValueMgDl('');
  //               }}
  //             >
  //               Cancel
  //             </button>
  //           )}
  //         </div>
  //       </form>
  //     </div>

  //     <div className="card">
  //       <h2 style={{ marginTop: 0, marginBottom: 8, fontSize: '1.15rem' }}>
  //         Readings for {selectedDate} ({readings.length}/4)
  //       </h2>

  //       {loadingData && readings.length === 0 ? (
  //         <p className="muted">Loading readings...</p>
  //       ) : readings.length === 0 ? (
  //         <p className="muted">No readings logged for this date.</p>
  //       ) : (
  //         <table>
  //           <thead>
  //             <tr>
  //               <th>Slot</th>
  //               <th>Value (mg/dL)</th>
  //               <th>Actions</th>
  //             </tr>
  //           </thead>
  //           <tbody>
  //             {readings.map((r) => (
  //               <tr key={r.id}>
  //                 <td>{SLOT_LABELS[r.slot] || r.slot}</td>
  //                 <td><strong>{r.value_mg_dl}</strong></td>
  //                 <td>
  //                   <div className="actions-row">
  //                     <button
  //                       type="button"
  //                       className="btn-secondary"
  //                       onClick={() => handleEdit(r)}
  //                     >
  //                       Edit
  //                     </button>
  //                     <button
  //                       type="button"
  //                       className="btn-danger"
  //                       onClick={() => requestDelete(r)}
  //                     >
  //                       Delete
  //                     </button>
  //                   </div>
  //                 </td>
  //               </tr>
  //             ))}
  //           </tbody>
  //         </table>
  //       )}
  //     </div>

  //     <div className="card">
  //       <h2 style={{ marginTop: 0, marginBottom: 12, fontSize: '1.15rem' }}>
  //         Reports
  //       </h2>

  //       <div className="tabs">
  //         {[
  //           { id: 'daily', label: 'Daily' },
  //           { id: 'mtd', label: 'Month to Date' },
  //           { id: 'monthly', label: 'Prior Month' },
  //         ].map((t) => (
  //           <button
  //             key={t.id}
  //             type="button"
  //             className={`tab ${period === t.id ? 'active' : ''}`}
  //             onClick={() => setPeriod(t.id)}
  //           >
  //             {t.label}
  //           </button>
  //         ))}
  //       </div>

  //       {report && (
  //         <>
  //           <p className="muted" style={{ margin: 0 }}>
  //             Range: {report.range.start} to {report.range.end}
  //           </p>
  //           <div className="stats-grid">
  //             <div className="stat">
  //               <div className="stat-label">Count</div>
  //               <div className="stat-value">{report.summary.count}</div>
  //             </div>
  //             <div className="stat">
  //               <div className="stat-label">Average</div>
  //               <div className="stat-value">
  //                 {report.summary.average !== null ? `${report.summary.average}` : '—'}
  //               </div>
  //             </div>
  //             <div className="stat">
  //               <div className="stat-label">Min</div>
  //               <div className="stat-value">
  //                 {report.summary.min !== null ? `${report.summary.min}` : '—'}
  //               </div>
  //             </div>
  //             <div className="stat">
  //               <div className="stat-label">Max</div>
  //               <div className="stat-value">
  //                 {report.summary.max !== null ? `${report.summary.max}` : '—'}
  //               </div>
  //             </div>
  //           </div>
  //         </>
  //       )}
  //     </div>

  //     {pendingDelete && (
  //       <div
  //         className="modal-backdrop"
  //         role="dialog"
  //         aria-modal="true"
  //         aria-labelledby="delete-modal-title"
  //         onClick={() => !deleting && setPendingDelete(null)}
  //       >
  //         <div className="card modal-card" onClick={(e) => e.stopPropagation()}>
  //           <h2 id="delete-modal-title" style={{ marginTop: 0, marginBottom: 8, fontSize: '1.15rem' }}>
  //             Delete Reading?
  //           </h2>
  //           <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
  //             Remove{' '}
  //             <strong>{SLOT_LABELS[pendingDelete.slot] || pendingDelete.slot}</strong>{' '}
  //             (<strong>{pendingDelete.value_mg_dl} mg/dL</strong>) for{' '}
  //             <strong>{selectedDate}</strong>? This cannot be undone.
  //           </p>
  //           <div className="actions-row" style={{ justifyContent: 'flex-end' }}>
  //             <button
  //               type="button"
  //               className="btn-secondary"
  //               disabled={deleting}
  //               onClick={() => setPendingDelete(null)}
  //             >
  //               Cancel
  //             </button>
  //             <button
  //               type="button"
  //               className="btn-danger"
  //               disabled={deleting}
  //               onClick={confirmDelete}
  //             >
  //               {deleting ? 'Deleting...' : 'Delete'}
  //             </button>
  //           </div>
  //         </div>
  //       </div>
  //     )}
  //   </div>
  // );
return (
    <div className="container">
      <header className="header">
        <div>
          <h1>Sweety</h1>
          <p>Signed in as {user?.name || user?.email}</p>
        </div>
        <button type="button" className="btn-secondary" onClick={handleLogout}>
          Sign Out
        </button>
      </header>

      {error && <div className="error">{error}</div>}
      {notice && <div className="success">{notice}</div>}

      {/* Top Hero: Reports & KPI Strip */}
      <section className="card reports-hero">
        <div className="card-head">
          <div>
            <h2 className="card-title">Reports</h2>
            {report && (
              <p className="muted" style={{ margin: '2px 0 0' }}>
                {formatDisplayDate(report.range.start)} to {formatDisplayDate(report.range.end)}
              </p>
            )}
          </div>

          <div className="tabs" style={{ marginBottom: 0 }}>
            {[
              { id: 'daily', label: 'Daily' },
              { id: 'mtd', label: 'Month to Date' },
              { id: 'monthly', label: 'Prior Month' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                className={`tab ${period === t.id ? 'active' : ''}`}
                onClick={() => setPeriod(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {report && (
          <div className="stats-grid">
            <div className="stat">
              <div className="stat-label">Count</div>
              <div className="stat-value">{report.summary.count}</div>
            </div>
            <div className="stat">
              <div className="stat-label">Average</div>
              <div className="stat-value">
                {report.summary.average !== null ? `${report.summary.average}` : '—'}
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">Min</div>
              <div className="stat-value">
                {report.summary.min !== null ? `${report.summary.min}` : '—'}
              </div>
            </div>
            <div className="stat">
              <div className="stat-label">Max</div>
              <div className="stat-value">
                {report.summary.max !== null ? `${report.summary.max}` : '—'}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Main 2-Column Workspace */}
      <div className="dashboard-grid">
        <aside className="card form-panel">
          <h2 className="card-title" style={{ marginBottom: 14 }}>
            {editingId ? 'Edit Reading' : 'Log Reading'}
          </h2>

          <form onSubmit={handleSaveReading}>
            <div className="field">
              <label htmlFor="selectedDate">Date</label>
              <input
                id="selectedDate"
                type="date"
                max={today}
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value);
                  setEditingId(null);
                  setError('');
                  setNotice('');
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="slot">Slot</label>
              <select
                id="slot"
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
              >
                {SLOTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="valueMgDl">Glucose (mg/dL)</label>
              <input
                id="valueMgDl"
                type="number"
                min="40"
                max="600"
                step="1"
                placeholder="e.g. 110"
                value={valueMgDl}
                onChange={(e) => setValueMgDl(e.target.value)}
                required
              />
            </div>

            <div className="actions-row" style={{ marginTop: 16 }}>
              <button type="submit" className="btn-primary" style={{ flex: 1 }} disabled={submitting}>
                {submitting ? 'Saving...' : editingId ? 'Update Reading' : 'Add Reading'}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setEditingId(null);
                    setValueMgDl('');
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </aside>

        <section className="card">
          <div className="card-head">
           <h2 className="card-title">Readings for {formatDisplayDate(selectedDate)}</h2>
            <span className="pill">{readings.length} / 4 logged</span>
          </div>

          {loadingData && readings.length === 0 ? (
            <p className="muted">Loading readings...</p>
          ) : readings.length === 0 ? (
            <p className="muted">No readings logged for this date.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Slot</th>
                  <th>Value (mg/dL)</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {readings.map((r) => (
                  <tr key={r.id}>
                    <td>{SLOT_LABELS[r.slot] || r.slot}</td>
                    <td>
                      <strong>{r.value_mg_dl}</strong>
                    </td>
                    <td>
                      <div className="actions-row">
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => handleEdit(r)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn-danger"
                          onClick={() => requestDelete(r)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {pendingDelete && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          onClick={() => !deleting && setPendingDelete(null)}
        >
          <div className="card modal-card" onClick={(e) => e.stopPropagation()}>
            <h2 id="delete-modal-title" className="card-title" style={{ marginBottom: 8 }}>
              Delete Reading?
            </h2>
            <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
              Remove{' '}
              <strong>{SLOT_LABELS[pendingDelete.slot] || pendingDelete.slot}</strong>{' '}
              (<strong>{pendingDelete.value_mg_dl} mg/dL</strong>) for{' '}
              <strong>{formatDisplayDate(selectedDate)}</strong>? This cannot be undone.
            </p>
            <div className="actions-row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn-secondary"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                disabled={deleting}
                onClick={confirmDelete}
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
