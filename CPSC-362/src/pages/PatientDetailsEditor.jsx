import { useState } from "react";

const historyFields = [
  { name: "allergies", label: "Allergies", maxLength: 1000 },
  { name: "medicalHistory", label: "Medical history", maxLength: 4000 },
  { name: "surgicalHistory", label: "Surgical history", maxLength: 4000 },
];

const contactFields = [
  { name: "email", label: "Contact email", type: "email", maxLength: 254 },
  { name: "phone", label: "Phone", type: "tel", maxLength: 50 },
  { name: "address", label: "Address", maxLength: 500 },
];

const vitalFields = [
  { name: "systolic", label: "Systolic (mmHg)", min: 40, max: 300, step: 1 },
  { name: "diastolic", label: "Diastolic (mmHg)", min: 20, max: 200, step: 1 },
  { name: "heartRate", label: "Heart rate (bpm)", min: 20, max: 300, step: 1 },
  { name: "respiratoryRate", label: "Respiratory rate (breaths/min)", min: 5, max: 80, step: 1 },
  { name: "temperatureF", label: "Temperature (°F)", min: 80, max: 115, step: 0.1 },
  { name: "oxygenSaturation", label: "Oxygen saturation (%)", min: 0, max: 100, step: 0.01 },
  { name: "heightInches", label: "Height (in)", min: 1, max: 120, step: 0.01 },
  { name: "weightPounds", label: "Weight (lb)", min: 1, max: 1500, step: 0.01 },
];

function fieldValues(fields, source) {
  return Object.fromEntries(fields.map(({ name }) => [name, String(source?.[name] ?? "")]));
}

export default function PatientDetailsEditor({ record, saving, onCancel, onSave }) {
  const appointment = record.upcomingAppointment;
  const visit = record.lastCompletedVisit;
  const [original] = useState(() => ({
    history: fieldValues(historyFields, record.healthSummary),
    contact: fieldValues(contactFields, record.patient.contact),
    appointment: { reason: appointment?.reason ?? "" },
    vitals: fieldValues(vitalFields, record.latestVitals),
  }));
  const [draft, setDraft] = useState(original);
  const [error, setError] = useState("");

  function updateField(section, name, value) {
    setDraft((current) => ({
      ...current,
      [section]: { ...current[section], [name]: value },
    }));
  }

  function changed(section) {
    return Object.keys(draft[section]).some(
      (name) => draft[section][name] !== original[section][name],
    );
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    const changes = {};
    if (changed("history")) changes.history = draft.history;
    if (changed("contact")) changes.contact = draft.contact;
    if (appointment && changed("appointment")) {
      changes.appointment = { id: appointment.id, reason: draft.appointment.reason };
    }
    if (visit && changed("vitals")) {
      const measurements = Object.fromEntries(vitalFields.map(({ name }) => [
        name, draft.vitals[name] === "" ? null : Number(draft.vitals[name]),
      ]));
      changes.vitals = {
        ...measurements,
        appointmentId: visit.id,
        previousId: record.latestVitals?.id ?? null,
      };
    }
    if (Object.keys(changes).length === 0) {
      setError("Change at least one field before saving.");
      return;
    }

    try {
      await onSave(record.patient.id, changes);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <form className="patient-details-editor" onSubmit={submit} aria-label="Edit patient details">
      <fieldset disabled={saving}>
        <legend>Clinical history</legend>
        {historyFields.map(({ name, label, maxLength }) => (
          <label key={name}>
            {label}
            <textarea rows={2} maxLength={maxLength} value={draft.history[name]}
              onChange={(event) => updateField("history", name, event.target.value)} />
          </label>
        ))}
      </fieldset>

      <fieldset disabled={saving}>
        <legend>Contact information</legend>
        <div className="details-editor-grid">
          {contactFields.map(({ name, label, type = "text", maxLength }) => (
            <label key={name}>
              {label}
              <input type={type} maxLength={maxLength} value={draft.contact[name]}
                onChange={(event) => updateField("contact", name, event.target.value)} />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset disabled={saving}>
        <legend>Appointment reason</legend>
        {appointment ? (
          <label>
            Reason for {appointment.type}
            <textarea rows={2} maxLength={1000} value={draft.appointment.reason}
              onChange={(event) => updateField("appointment", "reason", event.target.value)} />
          </label>
        ) : <p className="empty-copy">No current or upcoming appointment is scheduled.</p>}
      </fieldset>

      <fieldset disabled={saving}>
        <legend>Vitals from the last completed visit</legend>
        {visit ? (
          <div className="details-editor-grid">
            {vitalFields.map(({ name, label, min, max, step }) => (
              <label key={name}>
                {label}
                <input type="number" min={min} max={max} step={step} value={draft.vitals[name]}
                  onChange={(event) => updateField("vitals", name, event.target.value)} />
              </label>
            ))}
          </div>
        ) : <p className="empty-copy">Vitals can be added once this patient has a completed visit.</p>}
      </fieldset>

      {error && <p className="error-message" role="alert">{error}</p>}
      <div className="details-editor-actions">
        <button className="primary-button" type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save patient record"}
        </button>
        <button className="compact-button" type="button" onClick={onCancel} disabled={saving}>Cancel</button>
      </div>
    </form>
  );
}
