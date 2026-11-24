import AuthRequired from "@/components/authForm/AuthRequired";
import PlaceOrderForm from "@/components/PlaceOrder/PlaceOrderForm";

export default function PlaceOrderPage() {
  return (
    <AuthRequired nextPath="/place-order">
      <PlaceOrderForm />
    </AuthRequired>
  );
}