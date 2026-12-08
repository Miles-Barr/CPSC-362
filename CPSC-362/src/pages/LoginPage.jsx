import { useState } from "react";

// These are login choices only. App verifies the choice against the database.
const roles = [
  { id: "patient", label: "Patient", detail: "My care and visits" },
  { id: "doctor", label: "Doctor", detail: "Clinical workspace" },
  { id: "staff", label: "Staff", detail: "Operations portal" },
];

function RoleIcon({ role }) {
  if (role === "doctor") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 3v4a5 5 0 0 0 10 0V3M5 3h4M15 3h4M12 12v2a4.5 4.5 0 0 0 9 0v-1" />
        <circle cx="21" cy="11" r="1.75" />
      </svg>
    );
  }

  if (role === "staff") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3" />
        <path d="M9 3h6v4H9zM8 12h8M8 16h5" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

// LoginPage owns form state and delegates authentication work to App through
// the onLogin and onSignUp function props.
export default function LoginPage({ onLogin, onSignUp }) {
  const [mode, setMode] = useState("login");
  const [selectedRole, setSelectedRole] = useState("patient");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const creatingAccount = mode === "signup";

  function changeMode(nextMode) {
    setMode(nextMode);
    setErrorMessage("");
    setSuccessMessage("");
    setUsername("");
    setEmail("");
    setPassword("");
    setShowPassword(false);
  }

  async function handleSubmit(event) {
    // React handles the submission, so prevent the browser's normal page reload.
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setSubmitting(true);

    try {
      // The same form supports two modes while App owns the Supabase calls.
      if (creatingAccount) {
        const result = await onSignUp({ username, email, password });

        if (result.requiresEmailConfirmation) {
          setSuccessMessage("Account created. Check your email to confirm it, then sign in as Patient.");
          setPassword("");
        }
      } else {
        await onLogin({ email, password, selectedRole });
      }
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-shell">
      <aside className="auth-story" aria-label="About the TuffyHealth portal">
        <a className="auth-brand" href="/" aria-label="TuffyHealth home">
          <span className="auth-brand-mark" aria-hidden="true" />
          <span>
            <strong>TuffyHealth</strong>
            <small>Connected care network</small>
          </span>
        </a>

        <div className="auth-story-copy">
          <p className="auth-eyebrow">Care that stays connected</p>
          <h1>One secure place for every part of your care.</h1>
          <p>
            Access your health information and keep up to date with your care.
          </p>
        </div>

        <div className="auth-insight-card" aria-hidden="true">
          <div className="insight-card-header">
            <span className="insight-icon" />
            <div><strong>Your care, in view</strong><small>Secure patient portal</small></div>
            <span className="insight-status">Protected</span>
          </div>
          <div className="insight-lines"><span /><span /><span /></div>
          <div className="insight-metrics">
            <div><small>Next visit</small><strong>Care team</strong></div>
            <div><small>Records</small><strong>Connected</strong></div>
          </div>
        </div>

        <p className="auth-story-footer">Serving patients and care teams across Orange County</p>
      </aside>

      <section className="auth-access" aria-labelledby="login-title">
        <div className="auth-card">
          <a className="auth-brand auth-brand-mobile" href="/" aria-label="TuffyHealth home">
            <span className="auth-brand-mark" aria-hidden="true" />
            <span><strong>TuffyHealth</strong><small>Connected care network</small></span>
          </a>

          <div className="auth-mode-switch" role="group" aria-label="Account access options">
            <button
              type="button"
              aria-pressed={!creatingAccount}
              className={!creatingAccount ? "active" : ""}
              onClick={() => changeMode("login")}
            >
              Sign in
            </button>
            <button
              type="button"
              aria-pressed={creatingAccount}
              className={creatingAccount ? "active" : ""}
              onClick={() => changeMode("signup")}
            >
              Create account
            </button>
          </div>

          <header className="auth-card-header">
            <p className="auth-eyebrow">Secure portal access</p>
            <h2 id="login-title">{creatingAccount ? "Create your patient account" : "Welcome back"}</h2>
            <p>
              {creatingAccount
                ? "Enter your details to get started with the patient portal."
                : "Choose your role and enter your credentials to continue."}
            </p>
          </header>

          <form className="auth-form" onSubmit={handleSubmit} aria-busy={submitting} autoComplete="off">
          {creatingAccount ? (
            <div className="account-note">
              <RoleIcon role="patient" />
              <span><strong>Patient account</strong><small>New accounts begin with patient access.</small></span>
            </div>
          ) : (
            <fieldset className="role-selector">
              <legend>Choose your account type</legend>
              <div className="role-options">
                {roles.map((role) => (
                  <button
                    type="button"
                    className={selectedRole === role.id ? "role-button active" : "role-button"}
                    aria-pressed={selectedRole === role.id}
                    key={role.id}
                    onClick={() => setSelectedRole(role.id)}
                  >
                    <RoleIcon role={role.id} />
                    <span><strong>{role.label}</strong><small>{role.detail}</small></span>
                    <span className="role-check" aria-hidden="true">✓</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {creatingAccount && (
            <div className="form-field">
              <label htmlFor="username">Username</label>
              <input
                id="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                pattern="[A-Za-z0-9_]{3,30}"
                title="Use 3–30 letters, numbers, or underscores."
                placeholder="Choose a username"
                required
              />
            </div>
          )}

          <div className="form-field">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="off"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="password">Password</label>
            <div className="password-field">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete={creatingAccount ? "new-password" : "current-password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={creatingAccount ? 12 : undefined}
                placeholder={creatingAccount ? "At least 12 characters" : "Enter your password"}
                required
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((current) => !current)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {creatingAccount && (
            <p className="field-help">Use 12 or more characters for a stronger password.</p>
          )}

          {errorMessage && (
            <p className="error-message" role="alert">
              {errorMessage}
            </p>
          )}

          {successMessage && (
            <p className="success-message" role="status">
              {successMessage}
            </p>
          )}

          <button className="primary-button auth-submit" type="submit" disabled={submitting}>
            {submitting
              ? creatingAccount
                ? "Creating account..."
                : "Signing in..."
              : creatingAccount
                ? "Create patient account"
                : `Sign in as ${selectedRole}`}
          </button>

          <p className="auth-security-note"><LockIcon />Your connection and account information are protected.</p>
        </form>

          <p className="auth-support">Need help accessing your account? Contact your system administrator.</p>
        </div>
      </section>
    </main>
  );
}
