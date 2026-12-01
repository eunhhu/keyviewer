mod input;
mod overlay;

use std::sync::Arc;

use tauri::{webview::PageLoadEvent, Manager, State, WindowEvent};

use input::InputState;

/// Codes that are held down right now. Lets a freshly opened window catch up.
#[tauri::command]
fn input_pressed(state: State<'_, Arc<InputState>>) -> Vec<String> {
    state.pressed_codes()
}

/// Debug info about the input back-end (hook call counters on Windows).
#[tauri::command]
fn input_diagnostics() -> String {
    input::diagnostics()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let state = Arc::new(InputState::default());
            app.manage(state.clone());
            input::start(app.handle().clone(), state);
            Ok(())
        })
        .on_page_load(|webview, payload| {
            if webview.label() == "main" && payload.event() == PageLoadEvent::Finished {
                input::ready();
            }
        })
        .on_window_event(|window, event| {
            // The overlay has no taskbar entry or close button; never leave it orphaned.
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { .. } = event {
                    window.app_handle().exit(0);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            input_pressed,
            input_diagnostics,
            overlay::overlay_open,
            overlay::overlay_close,
            overlay::overlay_is_open,
            overlay::overlay_set_bounds,
            overlay::overlay_set_click_through,
        ])
        .run(tauri::generate_context!())
        .expect("error while running KeyViewer");
}
