# SecureWitness v0.1

An Android-browser-first research prototype for local evidence storage and SHA-256 integrity checks.

## Current features
- Select an image or video from the Android device.
- Store the selected file in browser IndexedDB.
- Calculate and display its SHA-256 digest.
- Recalculate the digest to check whether the stored blob has changed.
- Export the original file and a JSON metadata manifest.
- Cache the app shell for repeat/offline access when served over HTTPS or localhost.

## Important limitations
This is an educational prototype, not a validated forensic product. Version 0.1 does **not** encrypt evidence at rest, provide trusted timestamps, establish legal chain of custody, upload/synchronize files, or guarantee persistence if browser data is cleared. Do not use it as the only copy of important evidence.

A matching SHA-256 hash only shows that the bytes currently being checked match the previously recorded digest. It does not prove who captured the file, when it was captured, or that the original file was truthful.

## Run
Host the folder on an HTTPS static host (for example GitHub Pages) or localhost. Service workers and Web Crypto require a secure context. Open the site in Chrome on Android. Use the browser menu's "Add to Home screen" option if available.

## Research plan
1. Test file sizes and file types.
2. Test integrity verification before and after deliberately changing a test copy.
3. Test offline reload after the first online visit.
4. Record storage failures, processing time, and device/browser details.
5. Add encryption and a documented key-management design in a later version.
