import { ResetPasswordForm } from "@/features/auth/components/ResetPasswordForm";
import styles from "@/features/auth/components/auth.module.css";

export default function ResetPasswordPage() {
  return (
    <div className={styles.page}>
      <ResetPasswordForm />
    </div>
  );
}
