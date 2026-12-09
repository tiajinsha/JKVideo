import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSecure } from '../utils/secureStorage';
import { AppState, Platform } from 'react-native';
import { useDownloadStore } from '../store/downloadStore';
import { getPlayUrlForDownload } from '../services/bilibili';

interface ActiveDownload {
  controller: AbortController;
  transfer?: FileSystem.DownloadResumable;
  finished: Promise<void>;
}

const activeDownloads = new Map<string, ActiveDownload>();
const deletingDownloads = new Set<string>();

function taskKey(bvid: string, cid: number, qn: number) {
  return `${bvid}_${cid}_${qn}`;
}

function localPath(key: string) {
  return FileSystem.documentDirectory ? `${FileSystem.documentDirectory}${key}.mp4` : undefined;
}

export async function deleteDownload(key: string) {
  const { tasks, removeTask, updateTask } = useDownloadStore.getState();
  const task = tasks[key];
  if (!task || deletingDownloads.has(key)) return;
  deletingDownloads.add(key);

  try {
    const active = activeDownloads.get(key);
    if (active) {
      active.controller.abort();
      try {
        await active.transfer?.cancelAsync();
      } finally {
        await active.finished;
      }
    }
    const uri = task.localUri ?? localPath(key);
    if (uri) await FileSystem.deleteAsync(uri, { idempotent: true });
    removeTask(key);
  } catch (error) {
    if (task.status === 'downloading') {
      updateTask(key, { status: 'error', error: '取消下载失败，请重试' });
    }
    throw error;
  } finally {
    deletingDownloads.delete(key);
  }
}

const QUALITY_LABELS: Record<number, string> = {
  16: '360P', 32: '480P', 64: '720P',
  80: '1080P', 112: '1080P+', 116: '1080P60',
};

/** 等待 App 回到前台 */
function waitForActive(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (!isBackground() || signal.aborted) { resolve(); return; }
    const finish = () => {
      sub.remove();
      signal.removeEventListener('abort', finish);
      resolve();
    };
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') finish();
    });
    signal.addEventListener('abort', finish);
  });
}

function isBackground() {
  return AppState.currentState !== 'active';
}

/** 读取本地文件实际大小 */
async function readFileSize(uri: string): Promise<number | undefined> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (info.exists) return (info as any).size as number;
  } catch {}
  return undefined;
}

