import {RegisterForm} from "@/components/authForm/RegisterForm";

export default function RegisterPage() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "1rem" }}>
      <RegisterForm />
    </main>
  );
}