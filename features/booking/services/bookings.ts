import { createClient } from "@/lib/supabase/client";

export type BookingRequest = {
  eventType: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  guestCount: number;
  venue: string;
  description: string;
};

export const BOOKING_STATUS_VALUES = [
  "pending",
  "reviewing",
  "attending",
  "waiting_approval",
  "waiting_call",
  "confirmed",
  "completed",
  "cancelled",
] as const;

export type BookingStatus = (typeof BOOKING_STATUS_VALUES)[number];

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  pending: "Waiting for staff review",
  reviewing: "Reviewing your booking",
  attending: "Attending to your booking",
  waiting_approval: "Waiting for owner approval",
  waiting_call: "Wait for a call",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

const BOOKING_STATUS_SET: ReadonlySet<string> = new Set(BOOKING_STATUS_VALUES);

function isBookingStatus(value: unknown): value is BookingStatus {
  return typeof value === "string" && BOOKING_STATUS_SET.has(value);
}

function normalizeBookingStatus(value: unknown): BookingStatus | null {
  if (value === "approved") return "waiting_call";
  if (value === "rejected") return "cancelled";
  return isBookingStatus(value) ? value : null;
}

export type CustomerBooking = BookingRequest & {
  id: string;
  booking_reference: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  status: BookingStatus;
  created_at: string;
};

export async function submitBookingRequest(
  booking: BookingRequest,
): Promise<string> {
  const { data, error } = await createClient().rpc("submit_customer_booking", {
    p_event_type: booking.eventType,
    p_event_date: booking.eventDate,
    p_start_time: booking.startTime,
    p_end_time: booking.endTime,
    p_guest_count: booking.guestCount,
    p_venue: booking.venue,
    p_description: booking.description,
  });

  if (error) throw error;
  if (typeof data !== "string" || !/^CN-B\d{9}$/.test(data)) {
    throw new Error("The booking was saved but its reference was not returned.");
  }
  return data;
}

export async function getCustomerBookings(): Promise<CustomerBooking[]> {
  const { data, error } = await createClient()
    .from("customer_bookings")
    .select(
      "id,booking_reference,customer_name,customer_phone,customer_email,event_type,event_date,start_time,end_time,guest_count,venue,description,status,created_at",
    )
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data ?? []).map((booking) => {
    const status = normalizeBookingStatus(booking.status);
    if (!status) {
      throw new Error(`Booking ${booking.booking_reference} has an unknown status.`);
    }

    return {
      id: booking.id,
      booking_reference: booking.booking_reference,
      customer_name: booking.customer_name,
      customer_phone: booking.customer_phone,
      customer_email: booking.customer_email,
      eventType: booking.event_type,
      eventDate: booking.event_date,
      startTime: booking.start_time,
      endTime: booking.end_time,
      guestCount: booking.guest_count,
      venue: booking.venue,
      description: booking.description,
      status,
      created_at: booking.created_at,
    };
  });
}

export async function updateCustomerBookingStatus(
  bookingId: string,
  status: BookingStatus,
): Promise<void> {
  const { error } = await createClient().rpc("update_customer_booking_status", {
    p_booking_id: bookingId,
    p_status: status,
  });

  if (error) throw error;
}
