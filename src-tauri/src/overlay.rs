//! The transparent, always-on-top overlay window.
//!
//! Positions are *physical* pixels (what the OS reports when the window is
//! dragged), sizes are *logical* pixels (what the layout is measured in).

use tauri::{AppHandle, LogicalSize, Manager, PhysicalPosition, WebviewUrl, WebviewWindow};

pub const OVERLAY_LABEL: &str = "overlay";

fn overlay(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window(OVERLAY_LABEL)
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OverlayBounds {
    pub x: Option<i32>,
    pub y: Option<i32>,
    pub width: Option<f64>,
    pub height: Option<f64>,
}

fn apply_bounds(win: &WebviewWindow, bounds: &OverlayBounds) -> Result<(), String> {
    if let (Some(w), Some(h)) = (bounds.width, bounds.height) {
        win.set_size(LogicalSize::new(w.max(1.0), h.max(1.0)))
            .map_err(|e| e.to_string())?;
    }
    if let (Some(x), Some(y)) = (bounds.x, bounds.y) {
        win.set_position(PhysicalPosition::new(x, y))
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn overlay_open(
    app: AppHandle,
    bounds: OverlayBounds,
    click_through: bool,
) -> Result<(), String> {
    if let Some(win) = overlay(&app) {
        apply_bounds(&win, &bounds)?;
        let _ = win.set_ignore_cursor_events(click_through);
        let _ = win.show();
        return Ok(());
    }

    let win = tauri::WebviewWindowBuilder::new(
        &app,
        OVERLAY_LABEL,
        WebviewUrl::App("index.html#/overlay".into()),
    )
    .title("KeyViewer Overlay")
    .inner_size(bounds.width.unwrap_or(400.0), bounds.height.unwrap_or(300.0))
    .transparent(true)
    .decorations(false)
    .shadow(false)
    .resizable(false)
    .always_on_top(true)
    .skip_taskbar(true)
    .focused(false)
    .visible(false)
    .build()
    .map_err(|e| e.to_string())?;

    apply_bounds(&win, &bounds)?;
    let _ = win.set_ignore_cursor_events(click_through);
    win.show().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn overlay_close(app: AppHandle) -> Result<(), String> {
    if let Some(win) = overlay(&app) {
        win.close().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn overlay_is_open(app: AppHandle) -> bool {
    overlay(&app).is_some()
}

#[tauri::command]
pub async fn overlay_set_bounds(app: AppHandle, bounds: OverlayBounds) -> Result<(), String> {
    match overlay(&app) {
        Some(win) => apply_bounds(&win, &bounds),
        None => Ok(()),
    }
}

#[tauri::command]
pub async fn overlay_set_click_through(app: AppHandle, ignore: bool) -> Result<(), String> {
    if let Some(win) = overlay(&app) {
        win.set_ignore_cursor_events(ignore).map_err(|e| e.to_string())?;
    }
    Ok(())
}
