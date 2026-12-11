import { AuthCard } from "./auth-card";
import { AuthTextLink } from "./auth-text-link";
import { RegistrationForm } from "./registration-form";

export function RegistrationCard() {
  return (
    <AuthCard
      title="Register"
      footer={
        <p className="text-sm text-muted">
          Already have an account?{" "}
          <AuthTextLink href="/login">Sign in</AuthTextLink>
        </p>
      }
    >
      <RegistrationForm />
    </AuthCard>
  );
}
