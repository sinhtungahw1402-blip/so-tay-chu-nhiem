import { useCallback, useEffect, useRef, useState } from 'react';
import { isSyncConfigured } from './cloudSync';
import { SAVED_EVENT } from './storage';
import { PullMode, PullResult, pull, SyncStatus, syncTick } from './syncEngine';

const POLL_MS = 60000;
const AFTER_EDIT_MS = 2000;

/** Tự gửi thay đổi của máy này; bản mới từ máy khác thì chỉ báo, chờ bấm Cập nhật. */
export function useSync(onReload: () => void) {
  const [status, setStatus] = useState<SyncStatus>({ kind: 'off' });
  const [busy, setBusy] = useState(false);
  const reload = useRef(onReload);
  useEffect(() => {
    reload.current = onReload;
  });

  const refresh = useCallback(async () => {
    if (!isSyncConfigured()) return;
    setBusy(true);
    try {
      setStatus(await syncTick());
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!isSyncConfigured()) return;
    let timer = 0;
    const soon = (ms: number) => {
      clearTimeout(timer);
      timer = window.setTimeout(refresh, ms);
    };
    const onSaved = () => soon(AFTER_EDIT_MS);
    const onNow = () => soon(0);
    const poll = window.setInterval(() => document.visibilityState === 'visible' && refresh(), POLL_MS);
    onNow();
    window.addEventListener(SAVED_EVENT, onSaved);
    window.addEventListener('online', onNow);
    window.addEventListener('focus', onNow);
    document.addEventListener('visibilitychange', onNow); // cả lúc rời app: gửi nốt phần chưa gửi
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      window.removeEventListener(SAVED_EVENT, onSaved);
      window.removeEventListener('online', onNow);
      window.removeEventListener('focus', onNow);
      document.removeEventListener('visibilitychange', onNow);
    };
  }, [refresh]);

  const update = useCallback(
    async (mode: PullMode = 'merge'): Promise<PullResult> => {
      setBusy(true);
      const res = await pull(mode);
      if (res.ok) reload.current();
      await refresh();
      return res;
    },
    [refresh]
  );

  return { status, busy, refresh, update };
}
