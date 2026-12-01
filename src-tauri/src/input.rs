//! Global input capture.
//!
//! Platform back-ends (Raw Input on Windows, `rdev` elsewhere) push
//! raw transitions into a channel as fast as possible; a single worker thread
//! de-duplicates OS key-repeat and forwards only real state changes to every
//! webview as `kv://input`.

use std::collections::HashSet;
use std::sync::mpsc::{self, Receiver};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, Emitter};

pub const INPUT_EVENT: &str = "kv://input";

#[derive(serde::Serialize, Clone)]
pub struct InputPayload {
    /// Stable identifier, e.g. `KeyW`, `ShiftLeft`, `MouseLeft` (rdev naming).
    pub code: String,
    pub down: bool,
    /// Milliseconds since the UNIX epoch.
    pub t: f64,
}

/// One raw transition coming from a platform back-end.
pub struct RawInput {
    pub code: String,
    pub down: bool,
}

#[derive(Default)]
pub struct InputState {
    pressed: Mutex<HashSet<String>>,
}

impl InputState {
    pub fn pressed_codes(&self) -> Vec<String> {
        self.pressed
            .lock()
            .map(|set| set.iter().cloned().collect())
            .unwrap_or_default()
    }

    /// Returns true when this event changes the pressed state.
    fn apply(&self, code: &str, down: bool) -> bool {
        match self.pressed.lock() {
            Ok(mut set) if down => set.insert(code.to_string()),
            Ok(mut set) => set.remove(code),
            Err(_) => true,
        }
    }
}

fn now_ms() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs_f64() * 1000.0)
        .unwrap_or(0.0)
}

fn run_dispatcher(app: AppHandle, state: Arc<InputState>, rx: Receiver<RawInput>) {
    thread::Builder::new()
        .name("kv-input-dispatch".into())
        .spawn(move || {
            for RawInput { code, down } in rx {
                if state.apply(&code, down) {
                    let _ = app.emit(INPUT_EVENT, InputPayload { code, down, t: now_ms() });
                }
            }
        })
        .expect("failed to spawn input dispatcher");
}

pub fn start(app: AppHandle, state: Arc<InputState>) {
    let (tx, rx) = mpsc::channel::<RawInput>();
    run_dispatcher(app, state, rx);
    backend::start(tx);
}

// ─────────────────────────────── Windows ───────────────────────────────
//
// Windows uses the Raw Input API (WM_INPUT with RIDEV_INPUTSINK) on a hidden
// window of our own. Low-level hooks (what rdev uses) proved unreliable: any
// other program with a keyboard hook that does not call CallNextHookEx starves
// every hook installed before it, so keys silently never arrive. Raw input is
// delivered to each registered process independently of hook chains.

#[cfg(windows)]
mod backend {
    use super::RawInput;
    use std::sync::atomic::{AtomicU32, AtomicU64, Ordering};
    use std::sync::mpsc::Sender;
    use std::sync::{Mutex, OnceLock};
    use std::thread;
    use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
    use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows_sys::Win32::UI::Input::{
        GetRawInputData, RegisterRawInputDevices, HRAWINPUT, RAWINPUT, RAWINPUTDEVICE, RAWINPUTHEADER,
        RIDEV_INPUTSINK, RID_INPUT, RIM_TYPEKEYBOARD, RIM_TYPEMOUSE,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DispatchMessageW, GetMessageW, RegisterClassW, SetTimer,
        TranslateMessage, MSG, WM_INPUT, WM_TIMER, WNDCLASSW,
    };

    static SENDER: OnceLock<Mutex<Sender<RawInput>>> = OnceLock::new();
    static KB_EVENTS: AtomicU64 = AtomicU64::new(0);
    static MOUSE_EVENTS: AtomicU64 = AtomicU64::new(0);
    static REGISTERS: AtomicU64 = AtomicU64::new(0);
    static LAST_ERROR: AtomicU32 = AtomicU32::new(0);

    const RI_KEY_BREAK: u16 = 1;
    const RI_KEY_E0: u16 = 2;
    const VK_SHIFT: u16 = 0x10;
    const VK_CONTROL: u16 = 0x11;
    const VK_MENU: u16 = 0x12;

    fn send(code: String, down: bool) {
        if let Some(tx) = SENDER.get() {
            if let Ok(tx) = tx.lock() {
                let _ = tx.send(RawInput { code, down });
            }
        }
    }

