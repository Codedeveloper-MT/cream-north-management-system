import AuthRequired from "@/features/auth/components/AuthRequired";
import PlaceOrderForm from "@/features/orders/components/PlaceOrderForm";

export default function PlaceOrderPage() {
  return (
    <AuthRequired nextPath="/place-order">
      <PlaceOrderForm />
    </AuthRequired>
  );
}