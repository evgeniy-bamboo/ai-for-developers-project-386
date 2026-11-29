import type { BookingInput } from "../../generated/types.gen.ts";

/** What the Guest typed in "Your details". */
export type Details = { email: string; name: string; notes: string };

export type DetailErrors = Partial<Record<keyof Details, string>>;

const emailPattern = /^[^\s@]+@[^\s@]+$/;

/** The input limits, as the backend checks them: lengths as typed, the rest once trimmed. */
export function checkDetails({ email, name, notes }: Details): DetailErrors {
  const errors: DetailErrors = {};
  if (email.length > 254) errors.email = "Email must be at most 254 characters.";
  else if (!emailPattern.test(email.trim())) errors.email = "Enter a valid email address.";
  if (name.length > 100) errors.name = "Name must be at most 100 characters.";
  else if (name.trim() === "") errors.name = "Enter your name.";
  if (notes.length > 1000) errors.notes = "Notes must be at most 1000 characters.";
  return errors;
}

/** The request body. The backend trims the rest; blank notes are left out. */
export function toBookingInput({
  eventTypeId,
  startsAt,
  details: { email, name, notes },
}: {
  eventTypeId: string;
  startsAt: string;
  details: Details;
}): BookingInput {
  return {
    eventTypeId,
    startsAt,
    email: email.trim(),
    name,
    ...(notes.trim() === "" ? {} : { notes }),
  };
}
