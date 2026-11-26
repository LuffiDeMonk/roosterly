import { createFileRoute, useNavigate, Link } from '@tanstack/react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '@/context/auth-context';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Button,
  Input,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  toast,
} from '@/components/shared';
import { Sparkles } from 'lucide-react';
import { loginSchema, type LoginFormValues } from '@/schemas/auth';

import { requireGuest } from '@/lib/auth-guard';

export const Route = createFileRoute('/login')({
  beforeLoad: () => {
    requireGuest();
  },
  component: LoginPage,
});

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    const res = await login(values.email, values.password);
    if (res.success) {
      toast.success('Welcome back to Roosterly!');
      const returnUrl = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('redirect') : null;
      navigate({ to: returnUrl || '/roster' });
    } else {
      toast.error(res.message || 'Login failed. Please check your credentials.');
    }
  };

  return (
    <div className="container mx-auto max-w-md py-12 px-4 sm:px-6">
      <Card className="border border-border/80 shadow-md">
        <CardHeader className="space-y-1 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground mb-2 shadow-xs">
            <Sparkles className="h-5 w-5" />
          </div>
          <CardTitle className="text-xl font-bold tracking-tight">Sign in to Roosterly</CardTitle>
          <CardDescription className="text-xs">
            Clinical workforce scheduling, shift rosters, and swap workflows
          </CardDescription>
        </CardHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <CardContent className="space-y-4 pt-2">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Work Email Address</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        placeholder="name@hospital.org"
                        autoComplete="email"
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
                        placeholder="••••••••"
                        autoComplete="current-password"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>

            <CardFooter className="flex flex-col gap-3 pt-2">
              <Button
                type="submit"
                loading={form.formState.isSubmitting}
                className="w-full"
              >
                Sign In
              </Button>
              <p className="text-xs text-center text-muted-foreground">
                Don't have an account?{' '}
                <Link to="/register" className="text-primary font-medium hover:underline">
                  Create one now
                </Link>
              </p>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
}
