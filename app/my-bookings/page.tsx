import AuthRequired from "@/features/auth/components/AuthRequired";
import MyBookings from "@/features/booking/components/MyBookings";

export default function MyBookingsPage() {
  return (
    <AuthRequired nextPath="/my-bookings">
      <MyBookings />
    </AuthRequired>
  );
}
