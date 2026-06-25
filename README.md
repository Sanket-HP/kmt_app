# KMT Connect – Smart Mobility Platform

Welcome to **KMT Connect**, the official production-ready smart public transport mobile application designed for **Kolhapur Municipal Transport (KMT)**. Built with React Native, Expo, TypeScript, Zustand, React Navigation, Tailwind CSS (NativeWind), and Firebase.

## Key Features

1. **Multi-Role Authentication**:
   - **Passengers**: Search routes, track active buses in real-time, buy single-trip tickets, purchase digital passes (student, monthly, senior citizen), report feedback, and trigger SOS.
   - **Drivers**: Select a bus and route, control active trips, and broadcast live GPS coordinates every 5 seconds.
   - **Conductors**: Scan and verify passenger QR tickets and digital passes, and manage passenger count on board.
   - **Admins**: View analytics, manage the bus fleet, CRUD routes/stops, and broadcast alerts/delays.

2. **Dual-Mode System Manager**:
   - **Simulation Mode (Default)**: Runs a high-fidelity local simulation out-of-the-box. Driver GPS locations interpolate along Kolhapur landmarks (Central Bus Stand, Shivaji University, Rankala Lake, Mahalaxmi Temple), and conductors can scan tickets instantly without any external configuration.
   - **Production Firebase Mode**: Seamlessly binds to Firebase Auth and Realtime Database once credentials are provided in the environment.

3. **Interactive GPS Vector Map**:
   - Custom scale conversion engine that translates coordinates of Kolhapur transit landmarks and animates moving active buses in real-time.

---

## Folder Structure

```
kmt_app/
├── App.tsx                  # App entry root containing providers and imports
├── app.json                 # Expo config containing bundle IDs and permissions
├── tailwind.config.js       # Tailwind CSS theme configs mapping KMT colors
├── nativewind-env.d.ts      # Tailwind className type definitions
├── global.css               # Core Tailwind style directives
├── src/
│   ├── assets/              # Local images, icons, and mock graphics
│   ├── components/          # Reusable UI widgets (InteractiveMap)
│   ├── navigation/          # React Navigation setups (AppNavigator)
│   ├── services/            # Firebase SDK setup and Mock data presets
│   ├── store/               # Zustand app state stores (appStore)
│   ├── theme/               # Unified colors and visual parameters
│   ├── types/               # TypeScript interfaces matching Firebase schema
│   └── screens/             # Modular screen flows divided by roles
│       ├── auth/            # Splash, Onboarding, Login, Register, OTP
│       ├── passenger/       # Home, Tracking, Routing, Ticketing, Passes, SOS, Feedback
│       ├── driver/          # Driver Dashboard & GPS controller
│       ├── conductor/       # Scanner & verification center
│       └── admin/           # Fleet management, route CRUD, alerts broadcater
```

---

## Sandbox Test Accounts

For testing different roles instantly, use these email presets on the **Login Screen**:

- **Passenger**: `rahul@gmail.com`
- **Driver**: `sanjay@kmt.gov.in`
- **Conductor**: `anil@kmt.gov.in`
- **Admin**: `admin@kmt.gov.in`

*Password for all accounts:* **`KmtConnect123!`** *(or enter any 6-digit code for OTP mode).*

---

## Getting Started

### 1. Prerequisites
Ensure you have Node.js (v18+) and Git installed.

### 2. Install Dependencies
In the root directory of the project, run:
```bash
npm install
```

### 3. Run Locally
Start the Expo development server:
```bash
npx expo start
```
- Press **`a`** to run in an Android Emulator.
- Press **`i`** to run in an iOS Simulator.
- Scan the QR code using the **Expo Go** app on your physical device.

---

## Production Deployment & Builds

To build standalone binaries for deployment on the Apple App Store and Google Play Store:

### 1. Configure Firebase Credentials (Optional)
Create a `.env` file in the root folder and add your credentials:
```env
EXPO_PUBLIC_FIREBASE_API_KEY=your_api_key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your_auth_domain
EXPO_PUBLIC_FIREBASE_DATABASE_URL=your_database_url
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your_storage_bucket
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
EXPO_PUBLIC_FIREBASE_APP_ID=your_app_id
```

### 2. Build for Android (.apk or .aab)
To generate an APK for testing or an AAB for the Play Store, use **Expo Application Services (EAS)**:
```bash
# 1. Install EAS CLI
npm install -g eas-cli

# 2. Log in to your Expo account
eas login

# 3. Configure EAS Build
eas build:configure

# 4. Run android build
eas build --platform android --profile preview
```

### 3. Build for iOS (.ipa)
To generate a build for TestFlight or the App Store:
```bash
eas build --platform ios
```

---

## TypeScript Verification
Verify type safety using:
```bash
npx tsc --noEmit
```
All files compile cleanly with zero errors.
