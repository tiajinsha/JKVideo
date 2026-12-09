import { useState, useCallback, useRef } from 'react';
import { getDynamicFeed } from '../services/bilibili';
import type { DynamicItem } from '../services/types';

export function useDynamicFeed() {
  const [items, setItems] = useState<DynamicItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const loadingRef = useRef(false);
  const offsetRef = useRef('');
  const hasMoreRef = useRef(true);

  const load = useCallback(async () => {
    if (loadingRef.current || !hasMoreRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      const { items: newItems, offset, hasMore: more } = await getDynamicFeed(offsetRef.current);
      offsetRef.current = offset;
      hasMoreRef.current = more;
      setItems(prev => offsetRef.current === offset && prev.length === 0
        ? newItems
        : [...prev, ...newItems]);
      setHasMore(more);
    } catch (e) {
      console.error('useDynamicFeed load error', e);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setRefreshing(true);
    try {
      const { items: newItems, offset, hasMore: more } = await getDynamicFeed('');
      offsetRef.current = offset;
      hasMoreRef.current = more;
      setItems(newItems);
      setHasMore(more);
    } catch (e) {
      console.error('useDynamicFeed refresh error', e);
    } finally {
      loadingRef.current = false;
      setRefreshing(false);
    }
  }, []);

  return { items, loading, refreshing, hasMore, load, refresh };
}
