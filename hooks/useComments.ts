import { useState, useCallback, useRef, useEffect } from 'react';
import { getComments } from '../services/bilibili';
import type { Comment } from '../services/types';

const PS = 20;

export function useComments(aid: number, sort: 0 | 2) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const loadingRef = useRef(false);
  const hasMoreRef = useRef(true);
  const pnRef = useRef(1);
  const sortRef = useRef(sort);
  const aidRef = useRef(aid);

  aidRef.current = aid;

  // sort 切换时重置
  useEffect(() => {
    if (sortRef.current === sort) return;
    sortRef.current = sort;
    pnRef.current = 1;
    hasMoreRef.current = true;
    setComments([]);
    setHasMore(true);
  }, [sort]);

  const load = useCallback(async () => {
    if (loadingRef.current || !hasMoreRef.current || !aidRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    try {
      const pn = pnRef.current;
      const { replies, total } = await getComments(aidRef.current, pn, sortRef.current);
      pnRef.current = pn + 1;
      setComments(prev => pn === 1 ? replies : [...prev, ...replies]);
      if (replies.length < PS || (pn * PS) >= total) {
        hasMoreRef.current = false;
        setHasMore(false);
      }
    } catch (e) {
      console.error('Failed to load comments', e);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, []);

  const prepend = useCallback((comment: Comment) => {
    setComments(prev => [comment, ...prev]);
  }, []);

  return { comments, loading, hasMore, load, prepend };
}
