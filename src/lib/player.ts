const DEVICE_KEY = "love-checkers-device";
const NAME_KEY = "love-checkers-name";
const MUTE_KEY = "love-checkers-muted";
const RANDOM_MATCH_KEY = "love-checkers-random-match";

export function getDeviceId(): string {
  if (typeof window === "undefined") return "ssr";
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function getNickname(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(NAME_KEY);
}

export function setNickname(name: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(NAME_KEY, name);
}

export function getMuted(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(MUTE_KEY) === "1";
}

export function setMuted(muted: boolean) {
  if (typeof window === "undefined") return;
  localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
}

export function setRandomMatchId(id: string) {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(RANDOM_MATCH_KEY, id);
}

export function clearRandomMatchId() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(RANDOM_MATCH_KEY);
}
