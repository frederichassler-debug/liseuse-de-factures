//! Mises à jour automatiques.
//!
//! La liseuse regarde si une version plus récente est publiée, la télécharge et
//! l'installe toute seule. Chaque paquet est signé : un fichier modifié ou venu
//! d'ailleurs est refusé.
//! - Mac : la nouvelle version est mise en place tout de suite et sert au
//!   prochain démarrage.
//! - Windows : l'installateur doit fermer l'appli ; il est donc lancé quand on
//!   ferme la liseuse (ou tout de suite si on clique « Redémarrer »).

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_updater::{Update, UpdaterExt};

const RELEASES: &str = "https://github.com/frederichassler-debug/liseuse-de-factures/releases/download";
const KEPT_BACKUPS: usize = 5;

/// Ce que la liseuse retient d'un démarrage à l'autre.
#[derive(Serialize, Deserialize, Default, Debug, Clone, PartialEq)]
#[serde(default)]
struct Memory {
    /// Version utilisée au dernier démarrage.
    last_run: Option<String>,
    /// Version à laquelle on peut revenir.
    previous: Option<String>,
    /// Version quittée par un retour en arrière : elle n'est plus proposée.
    skipped: Option<String>,
}

fn parse(v: &str) -> Option<(u64, u64, u64)> {
    let mut it = v.trim_start_matches('v').split('.').map(|p| p.parse().ok());
    match (it.next(), it.next(), it.next(), it.next()) {
        (Some(Some(a)), Some(Some(b)), Some(Some(c)), None) => Some((a, b, c)),
        _ => None,
    }
}

/// Met la mémoire à jour au démarrage. Renvoie l'ancienne version si celle-ci
/// vient d'être remplacée.
fn note_start(m: &mut Memory, current: &str) -> Option<String> {
    let before = m.last_run.replace(current.to_string());
    let before = before.filter(|b| b != current)?;
    // Après un retour en arrière, la version quittée n'est pas « précédente ».
    m.previous = if parse(&before) < parse(current) { Some(before.clone()) } else { None };
    Some(before)
}

/// Une version trouvée est-elle à installer ?
fn wanted(m: &Memory, found: &str, asked: bool) -> bool {
    asked || m.skipped.as_deref() != Some(found)
}

fn load(file: &Path) -> Memory {
    fs::read_to_string(file).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
}

fn save(file: &Path, m: &Memory) -> Result<(), String> {
    if let Some(d) = file.parent() {
        fs::create_dir_all(d).map_err(|e| e.to_string())?;
    }
    let tmp = file.with_extension("tmp");
    fs::write(&tmp, serde_json::to_string(m).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    fs::rename(&tmp, file).map_err(|e| e.to_string())
}

/// Copie les repères (fichiers de tous les ordinateurs) hors d'iCloud avant de
/// changer de version. Les dernières copies sont gardées.
fn backup(data_dir: &Path, copies: &Path, name: &str) -> Result<(), String> {
    let source = data_dir.join("appareils");
    if !source.is_dir() {
        return Ok(()); // rien à sauvegarder
    }
    let dest = copies.join(name);
    fs::create_dir_all(&dest).map_err(|e| e.to_string())?;
    for entry in fs::read_dir(&source).map_err(|e| e.to_string())?.flatten() {
        let file = entry.file_name();
        let shown = file.to_string_lossy();
        if shown.starts_with('.') || !shown.to_lowercase().ends_with(".json") {
            continue;
        }
        fs::copy(entry.path(), dest.join(&file)).map_err(|e| e.to_string())?;
    }
    let mut all: Vec<(std::time::SystemTime, PathBuf)> = fs::read_dir(copies)
        .map_err(|e| e.to_string())?
        .flatten()
        .filter(|e| e.path().is_dir() && e.path() != dest)
        .filter_map(|e| Some((e.metadata().ok()?.modified().ok()?, e.path())))
        .collect();
    all.sort();
    while all.len() >= KEPT_BACKUPS {
        let _ = fs::remove_dir_all(all.remove(0).1);
    }
    Ok(())
}

struct Ready {
    version: String,
    /// Paquet à installer à la fermeture ; None s'il est déjà en place (Mac).
    package: Option<(Update, Vec<u8>)>,
}

#[derive(Default)]
pub struct Maj {
    updated_from: Mutex<Option<String>>,
    ready: Mutex<Option<Ready>>,
    /// Une seule recherche à la fois.
    busy: tauri::async_runtime::Mutex<()>,
}

fn dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_local_data_dir().map_err(|e| e.to_string())
}

