# MAYRA AI — Android Studio & APK Build Guide

This package contains the complete MAYRA AI Android application powered by **Capacitor** with:
- **Standalone On-Device AI**: Paste your Gemini & Groq API keys directly in **Settings -> AI Providers** inside the Android app.
- **Optional MAYRA Server Sync**: Optionally connect to your hosted MAYRA backend in **Settings -> AI Providers** for PostgreSQL workspace sync & Python tools.
- **Auto Mobile Performance Mode**: Smooth 60 FPS touch UI and optimized 3D VRM frame pacing.

## Prerequisites
- **Node.js 20+** and **npm**
- **Android Studio** (with Android SDK Platform 34+ & JDK 17/21)

## Build Steps (Terminal / Android Studio)

```bash
# 1. Install JS dependencies cleanly
npm install --legacy-peer-deps

# 2. Build production web bundle & sync into Android Studio project
npm run android:sync

# 3A. Open inside Android Studio to run on phone or build signed/debug APK:
npm run android:open
# Inside Android Studio: Build -> Build Bundle(s) / APK(s) -> Build APK(s)

# 3B. Or build Debug APK directly from terminal (Linux/macOS):
cd android && ./gradlew assembleDebug
# Output APK: android/app/build/outputs/apk/debug/app-debug.apk
```
