import { ForgetPasswordForm } from "@/features/auth/components/ForgetPasswordForm";
import styles from "@/theme/features/auth/components/auth.module.css";

export default function ForgotPasswordPage() {
  return (
    <div className={styles.page}>
      <ForgetPasswordForm />
    </div>
  );
}
