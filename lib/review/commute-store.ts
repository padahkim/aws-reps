"use client";

/**
 * 출퇴근 복습 저장 입출력. 키는 옛 iframe 판 그대로다(`srcDoc` 이라 이미 같은 origin 에 있다).
 * 열기만 해서는 쓰지 않고, 읽지 못한 원본은 처음 덮기 직전에 `.bak` 으로 한 번 남긴다.
 * 여기서 다루는 키 말고는 읽지도 쓰지도 않는다.
 */
import { emptySaved, parseSaved, type Saved } from "./commute-core.ts";

export const KEY = "saa-mobile-preview.v1";
const BACKUP_KEY = `${KEY}.bak`;
const PROBE_KEY = "saa-mobile-preview.probe";

/** 덮기 전에 백업해야 하는 원본. 백업이 끝나면 null. */
let unreadable: string | null = null;

function canWrite(): boolean {
  try {
    window.localStorage.setItem(PROBE_KEY, "1");
    window.localStorage.removeItem(PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function loadSaved(): { data: Saved; canSave: boolean } {
  try {
    const raw = window.localStorage.getItem(KEY);
    const { data, readable } = parseSaved(raw);
    unreadable = readable ? null : raw;
    return { data, canSave: canWrite() };
  } catch {
    return { data: emptySaved(), canSave: false };
  }
}

/** 저장에 성공했는지 돌려준다. 실패해도 화면은 메모리 값으로 이어 간다. */
export function writeSaved(data: Saved): boolean {
  try {
    if (unreadable !== null) {
      if (window.localStorage.getItem(BACKUP_KEY) === null) window.localStorage.setItem(BACKUP_KEY, unreadable);
      unreadable = null;
    }
    const text = JSON.stringify(data);
    window.localStorage.setItem(KEY, text);
    return window.localStorage.getItem(KEY) === text;
  } catch {
    return false;
  }
}

export function wipeSaved(): void {
  unreadable = null;
  try {
    window.localStorage.removeItem(KEY);
    window.localStorage.removeItem(BACKUP_KEY);
  } catch {
    /* 저장이 막혀 있으면 지울 것도 없다 */
  }
}