    /// Virtual-key → rdev `Key` debug name, so saved layouts stay portable.
    fn vk_name(vk: u32, extended: bool) -> String {
        let s = match vk {
            0x08 => "Backspace",
            0x09 => "Tab",
            0x0D if extended => "KpReturn",
            0x0D => "Return",
            0x13 => "Pause",
            0x14 => "CapsLock",
            0x15 => "Hangul",
            0x19 => "Hanja",
            0x1B => "Escape",
            0x20 => "Space",
            0x21 => "PageUp",
            0x22 => "PageDown",
            0x23 => "End",
            0x24 => "Home",
            0x25 => "LeftArrow",
            0x26 => "UpArrow",
            0x27 => "RightArrow",
            0x28 => "DownArrow",
            0x2C => "PrintScreen",
            0x2D => "Insert",
            0x2E => "Delete",
            0x30..=0x39 => return format!("Num{}", vk - 0x30),
            0x41..=0x5A => return format!("Key{}", char::from_u32(vk).unwrap_or('?')),
            0x5B => "MetaLeft",
            0x5C => "MetaRight",
            0x5D => "ContextMenu",
            0x60..=0x69 => return format!("Kp{}", vk - 0x60),
            0x6A => "KpMultiply",
            0x6B => "KpPlus",
            0x6D => "KpMinus",
            0x6E => "KpDelete",
            0x6F => "KpDivide",
            0x70..=0x87 => return format!("F{}", vk - 0x70 + 1),
            0x90 => "NumLock",
            0x91 => "ScrollLock",
            0xA0 => "ShiftLeft",
            0xA1 => "ShiftRight",
            0xA2 => "ControlLeft",
            0xA3 => "ControlRight",
            0xA4 => "Alt",
            0xA5 => "AltGr",
            0xAD => "VolumeMute",
            0xAE => "VolumeDown",
            0xAF => "VolumeUp",
            0xB0 => "NextTrack",
            0xB1 => "PreviousTrack",
            0xB3 => "PlayPause",
            0xBA => "SemiColon",
            0xBB => "Equal",
            0xBC => "Comma",
            0xBD => "Minus",
            0xBE => "Dot",
            0xBF => "Slash",
            0xC0 => "BackQuote",
            0xDB => "LeftBracket",
            0xDC => "BackSlash",
            0xDD => "RightBracket",
            0xDE => "Quote",
            0xE2 => "IntlBackslash",
            _ => return format!("Unknown({})", vk),
        };
        s.to_string()
    }

    /// Raw input reports generic VK_SHIFT/CONTROL/MENU; resolve left/right.
    fn key_name(vkey: u16, make: u16, flags: u16) -> Option<String> {
        let e0 = flags & RI_KEY_E0 != 0;
        let name = match vkey {
            0xFF | 0 => return None, // E1 prefix / fake keys
            VK_SHIFT if e0 => return None, // "fake shift" around arrow keys with NumLock
            VK_SHIFT => {
                if make == 0x36 { "ShiftRight" } else { "ShiftLeft" }.to_string()
            }
            VK_CONTROL => if e0 { "ControlRight" } else { "ControlLeft" }.to_string(),
            VK_MENU => if e0 { "AltGr" } else { "Alt" }.to_string(),
            v => vk_name(v as u32, e0),
        };
        Some(name)
    }

    unsafe fn on_input(handle: HRAWINPUT) {
        let mut raw: RAWINPUT = std::mem::zeroed();
        let mut size = std::mem::size_of::<RAWINPUT>() as u32;
        let got = GetRawInputData(
            handle,
            RID_INPUT,
            &mut raw as *mut RAWINPUT as *mut core::ffi::c_void,
            &mut size,
            std::mem::size_of::<RAWINPUTHEADER>() as u32,
        );
        if got == u32::MAX || got == 0 {
            return;
        }
        if raw.header.dwType == RIM_TYPEKEYBOARD {
            KB_EVENTS.fetch_add(1, Ordering::Relaxed);
            let kb = raw.data.keyboard;
            if let Some(name) = key_name(kb.VKey, kb.MakeCode, kb.Flags) {
                send(name, kb.Flags & RI_KEY_BREAK == 0);
            }
        } else if raw.header.dwType == RIM_TYPEMOUSE {
            let flags = raw.data.mouse.Anonymous.Anonymous.usButtonFlags;
            if flags == 0 {
                return; // movement only
            }
            MOUSE_EVENTS.fetch_add(1, Ordering::Relaxed);
            const BUTTONS: [(u16, u16, &str); 5] = [
                (0x0001, 0x0002, "MouseLeft"),
                (0x0004, 0x0008, "MouseRight"),
                (0x0010, 0x0020, "MouseMiddle"),
                (0x0040, 0x0080, "MouseBack"),
                (0x0100, 0x0200, "MouseForward"),
            ];
            for (down, up, name) in BUTTONS {
                if flags & down != 0 {
                    send(name.to_string(), true);
                }
                if flags & up != 0 {
                    send(name.to_string(), false);
                }
            }
        }
    }

    unsafe extern "system" fn wndproc(hwnd: HWND, msg: u32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        if msg == WM_INPUT {
            on_input(lparam as HRAWINPUT);
        }
        DefWindowProcW(hwnd, msg, wparam, lparam)
    }

