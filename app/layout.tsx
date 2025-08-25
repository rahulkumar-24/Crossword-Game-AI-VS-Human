'use client';
import { ClerkProvider, SignedIn, SignedOut, SignInButton, UserButton } from '@clerk/nextjs';
import './globals.css';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className="min-h-screen bg-gray-100">
          <header className="flex justify-end p-4">
            <SignedOut>
              <SignInButton>
                <button className="bg-blue-500 px-4 py-2 text-white rounded">
                  Sign In
                </button>
              </SignInButton>
            </SignedOut>
            <SignedIn>
              <UserButton />
            </SignedIn>
          </header>

          {/* Center all page content */}
          <main className="flex items-center justify-center min-h-[80vh]">
            {children}
          </main>
        </body>
      </html>
    </ClerkProvider>
  );
}
