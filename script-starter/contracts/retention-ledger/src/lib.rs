#![cfg_attr(not(feature = "library"), no_std)]
#![allow(special_module_name)]
#[cfg(feature = "library")]
mod main;
#[cfg(feature = "library")]
pub use main::program_entry;
