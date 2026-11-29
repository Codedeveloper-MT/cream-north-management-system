import AuthRequired from "@/features/auth/components/AuthRequired";
import ProfileDetails from "@/features/profile/components/ProfileDetails";

export default function ProfilePage() {
  return (
    <AuthRequired nextPath="/profile">
      <ProfileDetails />
    </AuthRequired>
  );
}
