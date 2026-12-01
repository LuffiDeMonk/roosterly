import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAuth } from "@/context/auth-context";
import {
  Button,
  Input,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Alert,
  toast,
} from "@/components/shared";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import {
  AuthSplitLayout,
  AUTH_PILL_BUTTON_CLASS,
  AUTH_PILL_INPUT_CLASS,
} from "@/components/auth/auth-split-layout";
import {
  useGoogleOAuth,
  sanitizeOAuthRedirect,
} from "@/hooks/use-google-oauth";
import { loginSchema, type LoginFormValues } from "@/schemas/auth";
import { requireGuest } from "@/lib/auth-guard";

export const Route = createFileRoute("/login")({
  beforeLoad: () => {
    requireGuest();
  },
  component: LoginPage,
});

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const returnUrl =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("redirect")
      : null;

  const { isGoogleLoading, oauthError, setOauthError, startGoogleAuth } =
    useGoogleOAuth({
      mode: "login",
      redirectUrl: returnUrl,
    });

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const isBusy = form.formState.isSubmitting || isGoogleLoading;

  const onSubmit = async (values: LoginFormValues) => {
    setOauthError(null);
    const res = await login(values.email, values.password);
    if (res.success) {
      toast.success("Welcome back to Roosterly.");
      navigate({ to: sanitizeOAuthRedirect(returnUrl, "/roster") });
    } else {
      toast.error(
        res.message || "Login failed. Please check your credentials.",
      );
    }
  };

  return (
    <AuthSplitLayout
      title="Welcome back"
      subtitle="Sign in to manage clinical rosters and shift swaps"
      googleButton={
        <GoogleAuthButton
          label="Continue with Google"
          loading={isGoogleLoading}
          disabled={form.formState.isSubmitting}
          onClick={() => startGoogleAuth()}
          className={AUTH_PILL_BUTTON_CLASS}
        />
      }
      footer={
        <p>
          Don’t have an account?{" "}
          <Link
            to="/register"
            className="font-semibold text-brand hover:underline"
          >
            Sign up
          </Link>
        </p>
      }
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {oauthError && (
            <Alert variant="destructive" className="text-xs py-3 rounded-2xl">
              {oauthError}
            </Alert>
          )}

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Work email</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    placeholder="name@hospital.org"
                    autoComplete="email"
                    className={AUTH_PILL_INPUT_CLASS}
                    disabled={isBusy}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <Input
                    type="password"
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    className={AUTH_PILL_INPUT_CLASS}
                    disabled={isBusy}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="pt-1">
            <Button
              type="submit"
              variant="accent"
              loading={form.formState.isSubmitting}
              disabled={isGoogleLoading}
              className={AUTH_PILL_BUTTON_CLASS}
            >
              Sign in
            </Button>
          </div>
        </form>
      </Form>
    </AuthSplitLayout>
  );
}
