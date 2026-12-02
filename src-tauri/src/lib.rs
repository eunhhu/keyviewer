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

/// Debug info about the input back-end (Raw Input counters on Windows).
#[tauri::command]
fn input_diagnostics() -> String {
    input::diagnostics()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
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

#[cfg(test)]
mod tests {
    /// The updater plugin reads this at start-up; a bad value would crash the app on launch.
    #[test]
    fn updater_config_is_valid() {
        let conf: serde_json::Value = serde_json::from_str(include_str!("../tauri.conf.json")).unwrap();
        let updater: tauri_plugin_updater::Config =
            serde_json::from_value(conf["plugins"]["updater"].clone()).expect("plugins.updater must parse");
        assert!(!updater.pubkey.trim().is_empty(), "updater pubkey missing");
        assert!(
            updater.endpoints.iter().all(|u| u.scheme() == "https"),
            "updater endpoints must be https"
        );
        assert_eq!(conf["bundle"]["createUpdaterArtifacts"], true);
    }
}
