import AuthRequired from "@/components/authForm/AuthRequired";
import ProfileDetails from "@/components/Profile/ProfileDetails";

export default function ProfilePage() {
  return (
    <AuthRequired nextPath="/profile">
      <ProfileDetails />
    </AuthRequired>
  );
}