export function useDownload() {
  const tasks = useDownloadStore(state => state.tasks);
  const { addTask, updateTask, loadFromStorage } = useDownloadStore.getState();

  async function startDownload(
    bvid: string, cid: number, qn: number,
    qdesc: string, title: string, cover: string,
  ) {
    await loadFromStorage();
    const key = taskKey(bvid, cid, qn);
    if (activeDownloads.has(key) || deletingDownloads.has(key) ||
        useDownloadStore.getState().tasks[key]?.status === 'done') return;

    const controller = new AbortController();
    const active: ActiveDownload = { controller, finished: Promise.resolve() };
    activeDownloads.set(key, active);
    active.finished = Promise.resolve().then(async () => {
      addTask(key, {
        bvid, title, cover, qn,
        qdesc: qdesc || QUALITY_LABELS[qn] || String(qn),
        status: 'downloading', progress: 0, createdAt: Date.now(),
      });

      for (let attempt = 0; attempt < 2 && !controller.signal.aborted; attempt++) {
        const result = await attemptDownload(key, bvid, cid, qn, active);
        if (result !== 'retry' || controller.signal.aborted) return;
        updateTask(key, { progress: 0 });
      }
      if (!controller.signal.aborted) {
        updateTask(key, { status: 'error', error: '下载失败，请重试' });
      }
    }).finally(() => {
      activeDownloads.delete(key);
    });
    await active.finished;
  }

  async function attemptDownload(
    key: string, bvid: string, cid: number, qn: number, active: ActiveDownload,
  ): Promise<'done' | 'error' | 'retry'> {
    const { signal } = active.controller;
    try {
      const [url, buvid3, sessdata] = await Promise.all([
        getPlayUrlForDownload(bvid, cid, qn, signal),
        AsyncStorage.getItem('buvid3'),
        getSecure('SESSDATA'),
      ]);
      if (signal.aborted) return 'error';
      const dest = localPath(key);
      if (!dest) throw new Error('当前平台不支持下载到本地');

      const cookies: string[] = [];
      if (buvid3) cookies.push(`buvid3=${buvid3}`);
      if (sessdata) cookies.push(`SESSDATA=${sessdata}`);

      const headers = {
        Referer: 'https://www.bilibili.com',
        Origin: 'https://www.bilibili.com',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        ...(cookies.length > 0 && { Cookie: cookies.join('; ') }),
      };

      let lastReportedProgress = -1;
      const progressCallback = (p: FileSystem.DownloadProgressData) => {
        const { totalBytesWritten, totalBytesExpectedToWrite } = p;
        const progress = totalBytesExpectedToWrite > 0
          ? totalBytesWritten / totalBytesExpectedToWrite : 0;
        if (!signal.aborted && progress - lastReportedProgress >= 0.01) {
          lastReportedProgress = progress;
          updateTask(key, { progress });
        }
      };

      const resumable = FileSystem.createDownloadResumable(url, dest, { headers }, progressCallback);

      // 进入后台时主动暂停，抢在 OS 断连之前
      active.transfer = resumable;
      let pause: Promise<FileSystem.DownloadPauseState | undefined> | undefined;
      const appStateSub = AppState.addEventListener('change', (state) => {
        if ((state === 'background' || state === 'inactive') && !pause && !signal.aborted) {
          pause = resumable.pauseAsync().catch(() => undefined);
        }
      });

      let result: FileSystem.DownloadResult | null = null;

      try {
        result = (await resumable.downloadAsync()) ?? null;
      } catch (e: any) {
        // downloadAsync 抛出：多为后台断连（connection abort）或被 pauseAsync 中断
        if (signal.aborted) return 'error';
        if (!isBackground() && !pause) {
          // 真实网络错误，非后台原因
          const msg = e?.message ?? '下载失败';
          updateTask(key, { status: 'error', error: msg.length > 40 ? msg.slice(0, 40) + '...' : msg });
          return 'error';
        }
        // 后台引发的中断，走下面的续传逻辑
        result = null;
      } finally {
        appStateSub.remove();
      }

      // ── 续传逻辑：result 为 null 说明被暂停或中断 ──
      if (!result?.uri) {
        // 等 App 回到前台
        const paused = await pause;
        await waitForActive(signal);
        if (signal.aborted) return 'error';

        // 尝试从断点续传
        try {
          result = (await resumable.resumeAsync()) ?? null;
          if (Platform.OS === 'android' && Number(paused?.resumeData) > 0 &&
              result?.status === 200) return 'retry';
        } catch {
          result = null;
        }

        // 续传仍失败（URL 可能过期），通知上层重试
        if (!result?.uri) {
          return 'retry';
        }
      }

      // ── 下载完成 ──
      if (signal.aborted) return 'error';
      if (result.status === 401 || result.status === 403) return 'retry';
      if (result.status < 200 || result.status >= 300) {
        throw new Error(`下载失败（HTTP ${result.status}）`);
      }
      const fileSize = await readFileSize(result.uri);
      if (signal.aborted) return 'error';
      updateTask(key, {
        status: 'done', progress: 1, localUri: result.uri,
        ...(fileSize ? { fileSize } : {}),
      });
      return 'done';

    } catch (e: any) {
      if (signal.aborted) return 'error';
      console.error('[Download] failed:', e);
      const msg = e?.message ?? '下载失败';
      updateTask(key, { status: 'error', error: msg.length > 40 ? msg.slice(0, 40) + '...' : msg });
      return 'error';
    }
  }

  return { tasks, startDownload, taskKey };
}
