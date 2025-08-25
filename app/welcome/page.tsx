'use client'; // MUST be the very first line

import { useUser } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function WelcomePage() {
  const { isLoaded, user } = useUser();
  const router = useRouter();
  const [isNewUser, setIsNewUser] = useState<boolean | null>(null);

  useEffect(() => {
    if (!isLoaded || !user || !user.createdAt) return;

    const createdAt = new Date(user.createdAt);
    const now = new Date();
    const diffMinutes = (now.getTime() - createdAt.getTime()) / 60000;

    setIsNewUser(diffMinutes < 1);
  }, [isLoaded, user]);

  if (!isLoaded || !user || isNewUser === null) return null;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-900 text-white">
      <h1 className="text-3xl font-bold mb-4">
        {isNewUser
          ? `🎉 Welcome, ${user.firstName || 'New Player'}!`
          : `👋 Welcome back, ${user.firstName || 'Player'}!`}
      </h1>
      <p className="mb-6 text-lg">
        {isNewUser
          ? 'Thanks for joining! Ready to start your crossword adventure?'
          : 'Glad to see you again! Ready to continue your game?'}
      </p>
      <button
        onClick={() => router.push('/crossword')}
        className="bg-blue-500 text-white px-6 py-3 rounded-lg text-lg font-semibold hover:bg-blue-600"
      >
        Start Game
      </button>
    </div>
  );
}
