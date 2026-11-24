import AuthRequired from "@/components/authForm/AuthRequired";
import BookingForm from "@/components/BookingForm/BookingForm";

export default function Booking() {
  return (
    <AuthRequired nextPath="/booking">
      <section style={{ padding: "3rem 5vw" }}>
        <BookingForm />
      </section>
    </AuthRequired>
  );
}