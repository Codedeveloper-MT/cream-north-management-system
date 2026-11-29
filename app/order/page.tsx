import AuthRequired from "@/features/auth/components/AuthRequired";
import OrderHistory from "@/features/orders/components/OrderHistory";

export default function OrderPage() {
  return (
    <AuthRequired nextPath="/order">
      <OrderHistory />
    </AuthRequired>
  );
}