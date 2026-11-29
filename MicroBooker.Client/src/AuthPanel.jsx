import { useEffect, useRef, useState } from "react";
import BrandMark from "./BrandMark";
import { HospitalityImage } from "./HospitalityMedia";
import { FiLock, FiUser, FiX } from "react-icons/fi";
import { toast } from "react-toastify";
import { login, register } from "./services/authApi";
import { authErrorMessage } from "./services/authErrors";
import { useAppContext } from "./context/AppContext";

const emptyRegister = {
  email: "",
  password: "",
  personName: "",
  gender: "Male",
};

const emptyLogin = {
  email: "",
  password: "",
};

const decodeJwtPayload = (token) => {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(base64));
  } catch {
    return null;
  }
};

const normalizeRole = (value) => {
  if (!value) return "";
  const role = String(value).toLowerCase();
  if (role === "partner") return "Partner";
  if (role === "customer") return "Customer";
  return "";
};

const AuthPanel = ({ audience = "customer", initialMode = "login", onClose }) => {
  const [mode, setMode] = useState(initialMode);
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog = dialogRef.current;
    dialog?.querySelector("button")?.focus();
    const handleKeyDown = (event) => {
      if (event.key === "Escape") closeRef.current?.();
      if (event.key !== "Tab" || !dialog) return;
      const items = [...dialog.querySelectorAll("button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]")].filter((item) => item.getClientRects().length);
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => { document.removeEventListener("keydown", handleKeyDown); document.body.style.overflow = overflow; previous?.focus?.(); };
  }, []);
  const [registerForm, setRegisterForm] = useState(emptyRegister);
  const [loginForm, setLoginForm] = useState(emptyLogin);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { setIsLoggedIn, setUserName, setCurrentUser } = useAppContext();

  const handleRegister = async (event) => {
    event.preventDefault();
    try {
      setIsSubmitting(true);
      const expectedRole = audience === "partner" ? "Partner" : "Customer";
      const result = await register({
        ...registerForm,
        email: registerForm.email.trim(),
        personName: registerForm.personName.trim(),
        role: expectedRole,
      });

      const token = result?.Token || result?.token || result?.accessToken || "";
      const payload = token ? decodeJwtPayload(token) : null;
      const id =
        result?.UserID ||
        result?.userId ||
        payload?.sub ||
        payload?.nameid ||
        "";
      const name =
        result?.PersonName ||
        result?.personName ||
        payload?.name ||
        registerForm.personName.trim();
      const email = result?.Email || result?.email || registerForm.email.trim();
      const role = normalizeRole(
        result?.Role || result?.role || payload?.role || expectedRole,
      );

      if (!token || !id || !role) {
        throw Object.assign(new Error("Registration response is missing authentication fields."), { code: "INVALID_AUTH_RESPONSE" });
      }

      localStorage.setItem("access_token", token);
      localStorage.setItem("user_name", name);
      localStorage.setItem("user_id", id);
      localStorage.setItem("user_role", role);

      setIsLoggedIn(true);
      setUserName(name);
      setCurrentUser({ id, name, email, role });

      setRegisterForm(emptyRegister);
      toast.success(
        audience === "partner"
          ? "Partner account created. Set up your restaurant next."
          : "Account created",
      );
      onClose?.();
    } catch (error) {
      toast.error(authErrorMessage(error, "register"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    try {
      setIsSubmitting(true);

      const result = await login({
        ...loginForm,
        email: loginForm.email.trim(),
      });

      const token = result?.Token || result?.token || result?.accessToken || "";
      const payload = token ? decodeJwtPayload(token) : null;

      const id =
        result?.UserID ||
        result?.userId ||
        payload?.sub ||
        payload?.nameid ||
        payload?.[
          "http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"
        ] ||
        "";

      const name =
        result?.PersonName ||
        result?.personName ||
        payload?.name ||
        payload?.unique_name ||
        "";

      const email = result?.Email || result?.email || loginForm.email.trim();
      const role = normalizeRole(result?.Role || result?.role || payload?.role);
      const expectedRole = audience === "partner" ? "Partner" : "Customer";

      if (!token || !id || !role) {
        throw Object.assign(new Error("Login response is missing authentication fields."), { code: "INVALID_AUTH_RESPONSE" });
      }

      if (role !== expectedRole) {
        throw Object.assign(new Error("Account role does not match the selected portal."), {
          code: expectedRole === "Partner" ? "PARTNER_REQUIRED" : "CUSTOMER_REQUIRED",
        });
      }

      localStorage.setItem("access_token", token);
      localStorage.setItem("user_name", name);
      localStorage.setItem("user_id", id);
      localStorage.setItem("user_role", role);

      setIsLoggedIn(true);
      setUserName(name);
      setCurrentUser({ id, name, email, role });

      toast.success("Signed in");
      onClose?.();
    } catch (error) {
      toast.error(authErrorMessage(error, "login"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <section
        className="auth-modal hospitality-auth"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-heading"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button type="button" className="modal-close" aria-label="Close authentication" onClick={onClose}>
          <FiX />
        </button>

        <aside className="auth-story">
          <HospitalityImage partner={audience === "partner"} />
          <div className="auth-story-copy"><span className="eyebrow">{audience === "partner" ? "For restaurants" : "For diners"}</span><h2>{audience === "partner" ? "More time for your guests." : "Every good evening starts with a table."}</h2><p>{audience === "partner" ? "Manage your dining room and bookings from one place." : "Find your next dining spot and request a reservation."}</p></div>
        </aside>
        <div className="auth-content">
        <div className="auth-brand">
          <BrandMark />
          <div>
            <span className="eyebrow">
              {audience === "partner" ? "MicroBooker Partners" : "MicroBooker"}
            </span>
            <h2 id="auth-heading">
              {mode === "login"
                ? audience === "partner"
                  ? "Restaurant owner sign in"
                  : "Sign in to book"
                : audience === "partner"
                  ? "Create a partner account"
                  : "Create your diner account"}
            </h2>
          </div>
        </div>

        <p className="auth-intro">{mode === "login" ? "Welcome back. Enter your account details to continue." : "A few details and you're ready to get started."}</p>
        {audience === "partner" && mode === "register" && (
          <p className="auth-context-note">
            Create an account for the person who will manage the restaurant.
            You will add the restaurant name and business details after signing in.
          </p>
        )}

        <div className="auth-tabs">
          <button
            type="button"
            className={mode === "login" ? "active" : ""}
            onClick={() => setMode("login")}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === "register" ? "active" : ""}
            onClick={() => setMode("register")}
          >
            Register
          </button>
        </div>

        {mode === "login" ? (
          <form className="auth-form" onSubmit={handleLogin}>
            <label className="field">
              <span>Email</span>
              <div className="input-with-icon">
                <FiUser />
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={loginForm.email}
                  onChange={(event) =>
                    setLoginForm({ ...loginForm, email: event.target.value })
                  }
                  placeholder="you@example.com"
                />
              </div>
            </label>
            <label className="field">
              <span>Password</span>
              <div className="input-with-icon">
                <FiLock />
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  value={loginForm.password}
                  onChange={(event) =>
                    setLoginForm({ ...loginForm, password: event.target.value })
                  }
                  placeholder="Your password"
                />
              </div>
            </label>
            <button className="primary-button auth-submit" disabled={isSubmitting}>
              {isSubmitting ? "Signing in..." : "Sign in"}
            </button>
          </form>
        ) : (
          <form className="auth-form" onSubmit={handleRegister}>
            <label className="field">
              <span>
                {audience === "partner" ? "Your full name" : "Full name"}
              </span>
              <input
                required
                value={registerForm.personName}
                onChange={(event) =>
                  setRegisterForm({
                    ...registerForm,
                    personName: event.target.value,
                  })
                }
                placeholder={
                  audience === "partner"
                    ? "Owner or administrator name"
                    : "Your name"
                }
              />
            </label>
            <label className="field">
              <span>Email</span>
              <input
                type="email"
                autoComplete="email"
                required
                value={registerForm.email}
                onChange={(event) =>
                  setRegisterForm({ ...registerForm, email: event.target.value })
                }
                placeholder="you@example.com"
              />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                autoComplete="new-password"
                required
                value={registerForm.password}
                onChange={(event) =>
                  setRegisterForm({
                    ...registerForm,
                    password: event.target.value,
                  })
                }
                placeholder="Create a password"
              />
            </label>
            <label className="field">
              <span>Gender</span>
              <select
                value={registerForm.gender}
                onChange={(event) =>
                  setRegisterForm({
                    ...registerForm,
                    gender: event.target.value,
                  })
                }
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </label>
            <button className="primary-button auth-submit" disabled={isSubmitting}>
              {isSubmitting ? "Creating account..." : "Create account"}
            </button>
          </form>
        )}
        <p className="auth-switch">{mode === "login" ? "New to MicroBooker?" : "Already have an account?"} <button type="button" onClick={() => setMode(mode === "login" ? "register" : "login")}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>
        </div>
      </section>
    </div>
  );
};

export default AuthPanel;
