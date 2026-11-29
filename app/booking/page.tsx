import AuthRequired from "@/features/auth/components/AuthRequired";
import BookingForm from "@/features/booking/components/BookingForm";

export default function Booking() {
  return (
    <AuthRequired nextPath="/booking">
      <section style={{ padding: "3rem 5vw" }}>
        <BookingForm />
      </section>
    </AuthRequired>
  );
}