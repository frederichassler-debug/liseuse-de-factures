// Empêche une fenêtre de console supplémentaire sous Windows en version finale.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    liseuse_lib::run()
}
