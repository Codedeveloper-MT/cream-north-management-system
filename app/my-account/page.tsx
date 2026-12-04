import { LoginForm } from "@/features/auth/components/LoginForm";
import styles from "@/theme/features/auth/components/auth.module.css";

export default function MyAccount() {
  return (
    <div className={styles.page}>
      <LoginForm />
    </div>
  );
}