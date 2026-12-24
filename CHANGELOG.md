# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.2.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.2.0] - 2026-12-09

## [1.1.0] - 2026-12-09

### Added

- First version of the Clipsal C-Bus integration, local through C-Gate: lights (dimmers) and switches per C-Bus group, controlled and updated in real time from the bus events.
- Scene trigger "C-Bus group switched", scene actions "Set a C-Bus group" and "Switch all C-Bus groups off", dashboard widget "C-Bus lights".
- "Test the C-Gate connection" button, documentation and manifest texts in English, French, German and Spanish.

### Removed

- The demo devices, weather driver, scenes and widget of the template.

[Unreleased]: https://github.com/gboulvin/gladys-clipsal-c-bus/compare/v1.2.1...HEAD
[1.2.1]: https://github.com/gboulvin/gladys-clipsal-c-bus/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/gboulvin/gladys-clipsal-c-bus/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/gboulvin/gladys-clipsal-c-bus/releases/tag/v1.1.0