    /// (Re)claims keyboard + mouse raw input for our window. Registration is
    /// per process, so this also wins back the devices if anything else in the
    /// process (e.g. the windowing library) registers them later.
    unsafe fn register(hwnd: HWND) {
        let devices = [
            RAWINPUTDEVICE { usUsagePage: 0x01, usUsage: 0x06, dwFlags: RIDEV_INPUTSINK, hwndTarget: hwnd },
            RAWINPUTDEVICE { usUsagePage: 0x01, usUsage: 0x02, dwFlags: RIDEV_INPUTSINK, hwndTarget: hwnd },
        ];
        let ok = RegisterRawInputDevices(devices.as_ptr(), devices.len() as u32, std::mem::size_of::<RAWINPUTDEVICE>() as u32);
        if ok == 0 {
            LAST_ERROR.store(windows_sys::Win32::Foundation::GetLastError(), Ordering::Relaxed);
        }
        REGISTERS.fetch_add(1, Ordering::Relaxed);
    }

    pub fn start(tx: Sender<RawInput>) {
        let _ = SENDER.set(Mutex::new(tx));
        thread::Builder::new()
            .name("kv-raw-input".into())
            .spawn(|| unsafe {
                let class: Vec<u16> = "KeyViewerRawInput\0".encode_utf16().collect();
                let hinst = GetModuleHandleW(std::ptr::null());
                let mut wc: WNDCLASSW = std::mem::zeroed();
                wc.lpfnWndProc = Some(wndproc);
                wc.hInstance = hinst;
                wc.lpszClassName = class.as_ptr();
                RegisterClassW(&wc);
                // A hidden top-level window (never shown). RIDEV_INPUTSINK needs a real target.
                let hwnd = CreateWindowExW(
                    0,
                    class.as_ptr(),
                    class.as_ptr(),
                    0,
                    0,
                    0,
                    0,
                    0,
                    std::ptr::null_mut(),
                    std::ptr::null_mut(),
                    hinst,
                    std::ptr::null(),
                );
                if hwnd.is_null() {
                    eprintln!("[keyviewer] could not create raw input window");
                    return;
                }
                register(hwnd);
                SetTimer(hwnd, 1, 2000, None);
                let mut msg: MSG = std::mem::zeroed();
                while GetMessageW(&mut msg, std::ptr::null_mut(), 0, 0) > 0 {
                    if msg.message == WM_TIMER {
                        register(hwnd);
                        continue;
                    }
                    TranslateMessage(&msg);
                    DispatchMessageW(&msg);
                }
            })
            .expect("failed to spawn raw input thread");
    }

    pub fn ready() {}

    pub fn diagnostics() -> String {
        format!(
            "backend=win-raw-input registers={} kb_events={} mouse_button_events={} last_error={}",
            REGISTERS.load(Ordering::Relaxed),
            KB_EVENTS.load(Ordering::Relaxed),
            MOUSE_EVENTS.load(Ordering::Relaxed),
            LAST_ERROR.load(Ordering::Relaxed)
        )
    }
}

// ─────────────────────────── macOS / Linux ───────────────────────────

#[cfg(not(windows))]
mod backend {
    use super::RawInput;
    use std::sync::mpsc::Sender;
    use std::thread;

    fn button_name(button: rdev::Button) -> String {
        match button {
            rdev::Button::Left => "MouseLeft".into(),
            rdev::Button::Right => "MouseRight".into(),
            rdev::Button::Middle => "MouseMiddle".into(),
            rdev::Button::Unknown(n) => format!("Mouse{}", n),
        }
    }

    pub fn start(tx: Sender<RawInput>) {
        thread::Builder::new()
            .name("kv-input-hook".into())
            .spawn(move || {
                #[cfg(target_os = "macos")]
                rdev::set_is_main_thread(false);

                let result = rdev::listen(move |event| {
                    let raw = match event.event_type {
                        rdev::EventType::KeyPress(k) => RawInput { code: format!("{:?}", k), down: true },
                        rdev::EventType::KeyRelease(k) => RawInput { code: format!("{:?}", k), down: false },
                        rdev::EventType::ButtonPress(b) => RawInput { code: button_name(b), down: true },
                        rdev::EventType::ButtonRelease(b) => RawInput { code: button_name(b), down: false },
                        _ => return,
                    };
                    let _ = tx.send(raw);
                });
                if let Err(error) = result {
                    eprintln!("[keyviewer] input listener failed: {:?}", error);
                }
            })
            .expect("failed to spawn input thread");
    }

    pub fn ready() {}

    pub fn diagnostics() -> String {
        "backend=rdev".to_string()
    }
}

pub fn diagnostics() -> String {
    backend::diagnostics()
}

/// The main window finished loading; safe to install OS hooks now.
pub fn ready() {
    backend::ready()
}

