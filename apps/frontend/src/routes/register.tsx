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
import { useGoogleOAuth } from "@/hooks/use-google-oauth";
import { Building2, UserPlus } from "lucide-react";
import { registerSchema, type RegisterFormValues } from "@/schemas/auth";
import { requireGuest } from "@/lib/auth-guard";

export const Route = createFileRoute("/register")({
  beforeLoad: () => {
    requireGuest();
  },
  component: RegisterPage,
});

function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const { isGoogleLoading, oauthError, setOauthError, startGoogleAuth } =
    useGoogleOAuth({
      mode: "register",
    });

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      joinMode: "CODE",
      teamCode: "",
      organizationName: "",
    },
  });

  const joinMode = form.watch("joinMode");
  const isBusy = form.formState.isSubmitting || isGoogleLoading;

  const getWardParams = (values: RegisterFormValues) => {
    const teamCode =
      values.joinMode === "CODE" && values.teamCode
        ? values.teamCode.trim().toUpperCase()
        : undefined;
    const organizationName =
      values.joinMode === "NEW_ORG" && values.organizationName
        ? values.organizationName.trim()
        : undefined;
    return { teamCode, organizationName };
  };

  const handleGoogleRegister = () => {
    startGoogleAuth(getWardParams(form.getValues()));
  };

  const onSubmit = async (values: RegisterFormValues) => {
    setOauthError(null);
    const { teamCode, organizationName } = getWardParams(values);
    const res = await register({
      firstName: values.firstName,
      lastName: values.lastName,
      email: values.email,
      password: values.password,
      teamCode,
      organizationName,
      orgName: organizationName,
    });

    if (res.success) {
      toast.success("Account created. Welcome to Roosterly.");
      navigate({ to: "/roster" });
    } else {
      toast.error(res.message || "Registration failed");
    }
  };

  return (
    <AuthSplitLayout
      title="Create your account"
      subtitle="Join your clinical ward or set up a new scheduling team"
      maxWidthClassName="max-w-[440px]"
      googleButton={
        <GoogleAuthButton
          label="Sign up with Google"
          loading={isGoogleLoading}
          disabled={form.formState.isSubmitting}
          onClick={handleGoogleRegister}
          className={AUTH_PILL_BUTTON_CLASS}
        />
      }
      footer={
        <p>
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-brand hover:underline"
          >
            Sign in
          </Link>
        </p>
      }
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3">
          {oauthError && (
            <Alert variant="destructive" className="text-xs py-3 rounded-2xl">
              {oauthError}
            </Alert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="firstName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>First name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="First name"
                      autoComplete="given-name"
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
              name="lastName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Last name</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Last name"
                      autoComplete="family-name"
                      className={AUTH_PILL_INPUT_CLASS}
                      disabled={isBusy}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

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
                <FormLabel>Create password</FormLabel>
                <FormControl>
                  <Input
                    type="password"
                    placeholder="Minimum 6 characters"
                    autoComplete="new-password"
                    className={AUTH_PILL_INPUT_CLASS}
                    disabled={isBusy}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div>
            <span className="text-xs font-medium text-muted-foreground block mb-1.5">
              Hospital or ward setup
            </span>
            <div
              role="tablist"
              aria-label="Ward setup mode"
              className="coral-groove grid grid-cols-2 p-1 rounded-full gap-1 mb-2.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={joinMode === "CODE"}
                onClick={() => form.setValue("joinMode", "CODE")}
                disabled={isBusy}
                className={`h-8.5 px-3 rounded-full border text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-55 ${
                  joinMode === "CODE"
                    ? "bg-card border-brand/25 text-brand font-semibold shadow-[var(--shadow-card)]"
                    : "border-transparent text-ink-muted hover:text-brand font-medium"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5 shrink-0" />
                <span>Join with ward code</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={joinMode === "NEW_ORG"}
                onClick={() => form.setValue("joinMode", "NEW_ORG")}
                disabled={isBusy}
                className={`h-8.5 px-3 rounded-full border text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-55 ${
                  joinMode === "NEW_ORG"
                    ? "bg-card border-brand/25 text-brand font-semibold shadow-[var(--shadow-card)]"
                    : "border-transparent text-ink-muted hover:text-brand font-medium"
                }`}
              >
                <Building2 className="h-3.5 w-3.5 shrink-0" />
                <span>Create hospital or org</span>
              </button>
            </div>

            {joinMode === "CODE" ? (
              <FormField
                control={form.control}
                name="teamCode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Six-character ward code{" "}
                      <span className="text-xs text-muted-foreground font-normal">
                        (Optional — can join later)
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="ED4B92"
                        maxLength={6}
                        className={`${AUTH_PILL_INPUT_CLASS} font-mono fig`}
                        disabled={isBusy}
                        {...field}
                        onChange={(e) =>
                          field.onChange(e.target.value.toUpperCase())
                        }
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : (
              <FormField
                control={form.control}
                name="organizationName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Hospital or organization name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="St. Jude Regional Medical Center"
                        className={AUTH_PILL_INPUT_CLASS}
                        disabled={isBusy}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </div>

          <div className="pt-1">
            <Button
              type="submit"
              variant="accent"
              loading={form.formState.isSubmitting}
              disabled={isGoogleLoading}
              className={AUTH_PILL_BUTTON_CLASS}
            >
              Create account
            </Button>
          </div>
        </form>
      </Form>
    </AuthSplitLayout>
  );
}
