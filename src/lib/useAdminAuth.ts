
'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';

export function useAdminAuth() {
  const router = useRouter();
  const pathname = usePathname();
  const isLoginPage = pathname === '/admin/login';

  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (isLoginPage) {
      setReady(true);
      return;
    }

    let active = true;

    async function checkSession() {
      try {
        const response = await fetch('/api/auth/me', {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
        });

        if (!response.ok) {
          router.replace('/admin/login');
          return;
        }

        if (active) {
          setReady(true);
        }
      } catch {
        router.replace('/admin/login');
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, [isLoginPage, router]);

  async function logout() {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      });
    } finally {
      router.replace('/admin/login');
    }
  }

  function authFetch(url: string, options: RequestInit = {}) {
    return fetch(url, {
      ...options,
      credentials: 'same-origin',
    });
  }

  return { ready, logout, authFetch };
}
