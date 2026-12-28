import { LoginScreen } from "@/features/auth/LoginScreen";

export const metadata = {
  title: "Sign in",
};

export default async function LoginPage({ searchParams }) {
  const params = await searchParams;
  return <LoginScreen expired={params?.expired === "1"} />;
}
