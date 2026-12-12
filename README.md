# MemoTrail – Personal Memory & Travel Journal

**Every Journey Leaves a Memory.**

MemoTrail is a cross-platform mobile application developed using React Native and Expo. It allows users to capture, save, manage, and revisit their personal memories with photos and location details.

## Features

- **User Authentication:** Register and log in using Firebase Authentication.
- **Home Dashboard:** View the main features of the application.
- **Add Memories:** Save memories with a title, description, date, photos, and location.
- **Photo Capture:** Capture photos using the camera or select images from the device gallery.
- **Location Selection:** Use the current location or select a location using the map.
- **Manage Memories:** View, update, and delete saved memories.
- **Search and Filter:** Search and filter saved memories.
- **User Profile:** View and update profile information.
- **Profile Picture:** Select and save a profile picture.
- **Account Management:** Change email, change password, and log out.

## Technologies Used

- React Native
- Expo SDK 58
- TypeScript
- Expo Router
- Firebase Authentication
- Cloud Firestore
- AsyncStorage
- Expo Camera
- Expo Image Picker
- Expo Location
- React Native Maps
- React Native WebView
- Lucide React Native

## Installation and Setup

### Prerequisites

- Node.js
- npm
- Expo Go application (for testing on a mobile device)

### 1. Clone the Repository

```bash
git clone https://github.com/Dilni-Sehansa/MemoTrail_Mobile_App.git
```

### 2. Navigate to the Project Folder

```bash
cd MemoTrail_Mobile_App
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Firebase

1. Create a Firebase project.
2. Enable **Email/Password** authentication in Firebase Authentication.
3. Create a Cloud Firestore database.
4. Configure the Firebase project settings in:

   `src/service/firebase.ts`

5. Configure the Firestore security rules to allow authenticated users to access only their own data.

### 5. Start the Application

```bash
npx expo start
```

Scan the QR code using Expo Go to run the application on a mobile device.

## Android APK Build

MemoTrail uses Expo Application Services (EAS) to create an Android APK.

### Build APK

1. Log in to your Expo account:

   ```bash
   npx eas-cli@latest login
   ```

2. Build the Android APK:

   ```bash
   npx eas-cli@latest build --platform android --profile preview
   ```

3. After the build completes, download the APK from the Expo build page.

## Data Storage

MemoTrail uses Firebase Authentication to manage user accounts and Cloud Firestore to store memory information.

Memory photos and profile pictures are stored locally on the device. Their local file paths are used by the application.

**Note:** Locally stored photos are not automatically synchronized between devices. They may be lost if the application data is cleared or the application is uninstalled.

## State Management

The application uses React Context API to manage the global authentication state.

The authentication state is maintained using Firebase Authentication's `onAuthStateChanged` listener.

## Navigation

Expo Router is used for application navigation with Stack-based navigation and organized route groups.

## Project Structure

```text
MemoTrail/
├── assets/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login.tsx
│   │   │   └── register.tsx
│   │   ├── (dashboard)/
│   │   │   ├── add-memory.tsx
│   │   │   ├── home.tsx
│   │   │   ├── memories.tsx
│   │   │   └── profile.tsx
│   │   ├── _layout.tsx
│   │   └── index.tsx
│   ├── assets/
│   │   └── images/
│   │       └── homePic.png
│   ├── constants/
│   ├── context/
│   │   └── AuthContext.tsx
│   ├── hooks/
│   ├── service/
│   │   └── firebase.ts
│   └── global.css
├── app.json
├── eas.json
├── package.json
└── README.md
```

## Author

Developed as an academic mobile application project for the Graduate Diploma in Software Engineering at IJSE.
