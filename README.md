# StateSync Web – Websites That Resume Themselves

## Project Description

StateSync Web is a web-based application designed to preserve and restore users' working progress across browser sessions and multiple devices. It allows users to continue their work from where they left off without losing previously entered information.

The application uses local storage and cloud storage to maintain workspace data. It provides automatic saving, offline access, cross-device synchronization, and conflict resolution.

## Problem Statement

Users may lose their working progress when they refresh a website, close the browser, lose internet connectivity, or switch to another device. They may need to repeat their work or manually restore their previous progress.

Traditional web applications may not preserve the complete working state across different sessions and devices. Conflicting changes may also occur when the same workspace is modified on multiple devices.

Therefore, a solution is required to preserve user progress, support offline access, synchronize data across devices, and handle conflicting changes.

## Proposed Solution

We developed StateSync Web to address these problems by automatically saving and restoring workspace information.

The application stores workspace data locally using IndexedDB and synchronizes it with Firebase Cloud Firestore whenever an internet connection is available.

Users can access their saved workspace from different devices by signing in with the same account. The application also detects conflicts between local and cloud versions and provides options to resolve them.

## Objectives

The main objective of StateSync Web is to provide a continuous working experience by preserving users' workspace information.

The application aims to automatically save workspace changes, restore previously saved information, support synchronization across devices, maintain data during offline usage, and detect and resolve conflicting changes.

## Technologies Used

HTML is used to create the structure of the application.

CSS is used to design the user interface and improve the appearance of the website.

JavaScript is used to implement application functionality, workspace management, automatic saving, synchronization, and conflict detection.

Firebase Cloud Firestore is used to store and retrieve workspace information in the cloud.

IndexedDB is used to store workspace data locally in the browser, allowing users to continue working when the internet connection is unavailable.

Firebase Hosting is used to deploy the application and make it accessible through a web address.

## System Functionality

The application begins with a user authentication process. Users can create an account or sign in using their email and password.

After successful authentication, users can access their workspace. They can enter a workspace name, add notes, select a workflow stage, and choose components such as charts, tables, text, and images.

Whenever users make changes, the application automatically saves the workspace information. The data is stored locally and synchronized with the cloud when an internet connection is available.

When users refresh the website or access it from another device using the same account, their previously saved workspace can be restored.

## Offline Data Storage

StateSync Web supports offline functionality through IndexedDB.

When the internet connection is unavailable, users can continue modifying their workspace. The changes are stored locally in the browser.

Once the internet connection is restored, the application synchronizes the pending local changes with Firebase Cloud Firestore.

This helps users continue their work without depending on a continuous internet connection.

## Cross Device Synchronization

The application allows users to access their workspace across multiple devices.

Workspace information is stored in Firebase Cloud Firestore and associated with the authenticated user. When the user signs in using the same account on another device, the previously saved workspace is retrieved and restored.

This reduces the need to manually transfer or recreate workspace information.

## Conflict Detection and Resolution

Conflicts may occur when the same workspace is modified differently on two devices.

StateSync Web detects such conflicts by comparing local and cloud version information. When a conflict is detected, the application provides two options.

Keep Local allows users to preserve their local workspace version and save it to the cloud after checking for newer cloud changes.

Keep Cloud allows users to restore the latest cloud workspace version to their current device.

These options provide users with control over which version of their workspace they want to preserve.

## Testing and Results

The application was tested using different scenarios to verify its functionality.

Automatic workspace saving was tested to confirm that changes were saved successfully.

Cross-device restoration was tested by signing in with the same account on another device.

Conflict detection was tested by modifying the same workspace differently on two devices.

Keep Local and Keep Cloud options were tested to verify conflict resolution.

Offline synchronization was tested by modifying workspace information without an internet connection and checking whether the changes synchronized after reconnecting.

All five core testing scenarios were completed and manually verified successfully.

## Future Enhancements

The application can be improved by introducing real-time collaborative editing, workspace version history, advanced conflict resolution methods, support for additional workspace types, improved synchronization for larger datasets, and enhanced user interface features.

These improvements can make the application more scalable and suitable for real-world usage.

## Conclusion

StateSync Web provides a solution for preserving and restoring users' working progress across browser sessions and multiple devices.

By combining HTML, CSS, JavaScript, Firebase Cloud Firestore, IndexedDB, and Firebase Hosting, the application supports automatic saving, offline data storage, cross-device synchronization, and conflict resolution.

The main purpose of this project is to reduce repeated work and provide users with a continuous working experience by allowing them to resume their tasks from where they left off.
