# Android APK Build Guide (`native game`)

Har baar APK build karne ke liye neeche di gayi commands use karein.

---

## 1. Pre-Build Check (TypeScript & Integration)

Build karne se pehle check karein ki koi TypeScript ya config error na ho:

```bash
cd "native game" && npx tsc --noEmit && node scripts/verifyIntegration.mjs
```

---

## 2. Release APK Build (Recommended)

Phone par install ya share karne ke liye Release APK banayein:

```bash
cd "native game/android" && ./gradlew assembleRelease
```

**Output APK:**
`native game/android/app/build/outputs/apk/release/app-release.apk`

---

## 3. Clean Release APK Build

Agar naye icons, images, ya assets purani cache ki wajah se update na ho rahe hon:

```bash
cd "native game/android" && ./gradlew clean assembleRelease
```

---

## 4. Debug APK Build (Fast Local Testing)

```bash
cd "native game/android" && ./gradlew assembleDebug
```

**Output APK:**
`native game/android/app/build/outputs/apk/debug/app-debug.apk`

---

## 5. Expo Prebuild (Sirf `app.json` / Native Config / Icon Change Par)

Agar `app.json`, app icon, ya native plugins change kiye hain toh `android/` folder regenerate karne ke liye:

```bash
cd "native game" && npx expo prebuild --platform android
```

---

## 6. Direct USB Install (`adb`)

Agar phone USB debugging se connected hai toh seedhe install karne ke liye:

```bash
adb install -r "native game/android/app/build/outputs/apk/release/app-release.apk"
```

---

## One-Liner (Check + Clean Release APK Build)

```bash
cd "native game" && npx tsc --noEmit && node scripts/verifyIntegration.mjs && cd android && ./gradlew clean assembleRelease
```
