import { Outlet, createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/swaps')({
  component: SwapsLayout,
});

function SwapsLayout() {
  return <Outlet />;
}
