'use client';

import { useEffect, useState } from 'react';

export function useService(path: '/api/chat' | '/api/github', configured = true) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    if (!configured) return;
    const controller = new AbortController();
    fetch(path, { cache: 'no-store', signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(data => setEnabled(data?.enabled === true))
      .catch(() => {});
    return () => controller.abort();
  }, [path, configured]);
  return configured && enabled;
}
