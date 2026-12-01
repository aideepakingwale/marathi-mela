// Names and badge colours for the email log.
export const EMAIL_KINDS: Record<string, string> = {
  BOOKING_CONFIRMED: "Booking confirmed",
  BOOKING_REFUNDED: "Refund",
  REMINDER: "Reminder",
  WAITLIST: "Waitlist: seats free",
  PASSWORD_RESET: "Password reset link",
  PASSWORD_CHANGED: "Password changed",
  TEST: "Test",
};
export const EMAIL_STATUS: Record<string, { text: string; cls: string }> = {
  SENT: { text: "sent", cls: "bg-[#e3f1e5] text-leaf" },
  FAILED: { text: "failed", cls: "bg-[#fbe3e3] text-[#9b1c1c]" },
  LOGGED: { text: "not sent (email off)", cls: "bg-sand" },
};
