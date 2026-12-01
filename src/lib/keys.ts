/** Key codes are rdev's `Key` Debug names plus `Mouse*` for buttons. */

const isMac = typeof navigator !== "undefined" && /mac/i.test(navigator.userAgent);

const SHORT: Record<string, string> = {
  Space: "Space",
  Return: "Enter",
  KpReturn: "Enter",
  Escape: "Esc",
  Backspace: "⌫",
  Tab: "Tab",
  CapsLock: "Caps",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  ControlLeft: "Ctrl",
  ControlRight: "Ctrl",
  Alt: isMac ? "⌥" : "Alt",
  AltGr: isMac ? "⌥" : "Alt",
  MetaLeft: isMac ? "⌘" : "Win",
  MetaRight: isMac ? "⌘" : "Win",
  UpArrow: "↑",
  DownArrow: "↓",
  LeftArrow: "←",
  RightArrow: "→",
  Delete: "Del",
  Insert: "Ins",
  Home: "Home",
  End: "End",
  PageUp: "PgUp",
  PageDown: "PgDn",
  PrintScreen: "PrtSc",
  ScrollLock: "ScrLk",
  Pause: "Pause",
  NumLock: "Num",
  BackQuote: "`",
  Minus: "-",
  Equal: "=",
  LeftBracket: "[",
  RightBracket: "]",
  BackSlash: "\\",
  IntlBackslash: "\\",
  SemiColon: ";",
  Quote: "'",
  Comma: ",",
  Dot: ".",
  Slash: "/",
  KpMinus: "-",
  KpPlus: "+",
  KpMultiply: "*",
  KpDivide: "/",
  KpDelete: ".",
  Function: "Fn",
  MouseLeft: "LMB",
  MouseRight: "RMB",
  MouseMiddle: "MMB",
};

/** Short label suitable for a keycap. */
export function keyLabel(code: string): string {
  if (SHORT[code]) return SHORT[code];
  let m = code.match(/^Key([A-Z])$/);
  if (m) return m[1];
  m = code.match(/^(?:Num|Kp)(\d)$/);
  if (m) return m[1];
  m = code.match(/^Mouse(\d+)$/);
  if (m) return `M${m[1]}`;
  m = code.match(/^Unknown\((\d+)\)$/);
  if (m) return `#${m[1]}`;
  return code;
}

const NAMES_KO: Record<string, string> = {
  ShiftLeft: "왼쪽 Shift",
  ShiftRight: "오른쪽 Shift",
  ControlLeft: "왼쪽 Ctrl",
  ControlRight: "오른쪽 Ctrl",
  Alt: "왼쪽 Alt",
  AltGr: "오른쪽 Alt",
  MetaLeft: "왼쪽 Win/⌘",
  MetaRight: "오른쪽 Win/⌘",
  Space: "스페이스바",
  Return: "엔터",
  MouseLeft: "마우스 왼쪽",
  MouseRight: "마우스 오른쪽",
  MouseMiddle: "마우스 휠 클릭",
  UpArrow: "위 방향키",
  DownArrow: "아래 방향키",
  LeftArrow: "왼쪽 방향키",
  RightArrow: "오른쪽 방향키",
};

const NAMES_EN: Record<string, string> = {
  ShiftLeft: "Left Shift",
  ShiftRight: "Right Shift",
  ControlLeft: "Left Ctrl",
  ControlRight: "Right Ctrl",
  Alt: "Left Alt",
  AltGr: "Right Alt",
  MetaLeft: "Left Win/⌘",
  MetaRight: "Right Win/⌘",
  Space: "Spacebar",
  Return: "Enter",
  MouseLeft: "Left mouse",
  MouseRight: "Right mouse",
  MouseMiddle: "Middle mouse",
  UpArrow: "Up arrow",
  DownArrow: "Down arrow",
  LeftArrow: "Left arrow",
  RightArrow: "Right arrow",
};

/** Human friendly name for the inspector. */
export function keyName(code: string, lang: "ko" | "en"): string {
  const table = lang === "ko" ? NAMES_KO : NAMES_EN;
  if (table[code]) return table[code];
  if (/^Kp\d$/.test(code)) return (lang === "ko" ? "숫자패드 " : "Numpad ") + code.slice(2);
  return keyLabel(code);
}

export const isMouseCode = (code: string) => code.startsWith("Mouse");

/** DOM KeyboardEvent.code → rdev code. Only used when running outside Tauri (browser preview). */
export function domCodeToRdev(code: string): string {
  const direct: Record<string, string> = {
    Enter: "Return",
    NumpadEnter: "KpReturn",
    AltLeft: "Alt",
    AltRight: "AltGr",
    OSLeft: "MetaLeft",
    OSRight: "MetaRight",
    ArrowUp: "UpArrow",
    ArrowDown: "DownArrow",
    ArrowLeft: "LeftArrow",
    ArrowRight: "RightArrow",
    Backquote: "BackQuote",
    BracketLeft: "LeftBracket",
    BracketRight: "RightBracket",
    Backslash: "BackSlash",
    Semicolon: "SemiColon",
    Period: "Dot",
    NumpadSubtract: "KpMinus",
    NumpadAdd: "KpPlus",
    NumpadMultiply: "KpMultiply",
    NumpadDivide: "KpDivide",
    NumpadDecimal: "KpDelete",
  };
  if (direct[code]) return direct[code];
  let m = code.match(/^Digit(\d)$/);
  if (m) return `Num${m[1]}`;
  m = code.match(/^Numpad(\d)$/);
  if (m) return `Kp${m[1]}`;
  return code;
}

export function mouseButtonToCode(button: number): string {
  return ["MouseLeft", "MouseMiddle", "MouseRight"][button] ?? `Mouse${button}`;
}
