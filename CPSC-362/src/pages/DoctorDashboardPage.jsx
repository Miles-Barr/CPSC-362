import { useEffect, useState } from "react";
import {
  createPrescription,
  getAssignedPatients,
  getDoctorPatientDashboard,
  updateDoctorPatientDetails,
  updatePrescription,
} from "../api/apiClient.js";
import PatientDetailsEditor from "./PatientDetailsEditor.jsx";

const emptyPrescription = {
  name: "",
  dosage: "",
  instructions: "",
  refillsRemaining: "0",
};

function formatDate(value) {
  if (!value) return "Not recorded";
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(date);
}

function formatDateTime(value) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
}

function recordedValue(value) {
  return value || "Not recorded";
}

function VitalItem({ label, value, unit }) {
  return (
    <div className="vital-item">
      <span>{label}</span>
      <strong>{value || "—"}</strong>
      {value && unit && <small>{unit}</small>}
    </div>
  );
}

// Doctors see only patients assigned to them by the server. Selecting a patient
// causes a second authorized request; the patient ID in the URL is never enough
// by itself to grant access.
export default function DoctorDashboardPage({ profile, onLogout }) {
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [prescriptionPatientId, setPrescriptionPatientId] = useState("");
  const [dashboard, setDashboard] = useState(null);
  const [prescription, setPrescription] = useState(emptyPrescription);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingDetails, setEditingDetails] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let isMounted = true;
    getAssignedPatients()
      .then(({ patients: assignedPatients }) => {
        if (!isMounted) return;
        setPatients(assignedPatients);
        setLoadingDashboard(Boolean(assignedPatients[0]));
        setSelectedPatientId((current) => current || assignedPatients[0]?.id || "");
        setPrescriptionPatientId((current) => current || assignedPatients[0]?.id || "");
        setError("");
      })
      .catch((requestError) => {
        if (isMounted) setError(requestError.message);
      })
      .finally(() => {
        if (isMounted) setLoadingPatients(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedPatientId) return undefined;
    let isMounted = true;

    getDoctorPatientDashboard(selectedPatientId)
      .then((patientDashboard) => {
        if (isMounted) {
          setDashboard(patientDashboard);
          setError("");
        }
      })
      .catch((requestError) => {
        if (isMounted) setError(requestError.message);
      })
      .finally(() => {
        if (isMounted) setLoadingDashboard(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedPatientId, reloadKey]);

  function selectPatient(patientId) {
    setDashboard(null);
    setLoadingDashboard(true);
    setError("");
    setActionMessage("");
    setPrescriptionPatientId(patientId);

    // The first patient is selected automatically. If that same patient is
    // clicked again, its ID does not change, so force the loading effect to
    // rerun instead of leaving the dashboard on its loading state.
    if (patientId === selectedPatientId) {
      setReloadKey((current) => current + 1);
    } else {
      setSelectedPatientId(patientId);
    }
  }

  function updateForm(event) {
    const { name, value } = event.target;
    setPrescription((current) => ({ ...current, [name]: value }));
  }

  async function saveDetails(patientId, changes) {
    setSaving(true);
    setError("");
    setActionMessage("");
    try {
      await updateDoctorPatientDetails(patientId, changes);
      setEditingDetails(false);
      setActionMessage("Patient record saved.");
      setDashboard(null);
      setLoadingDashboard(true);
      setReloadKey((current) => current + 1);
    } finally {
      setSaving(false);
    }
  }

  async function addPrescription(event) {
    event.preventDefault();
    const targetPatientId = prescriptionPatientId || selectedPatientId;
    const targetPatient = patients.find((patient) => patient.id === targetPatientId);
    setSaving(true);
    setError("");
    setActionMessage("");
    try {
      await createPrescription(targetPatientId, {
        ...prescription,
        refillsRemaining: Number(prescription.refillsRemaining),
      });
      setPrescription(emptyPrescription);
      setActionMessage(
        `Prescription saved for ${targetPatient?.displayName || "the selected patient"} and added to the audit log.`,
      );
      if (targetPatientId !== selectedPatientId) {
        setDashboard(null);
        setLoadingDashboard(true);
        setSelectedPatientId(targetPatientId);
      } else {
        setReloadKey((current) => current + 1);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function discontinue(medication) {
    const confirmed = window.confirm(`Discontinue ${medication.name}?`);
    if (!confirmed) return;

    setSaving(true);
    setError("");
    setActionMessage("");
    try {
      await updatePrescription(selectedPatientId, medication.id, {
        status: "discontinued",
      });
      setActionMessage(`${medication.name} was discontinued and audited.`);
      setReloadKey((current) => current + 1);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="patient-portal doctor-portal">
      <aside className="portal-sidebar">
        <a className="portal-brand" href="#patients" aria-label="TuffyHealth Network home">
          <img className="portal-logo" src="/tuffyhealth-logo.png" alt="" />
          <span>
            <strong>TuffyHealth</strong>
            <small>Clinical portal</small>
          </span>
        </a>

        <nav className="portal-nav" aria-label="Doctor dashboard navigation">
          <a className="active" href="#patients">Assigned patients</a>
          <a href="#patient-record">Patient record</a>
          <a href="#clinical-history">Clinical history</a>
          <a href="#latest-vitals">Latest vitals</a>
          <a href="#new-prescription">New prescription</a>
        </nav>

        <div className="sidebar-account">
          <span className="account-avatar" aria-hidden="true">
            {profile.username.charAt(0).toUpperCase()}
          </span>
          <div><strong>{profile.username}</strong><small>Doctor account</small></div>
        </div>

        <button className="sign-out-button" type="button" onClick={onLogout}>Sign out</button>
      </aside>

      <main className="portal-main" id="patients">
        <header className="portal-header">
          <div>
            <p className="section-eyebrow">Clinical dashboard</p>
            <h1>Assigned patients</h1>
            <p>Select a patient to review their record and manage prescriptions.</p>
          </div>
          <span className="live-badge">Server-authorized access</span>
        </header>

        {error && <p className="portal-alert error-message" role="alert">{error}</p>}
        {actionMessage && <p className="portal-alert success-message" role="status">{actionMessage}</p>}

        <section className="dashboard-panel" aria-labelledby="patient-list-title">
          <div className="section-heading">
            <div><p className="section-eyebrow">Care team</p><h2 id="patient-list-title">Your patients</h2></div>
            <p>{patients.length} active {patients.length === 1 ? "assignment" : "assignments"}</p>
          </div>

          {loadingPatients ? <p className="empty-copy">Loading assigned patients…</p> : (
            patients.length > 0 ? (
              <div className="patient-selector">
                {patients.map((patient) => (
                  <button
                    className={patient.id === selectedPatientId ? "patient-select active" : "patient-select"}
                    key={patient.id}
                    type="button"
                    disabled={saving || editingDetails}
                    onClick={() => selectPatient(patient.id)}
                  >
                    <strong>{patient.displayName}</strong>
                    <span>Date of birth: {formatDate(patient.dateOfBirth)}</span>
                  </button>
                ))}
              </div>
            ) : <p className="empty-copy">No patients are assigned to this doctor.</p>
          )}
        </section>

        {loadingDashboard && <section className="dashboard-panel request-state"><h2>Loading patient record…</h2></section>}

        {!loadingDashboard && dashboard && (
          <>
            <section className="dashboard-panel" id="patient-record" aria-labelledby="record-title">
              <div className="section-heading">
                <div>
                  <p className="section-eyebrow">Authorized patient record</p>
                  <h2 id="record-title">{dashboard.patient.displayName}</h2>
                </div>
                <div className="record-heading-actions">
                  <p>Date of birth: {formatDate(dashboard.patient.dateOfBirth)}</p>
                  {!editingDetails && (
                    <button className="compact-button" type="button" disabled={saving}
                      onClick={() => setEditingDetails(true)}>Edit patient details</button>
                  )}
                </div>
              </div>

              <div className="doctor-record-grid">
                <article>
                  <span>Next appointment</span>
                  <strong>{dashboard.upcomingAppointment
                    ? formatDate(dashboard.upcomingAppointment.startsAt)
                    : "None scheduled"}</strong>
                </article>
                <article>
                  <span>Active medications</span>
                  <strong>{dashboard.medications.length}</strong>
                </article>
                <article>
                  <span>Blood type</span>
                  <strong>{recordedValue(dashboard.healthSummary?.bloodType)}</strong>
                </article>
                <article>
                  <span>Preferred pharmacy</span>
                  <strong>{dashboard.pharmacy?.name || "Not selected"}</strong>
                </article>
              </div>

              {editingDetails ? (
                <PatientDetailsEditor
                  key={dashboard.patient.id}
                  record={dashboard}
                  saving={saving}
                  onCancel={() => setEditingDetails(false)}
                  onSave={saveDetails}
                />
              ) : <>
              <div className="clinical-history-grid" id="clinical-history">
                <article className="clinical-detail-card allergy-card">
                  <p className="section-eyebrow">Clinical alert</p>
                  <h3>Allergies</h3>
                  <p>{recordedValue(dashboard.healthSummary?.allergies)}</p>
                </article>
                <article className="clinical-detail-card">
                  <p className="section-eyebrow">Background</p>
                  <h3>Medical history</h3>
                  <p>{recordedValue(dashboard.healthSummary?.medicalHistory)}</p>
                </article>
                <article className="clinical-detail-card">
                  <p className="section-eyebrow">Procedures</p>
                  <h3>Surgical history</h3>
                  <p>{recordedValue(dashboard.healthSummary?.surgicalHistory)}</p>
                </article>
              </div>

              <div className="doctor-care-grid">
                <article className="doctor-information-card">
                  <div className="section-heading compact-heading">
                    <div><p className="section-eyebrow">Patient details</p><h3>Contact information</h3></div>
                  </div>
                  <dl className="contact-detail-list">
                    <div>
                      <dt>Email</dt>
                      <dd>{dashboard.patient.contact?.email
                        ? <a href={`mailto:${dashboard.patient.contact.email}`}>{dashboard.patient.contact.email}</a>
                        : "Not recorded"}</dd>
                    </div>
                    <div>
                      <dt>Phone</dt>
                      <dd>{dashboard.patient.contact?.phone
                        ? <a href={`tel:${dashboard.patient.contact.phone.replace(/[^0-9+]/g, "")}`}>{dashboard.patient.contact.phone}</a>
                        : "Not recorded"}</dd>
                    </div>
                    <div><dt>Address</dt><dd>{recordedValue(dashboard.patient.contact?.address)}</dd></div>
                  </dl>
                </article>

                <article className="doctor-information-card appointment-context-card">
                  <div className="section-heading compact-heading">
                    <div><p className="section-eyebrow">Current care</p><h3>Current or upcoming appointment</h3></div>
                  </div>
                  {dashboard.upcomingAppointment ? (
                    <div className="appointment-context">
                      <strong>{dashboard.upcomingAppointment.type}</strong>
                      <p>{formatDateTime(dashboard.upcomingAppointment.startsAt)}</p>
                      <dl>
                        <div><dt>Reason</dt><dd>{recordedValue(dashboard.upcomingAppointment.reason)}</dd></div>
                        <div><dt>Location</dt><dd>{recordedValue(dashboard.upcomingAppointment.location)}</dd></div>
                      </dl>
                    </div>
                  ) : <p className="empty-copy">No current or upcoming appointment is scheduled.</p>}
                </article>
              </div>

              <section className="latest-vitals-card" id="latest-vitals" aria-labelledby="vitals-title">
                <div className="section-heading">
                  <div><p className="section-eyebrow">Last completed visit</p><h3 id="vitals-title">Latest vitals</h3></div>
                  {dashboard.lastCompletedVisit && <p>{formatDateTime(dashboard.lastCompletedVisit.startsAt)}</p>}
                </div>
                {dashboard.latestVitals ? (
                  <div className="vitals-grid">
                    <VitalItem
                      label="Blood pressure"
                      value={dashboard.latestVitals.systolic || dashboard.latestVitals.diastolic
                        ? `${dashboard.latestVitals.systolic ?? "—"}/${dashboard.latestVitals.diastolic ?? "—"}`
                        : null}
                      unit="mmHg"
                    />
                    <VitalItem label="Heart rate" value={dashboard.latestVitals.heartRate} unit="bpm" />
                    <VitalItem label="Respiratory rate" value={dashboard.latestVitals.respiratoryRate} unit="breaths/min" />
                    <VitalItem label="Temperature" value={dashboard.latestVitals.temperatureF} unit="°F" />
                    <VitalItem label="Oxygen saturation" value={dashboard.latestVitals.oxygenSaturation} unit="%" />
                    <VitalItem label="Height" value={dashboard.latestVitals.heightInches} unit="in" />
                    <VitalItem label="Weight" value={dashboard.latestVitals.weightPounds} unit="lb" />
                  </div>
                ) : <p className="empty-copy">No vitals recorded for the last completed visit.</p>}
              </section>
              </>}

              <div className="section-heading medication-section-heading">
                <div><p className="section-eyebrow">Medication list</p><h3>Active prescriptions</h3></div>
              </div>

              <div className="medication-list doctor-medication-list">
                {dashboard.medications.length > 0 ? dashboard.medications.map((medication) => (
                  <article className="medication-item" key={medication.id}>
                    <div className="medication-icon" aria-hidden="true">Rx</div>
                    <div className="medication-copy">
                      <div className="medication-title"><h3>{medication.name}</h3><strong>{medication.dosage}</strong></div>
                      <p>{medication.instructions}</p>
                      <small>{medication.refillsRemaining} refills remaining</small>
                    </div>
                    <button className="outline-danger-button" type="button" disabled={saving || editingDetails} onClick={() => discontinue(medication)}>
                      Discontinue
                    </button>
                  </article>
                )) : <p className="empty-copy">No active medications are on file.</p>}
              </div>
            </section>

            <section className="dashboard-panel" id="new-prescription" aria-labelledby="prescription-title">
              <div className="section-heading">
                <div><p className="section-eyebrow">Medication order</p><h2 id="prescription-title">Add a prescription</h2></div>
                <p>Every saved change is written to the audit log.</p>
              </div>

              <form className="prescription-form" onSubmit={addPrescription}>
                <label className="wide-field">
                  Patient
                  <select
                    value={prescriptionPatientId}
                    onChange={(event) => setPrescriptionPatientId(event.target.value)}
                    required
                  >
                    <option value="" disabled>Select a patient</option>
                    {patients.map((patient) => (
                      <option key={patient.id} value={patient.id}>{patient.displayName}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Medication name
                  <input name="name" value={prescription.name} onChange={updateForm} maxLength="160" required />
                </label>
                <label>
                  Dosage
                  <input name="dosage" value={prescription.dosage} onChange={updateForm} placeholder="10 mg" maxLength="120" required />
                </label>
                <label className="wide-field">
                  Instructions
                  <input name="instructions" value={prescription.instructions} onChange={updateForm} maxLength="500" required />
                </label>
                <label>
                  Refills
                  <input name="refillsRemaining" type="number" min="0" max="24" value={prescription.refillsRemaining} onChange={updateForm} required />
                </label>
                <button className="primary-button prescription-submit" type="submit" disabled={saving || editingDetails}>
                  {saving ? "Saving…" : "Save prescription"}
                </button>
              </form>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

