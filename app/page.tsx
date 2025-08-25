'use client';

import { useUser } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function RootPage() {
  const { isLoaded, user } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded) return;

    if (user) {
      // User is signed in → redirect to welcome page
      router.replace('/welcome');
    } else {
      // Not signed in → redirect to Clerk sign-in
      router.replace('/sign-in');
    }
  }, [isLoaded, user, router]);

  return null; // Nothing renders on root
}
