import { ResetPasswordForm } from "@/features/auth/components/ResetPasswordForm";
import styles from "@/theme/features/auth/components/auth.module.css";

export default function ResetPasswordPage() {
  return (
    <div className={styles.page}>
      <ResetPasswordForm />
    </div>
  );
}
