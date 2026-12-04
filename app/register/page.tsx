import {RegisterForm} from "@/features/auth/components/RegisterForm";
import styles from "@/features/auth/components/auth.module.css";

export default function RegisterPage() {
  return (
    <div className={styles.page}>
      <RegisterForm />
    </div>
  );
}