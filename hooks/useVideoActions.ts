import { useCallback, useEffect, useRef, useState } from "react";
import {
  getVideoRelation,
  likeVideo,
  coinVideo,
  favVideo,
  getFavFolders,
} from "../services/bilibili";
import { useAuthStore } from "../store/authStore";
import { getSecure } from "../utils/secureStorage";
import { toast } from "../utils/toast";

/**
 * 视频三连（点赞 / 投币 / 收藏）。
 * - 进入时拉取当前用户对该视频的点赞/投币/收藏状态
 * - 操作走乐观更新，失败回滚；统一做登录态 + CSRF 校验
 * - 收藏：默认操作「默认收藏夹」（收藏夹列表第一个）；已收藏则从所有已收藏的夹移除
 */
export function useVideoActions(bvid: string | undefined, aid: number | undefined) {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const uid = useAuthStore((s) => s.uid);

  const [liked, setLiked] = useState(false);
  const [coined, setCoined] = useState(false);
  const [favored, setFavored] = useState(false);
  const inflightRef = useRef(false);

  // 拉取初始三连状态（bvid/aid 切换或登录态变化时）
  useEffect(() => {
    if (!bvid || !aid || !isLoggedIn) {
      setLiked(false);
      setCoined(false);
      setFavored(false);
      return;
    }
    let cancelled = false;
    getVideoRelation(bvid, aid)
      .then((r) => {
        if (cancelled) return;
        setLiked(r.liked);
        setCoined(r.coined);
        setFavored(r.favored);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [bvid, aid, isLoggedIn]);

  // 登录 + CSRF 校验，未通过给出 toast 并返回 false
  const ensureAuth = useCallback(async (): Promise<boolean> => {
    if (!isLoggedIn) {
      toast("请先登录");
      return false;
    }
    const jct = await getSecure("bili_jct");
    if (!jct) {
      toast("请重新登录后再操作");
      return false;
    }
    return true;
  }, [isLoggedIn]);

  const toggleLike = useCallback(async () => {
    if (!bvid || inflightRef.current) return;
    if (!(await ensureAuth())) return;
    inflightRef.current = true;
    const next = !liked;
    setLiked(next); // 乐观更新
    try {
      await likeVideo(bvid, next);
    } catch (e: any) {
      setLiked(!next); // 回滚
      toast(e?.message === "NO_CSRF" ? "请重新登录" : `操作失败：${e?.message || "未知错误"}`);
    } finally {
      inflightRef.current = false;
    }
  }, [bvid, liked, ensureAuth]);

  // 投币固定 1 枚，并默认同时点赞（B 站常见交互）
  const addCoin = useCallback(async () => {
    if (!bvid || inflightRef.current) return;
    if (coined) {
      toast("已经投过币啦");
      return;
    }
    if (!(await ensureAuth())) return;
    inflightRef.current = true;
    setCoined(true); // 乐观更新
    const alsoLike = !liked;
    if (alsoLike) setLiked(true);
    try {
      await coinVideo(bvid, 1, alsoLike);
      toast("投币成功");
    } catch (e: any) {
      setCoined(false);
      if (alsoLike) setLiked(false);
      toast(e?.message === "NO_CSRF" ? "请重新登录" : `投币失败：${e?.message || "未知错误"}`);
    } finally {
      inflightRef.current = false;
    }
  }, [bvid, coined, liked, ensureAuth]);

  const toggleFav = useCallback(async () => {
    if (!bvid || !aid || inflightRef.current) return;
    if (!(await ensureAuth())) return;
    const mid = Number(uid);
    if (!mid) {
      toast("无法获取用户信息，请重新登录");
      return;
    }
    inflightRef.current = true;
    try {
      const folders = await getFavFolders(aid, mid);
      if (folders.length === 0) {
        toast("没有可用收藏夹");
        return;
      }
      const favoredFolders = folders.filter((f) => f.favState);
      if (favoredFolders.length > 0) {
        // 取消收藏：从所有已收藏的夹移除
        await favVideo(aid, "", favoredFolders.map((f) => f.id).join(","));
        setFavored(false);
        toast("已取消收藏");
      } else {
        // 收藏到默认收藏夹（列表第一个）
        await favVideo(aid, String(folders[0].id), "");
        setFavored(true);
        toast(`已收藏到「${folders[0].title}」`);
      }
    } catch (e: any) {
      toast(e?.message === "NO_CSRF" ? "请重新登录" : `收藏失败：${e?.message || "未知错误"}`);
    } finally {
      inflightRef.current = false;
    }
  }, [bvid, aid, uid, ensureAuth]);

  return { liked, coined, favored, toggleLike, addCoin, toggleFav };
}
