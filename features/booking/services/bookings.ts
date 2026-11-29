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

export type CustomerBooking = BookingRequest & {
  id: string;
  booking_reference: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  status: "pending" | "confirmed" | "completed" | "cancelled";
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

  return (data ?? []).map((booking) => ({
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
    status: booking.status,
    created_at: booking.created_at,
  })) as CustomerBooking[];
}
