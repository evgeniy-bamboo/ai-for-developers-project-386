// What the booking page does when booking fails. README → User flows → Guest: book a call.

type NoticeCode = "slot_taken" | "invalid_slot" | "event_type_not_found";

/** A message above the sections about a pick that no longer holds. */
export type Notice = { code: NoticeCode; text: string };

const noticeText: Record<NoticeCode, string> = {
  slot_taken: "Sorry, someone has just booked that time. Please pick another one.",
  invalid_slot: "That time can no longer be booked. Please pick another one.",
  event_type_not_found: "This event type is no longer offered. Please choose another one.",
};

export function noticeOf(code: NoticeCode): Notice {
  return { code, text: noticeText[code] };
}

type Recovery =
  | { action: "reopen-date-time" | "reopen-event-types"; notice: Notice }
  | { action: "keep-form"; formError: string };

/** The SDK throws the parsed error body, `{ code, message }`, or a `TypeError` on network failure. */
function isApiError(error: unknown): error is { code: unknown; message: unknown } {
  return typeof error === "object" && error !== null && "code" in error && "message" in error;
}

/** How to recover from a failed booking. The Guest's details are kept in every case. */
export function recoverFrom(error: unknown): Recovery {
  const generic = {
    action: "keep-form",
    formError: "Something went wrong. Your details are kept, please try again.",
  } as const;
  if (!isApiError(error)) return generic;
  switch (error.code) {
    case "slot_taken":
    case "invalid_slot":
      return { action: "reopen-date-time", notice: noticeOf(error.code) };
    case "event_type_not_found":
      return { action: "reopen-event-types", notice: noticeOf(error.code) };
    case "invalid_input":
      return {
        action: "keep-form",
        formError: `Please check your details: ${String(error.message)}`,
      };
    default:
      return generic;
  }
}
