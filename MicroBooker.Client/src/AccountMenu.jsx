import { useEffect, useId, useRef, useState } from "react";
import { FiChevronDown, FiGrid, FiLogOut, FiUser, FiX } from "react-icons/fi";
import { useAppContext } from "./context/AppContext";

function Avatar({ name, large = false }) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  const initials = parts.length
    ? [parts[0], ...(parts.length > 1 ? [parts.at(-1)] : [])]
        .map((part) => Array.from(part)[0]?.toUpperCase()).join("")
    : "";
  return (
    <span className={"account-avatar" + (large ? " account-avatar-large" : "")} aria-hidden="true">
      {initials || <FiUser />}
    </span>
  );
}

function ProfileDialog({ name, email, role, onClose }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="account-profile-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const bounds = event.currentTarget.getBoundingClientRect();
          if (event.clientX < bounds.left || event.clientX > bounds.right ||
              event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
        }
      }}
    >
      <button type="button" className="account-profile-close" aria-label="Close profile" onClick={onClose}><FiX /></button>
      <span className="eyebrow">Your account</span>
      <h2 id={titleId}>My profile</h2>
      <div className="account-profile-identity">
        <Avatar name={name} large />
        <div><strong>{name || "MicroBooker member"}</strong><span>{role || "Member"} account</span></div>
      </div>
      <dl className="account-profile-details">
        <div><dt>Full name</dt><dd>{name || "Not available"}</dd></div>
        <div><dt>Email address</dt><dd>{email || "Not available"}</dd></div>
        <div><dt>Account type</dt><dd>{role || "Not available"}</dd></div>
      </dl>
      <button type="button" className="primary-button account-profile-done" onClick={onClose}>Done</button>
    </dialog>
  );
}

export default function AccountMenu({ onNavigate }) {
  const { currentUser, userName, handleLogout } = useAppContext();
  const name = currentUser?.name || userName || "";
  const email = currentUser?.email || "";
  const role = currentUser?.role || "";
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const dropdownId = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const showProfile = () => {
    triggerRef.current?.focus();
    setOpen(false);
    setProfileOpen(true);
  };

  const logout = () => {
    setOpen(false);
    handleLogout();
  };

  return (
    <div className="account-menu" ref={rootRef} onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button type="button" className="account-menu-trigger" ref={triggerRef}
        aria-label="Open account menu" aria-expanded={open} aria-controls={dropdownId}
        onClick={() => setOpen((value) => !value)}>
        <Avatar name={name} />
        <FiChevronDown className="account-chevron" aria-hidden="true" />
      </button>
      <div id={dropdownId} className="account-dropdown" hidden={!open}>
        <div className="account-dropdown-identity">
          <Avatar name={name} />
          <div className="account-identity-copy"><strong>{name || "Signed in"}</strong>
            <span>{email || (role ? role + " account" : "MicroBooker member")}</span>
          </div>
        </div>
        <div className="account-dropdown-items">
          <button type="button" onClick={showProfile}><FiUser aria-hidden="true" />My profile</button>
          {role === "Partner" && (
            <button type="button" onClick={() => { setOpen(false); onNavigate("/admin"); }}><FiGrid aria-hidden="true" />Restaurant dashboard</button>
          )}
          <button type="button" className="account-logout" onClick={logout}><FiLogOut aria-hidden="true" />Log out</button>
        </div>
      </div>
      {profileOpen && <ProfileDialog name={name} email={email} role={role} onClose={() => setProfileOpen(false)} />}
    </div>
  );
}