fn memory_file(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(dir(app)?.join("mises-a-jour.json"))
}

fn current(app: &AppHandle) -> String {
    app.package_info().version.to_string()
}

/// À appeler une fois au lancement.
pub fn at_start(app: &AppHandle) {
    let Ok(file) = memory_file(app) else { return };
    let mut m = load(&file);
    let from = note_start(&mut m, &current(app));
    let _ = save(&file, &m);
    *app.state::<Maj>().updated_from.lock().unwrap() = from;
}

fn save_marks(app: &AppHandle, data_dir: Option<String>) -> Result<(), String> {
    let Some(data) = data_dir else { return Ok(()) };
    let name = format!("{}-version-{}", crate::today_utc(), current(app));
    backup(Path::new(&data), &dir(app)?.join("avant-mise-a-jour"), &name)
        .map_err(|e| format!("copie de secours impossible, version inchangée ({e})"))
}

#[derive(Serialize)]
pub struct Info {
    version: String,
    /// Version à laquelle on peut revenir.
    previous: Option<String>,
    /// Ancienne version, si elle vient d'être remplacée.
    updated_from: Option<String>,
}

#[tauri::command]
pub fn update_info(app: AppHandle, maj: State<'_, Maj>) -> Info {
    let m = memory_file(&app).map(|f| load(&f)).unwrap_or_default();
    Info {
        version: current(&app),
        previous: m.previous,
        updated_from: maj.updated_from.lock().unwrap().take(),
    }
}

