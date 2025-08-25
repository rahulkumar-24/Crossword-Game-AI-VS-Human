'use client';
import { ReactNode } from 'react';
import { useAuth, SignIn } from '@clerk/nextjs';

export default function ProtectedPage({ children }: { children: ReactNode }) {
  const { isSignedIn } = useAuth();

  if (!isSignedIn) return <SignIn path="/sign-in" routing="path" />;

  return <>{children}</>;
}
