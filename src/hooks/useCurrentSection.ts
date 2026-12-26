import { useEffect, useState } from 'react';

/** The id of the page section currently in the middle of the screen. */
export default function useCurrentSection(enabled: boolean) {
  const [current, setCurrent] = useState('home');
  useEffect(() => {
    if (!enabled) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id);
    }, { rootMargin: '-45% 0px -54% 0px' });
    document.querySelectorAll('main > section[id]').forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, [enabled]);
  return current;
}
