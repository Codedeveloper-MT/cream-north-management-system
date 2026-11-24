import AuthRequired from "@/components/authForm/AuthRequired";
import OrderHistory from "@/components/OrderHistory/OrderHistory";

export default function OrderPage() {
  return (
    <AuthRequired nextPath="/order">
      <OrderHistory />
    </AuthRequired>
  );
}