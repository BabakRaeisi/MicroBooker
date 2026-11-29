// Map technical authentication failures to safe, actionable UI messages.
// Never display untrusted API error text, credentials, or token details.
export function authErrorMessage(error, operation = "login") {
  const registering = operation === "register";
  const action = registering ? "create your account" : "sign you in";
  const status = error?.status ?? error?.response?.status;

  switch (error?.code) {
    case "INVALID_AUTH_RESPONSE":
      return registering
        ? "We couldn't finish setting up your account. Try signing in or try again later."
        : "We couldn't complete your sign-in. Please try again later.";
    case "PARTNER_REQUIRED":
      return "Please use a restaurant partner account to sign in here.";
    case "CUSTOMER_REQUIRED":
      return "Please sign in with a diner account to make reservations.";
  }

  if (status === 401) {
    return registering
      ? "We couldn't create your account. Please check your details and try again."
      : "Incorrect email or password. Please try again.";
  }
  if (status === 400 || status === 422) {
    return registering
      ? "Please check your details. Use a valid email and a password with at least 6 characters. If you already have an account, try signing in."
      : "Please check your email and password and try again.";
  }
  if (status === 409 && registering) {
    return "We couldn't create your account. Check your details or try signing in.";
  }
  if (status === 429) {
    return "Too many attempts. Please wait a moment before trying again.";
  }
  if (status === 403) {
    return "You don't have access to this area with your current account.";
  }
  if (status >= 500) {
    return "Our sign-in service is temporarily unavailable. Please try again later.";
  }
  if (error instanceof TypeError && status == null) {
    return "We couldn't connect to MicroBooker. Check your internet connection and try again.";
  }
  return `We couldn't ${action}. Please try again later.`;
}