/// Cherche une version plus récente, la télécharge et la prépare.
/// Renvoie son numéro si elle est prête, ou None si l'appli est à jour.
#[tauri::command]
pub async fn update_check(
    app: AppHandle,
    maj: State<'_, Maj>,
    asked: bool,
    data_dir: Option<String>,
) -> Result<Option<String>, String> {
    if cfg!(debug_assertions) {
        return Ok(None); // version de développement
    }
    let _one = maj.busy.lock().await;
    let updater = app.updater_builder().timeout(Duration::from_secs(300)).build().map_err(|e| e.to_string())?;
    let found = updater.check().await.map_err(|e| e.to_string())?;
    let pending = maj.ready.lock().unwrap().as_ref().map(|r| r.version.clone());
    let Some(update) = found else { return Ok(pending) };
    if pending.as_deref() == Some(update.version.as_str()) {
        return Ok(pending);
    }
    let file = memory_file(&app)?;
    let mut m = load(&file);
    if !wanted(&m, &update.version, asked) {
        return Ok(pending);
    }
    let bytes = update.download(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
    save_marks(&app, data_dir)?;
    let version = update.version.clone();
    let package = if cfg!(windows) {
        Some((update, bytes))
    } else {
        update.install(&bytes).map_err(|e| e.to_string())?;
        None
    };
    if m.skipped.take().is_some() {
        save(&file, &m)?;
    }
    *maj.ready.lock().unwrap() = Some(Ready { version: version.clone(), package });
    Ok(Some(version))
}

fn install_ready(maj: &Maj, restart: bool) -> Result<(), String> {
    let Some(ready) = maj.ready.lock().unwrap().take() else { return Ok(()) };
    if let Some((update, bytes)) = ready.package {
        // Sous Windows, ceci lance l'installateur puis quitte l'appli.
        update.restart_after_install(restart).install(&bytes).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Passe tout de suite à la version prête.
#[tauri::command]
pub fn update_restart(app: AppHandle, maj: State<'_, Maj>) -> Result<(), String> {
    install_ready(&maj, true)?;
    app.restart()
}

/// À la fermeture de la fenêtre : installe la version prête, sans rouvrir l'appli.
#[tauri::command]
pub fn update_on_close(maj: State<'_, Maj>) -> Result<(), String> {
    install_ready(&maj, false)
}

/// Revient à la version précédente et n'installe plus celle que l'on quitte.
#[tauri::command]
pub async fn update_rollback(app: AppHandle, maj: State<'_, Maj>, data_dir: Option<String>) -> Result<(), String> {
    let _one = maj.busy.lock().await;
    let file = memory_file(&app)?;
    let before = load(&file);
    let previous = before.previous.clone().ok_or("aucune version précédente connue")?;
    let url = format!("{RELEASES}/v{previous}/latest.json").parse().map_err(|_| "adresse invalide")?;
    let target = previous.clone();
    let update = app
        .updater_builder()
        .timeout(Duration::from_secs(300))
        .endpoints(vec![url])
        .map_err(|e| e.to_string())?
        .version_comparator(move |_, r| r.version.to_string() == target)
        .build()
        .map_err(|e| e.to_string())?
        .check()
        .await
        .map_err(|e| e.to_string())?
        .ok_or("version précédente introuvable")?;
    let bytes = update.download(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
    save_marks(&app, data_dir)?;
    // Une version plus récente peut déjà être prête ou en place : c'est elle qu'on écarte.
    let left = maj.ready.lock().unwrap().take().map(|r| r.version).unwrap_or_else(|| current(&app));
    save(&file, &Memory { skipped: Some(left), ..before.clone() })?;
    if let Err(e) = update.install(&bytes) {
        let _ = save(&file, &before);
        return Err(e.to_string());
    }
    app.restart()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn memoire_des_versions() {
        let mut m = Memory::default();
        assert_eq!(note_start(&mut m, "0.3.0"), None);
        assert_eq!(note_start(&mut m, "0.3.0"), None);
        assert_eq!(m.previous, None);
        assert_eq!(note_start(&mut m, "0.10.0"), Some("0.3.0".into()));
        assert_eq!(m.previous.as_deref(), Some("0.3.0"));
        assert_eq!(note_start(&mut m, "0.10.0"), None);
        assert_eq!(m.previous.as_deref(), Some("0.3.0"));
        // Retour en arrière : la version quittée est écartée, une suivante non.
        m.skipped = Some("0.10.0".into());
        assert_eq!(note_start(&mut m, "0.3.0"), Some("0.10.0".into()));
        assert_eq!(m.previous, None);
        assert!(!wanted(&m, "0.10.0", false));
        assert!(wanted(&m, "0.10.0", true));
        assert!(wanted(&m, "0.10.1", false));

        let tmp = tempfile::tempdir().unwrap();
        let f = tmp.path().join("x/mises-a-jour.json");
        assert_eq!(load(&f), Memory::default());
        save(&f, &m).unwrap();
        assert_eq!(load(&f), m);
        fs::write(&f, "abîmé").unwrap();
        assert_eq!(load(&f), Memory::default());
    }

    #[test]
    fn copie_avant_mise_a_jour() {
        let tmp = tempfile::tempdir().unwrap();
        let (data, copies) = (tmp.path().join("data"), tmp.path().join("copies"));
        backup(&data, &copies, "rien").unwrap();
        assert!(!copies.exists());
        fs::create_dir_all(data.join("appareils")).unwrap();
        fs::write(data.join("appareils/mac-1.json"), "a").unwrap();
        fs::write(data.join("appareils/.pc.json.tmp"), "b").unwrap();
        for i in 0..8 {
            backup(&data, &copies, &format!("c{i}")).unwrap();
            std::thread::sleep(Duration::from_millis(15));
        }
        assert_eq!(fs::read_dir(&copies).unwrap().count(), KEPT_BACKUPS);
        assert_eq!(fs::read_to_string(copies.join("c7/mac-1.json")).unwrap(), "a");
        assert_eq!(fs::read_dir(copies.join("c7")).unwrap().count(), 1);
    }
}
