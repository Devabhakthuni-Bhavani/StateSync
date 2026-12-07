
import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged,
    EmailAuthProvider,
    linkWithCredential,
    signInWithEmailAndPassword,
    signOut
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";
import {
    doc,
    setDoc,
    getDoc,
    runTransaction,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

import {
    saveLocalState,
    getLocalState
} from "./offline.js";


const workspaceName =
    document.getElementById("workspaceName");

const workspaceNotes =
    document.getElementById("workspaceNotes");

const workflowStage =
    document.getElementById("workflowStage");

const saveButton =
    document.getElementById("saveButton");

const saveMessage =
    document.getElementById("saveMessage");

const syncStatus =
    document.getElementById("syncStatus");

const emailInput = 
    document.getElementById("email");

const passwordInput = 
    document.getElementById("password");

const registerButton = 
    document.getElementById("registerButton");

const loginButton = 
    document.getElementById("loginButton");
const logoutButton = document.getElementById("logoutButton");
console.log("Logout button:", logoutButton);


const authMessage = 
    document.getElementById("authMessage");

const conflictSection = document.getElementById("conflictSection");

const localVersion = document.getElementById("localVersion");
const cloudVersion = document.getElementById("cloudVersion");

const keepLocalButton = document.getElementById("keepLocalButton");
const keepCloudButton = document.getElementById("keepCloudButton");


let currentUser = null;
let saveTimer = null;
let isRestoring = false;
let saveQueue = Promise.resolve();
let lastSyncedAt = 0;
let localConflictData = null;
let cloudConflictData = null;
let isConflictActive = false;

const workspaceId = "demo-workspace";


// Get selected components
function getSelectedComponents() {

    const selected = document.querySelectorAll(
        ".components input:checked"
    );

    return Array.from(selected).map(item => item.value);

}


// Capture complete workspace state
function captureWorkspace() {

    return {

        id: currentUser.uid + "_" + workspaceId,

        userId: currentUser.uid,

        workspaceId: workspaceId,

        workspaceName: workspaceName.value,

        notes: workspaceNotes.value,

        workflowStage: workflowStage.value,

        components: getSelectedComponents(),

        scrollPosition: window.scrollY,

        updatedAt: Date.now(),
        baseVersion: lastSyncedAt,
        pending: true

    };

}


// Display restored workspace
function displayWorkspace(data) {
    isRestoring = true;

    workspaceName.value = data.workspaceName || "";
    workspaceNotes.value = data.notes || "";
    workflowStage.value = data.workflowStage || "Planning";

    document.querySelectorAll(".components input").forEach(item => {
        item.checked = (data.components || []).includes(item.value);
    });

    isRestoring = false;

    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            window.scrollTo({
                top: data.scrollPosition || 0,
                behavior: "instant"
            });
        });
    });
}


// Get Firebase document reference

function getWorkspaceRef(uid = currentUser.uid) {

    return doc(
        db,
        "users",
        uid,
        "workspaces",
        workspaceId
    );

}



function clearWorkspace() {
    workspaceName.value = "";
    workspaceNotes.value = "";
    workflowStage.value = "Planning";

    document.querySelectorAll(".components input").forEach(item => {
        item.checked = false;
    });

    conflictSection.hidden = true;

    saveMessage.textContent = "";
}

// Restore workspace

async function loadWorkspace(uid, requestId) {

    const isCurrentAccount = () =>
        currentUser &&
        currentUser.uid === uid &&
        requestId === authChangeCounter;

    const localId = uid + "_" + workspaceId;

    let localData = null;
    let cloudData = null;
    let cloudReadSucceeded = false;

    try {
        localData = await getLocalState(localId);
    } catch (error) {
        console.error("Local data error:", error);
    }

    if (!isCurrentAccount()) return;

    if (navigator.onLine) {
        try {
            const snapshot = await getDoc(getWorkspaceRef(uid));

            if (!isCurrentAccount()) return;

            cloudReadSucceeded = true;

            if (snapshot.exists()) {
                cloudData = snapshot.data();
            }

        } catch (error) {
            console.error("Cloud data error:", error);
        }
    }

    if (!isCurrentAccount()) return;

    if (!cloudReadSucceeded) {

        if (localData) {
            displayWorkspace(localData);
            syncStatus.textContent = "Offline Copy";
            saveMessage.textContent = "Cloud could not be checked. Local copy displayed.";
        } else {
            clearWorkspace();
            syncStatus.textContent = "Cloud Unavailable";
        }

        return;
    }

    const cloudVersion = Number(cloudData?.clientUpdatedAt || 0);

    lastSyncedAt = cloudVersion;

    if (localData && localData.pending) {

        if (cloudData &&
            Number(localData.baseVersion ?? -1) !== cloudVersion) {

            displayWorkspace(localData);
            showConflict(localData, cloudData);
            return;
        }

        if (!cloudData &&
            Number(localData.baseVersion ?? 0) !== 0) {

            displayWorkspace(localData);
            syncStatus.textContent = "Sync Conflict";
            saveMessage.textContent = "Cloud data is missing. Local copy preserved.";
            return;
        }

        displayWorkspace(localData);
        saveMessage.textContent = "Recovered your local changes.";
        syncStatus.textContent = "Pending Sync";

        await synchronizeWorkspace(localData, uid);
        return;
    }

    if (cloudData) {

        displayWorkspace(cloudData);

        await saveLocalState({
            ...cloudData,
            id: localId,
            userId: uid,
            workspaceId: workspaceId,
            updatedAt: cloudVersion,
            baseVersion: cloudVersion,
            pending: false
        });

        if (!isCurrentAccount()) return;

        syncStatus.textContent = "Synced";
        saveMessage.textContent = "Workspace restored from cloud.";
        return;
    }

    if (localData) {

        displayWorkspace(localData);
        syncStatus.textContent = "Local Copy";
        saveMessage.textContent = "Local workspace loaded.";
        return;
    }

    clearWorkspace();

    syncStatus.textContent = "Ready";
    saveMessage.textContent = "Create your workspace.";
}



function showConflict(localData, cloudData) {
    localConflictData = localData;
    cloudConflictData = cloudData;

    isConflictActive = true;

    conflictSection.hidden = false;

    localVersion.textContent = localData.notes || "No notes";
    cloudVersion.textContent = cloudData.notes || "No notes";

    syncStatus.textContent = "Conflict Detected";

    conflictSection.scrollIntoView({
        behavior: "smooth"
    });
}

// Synchronize local changes with Firebase

async function synchronizeWorkspace(data, uid = currentUser.uid) {
    if (!currentUser || !navigator.onLine || isConflictActive) {
        return;
    }

    try {
        syncStatus.textContent = "Checking Cloud...";

        const snapshot = await getDoc(getWorkspaceRef(uid));
        let cloudVersion = 0;
        let cloudData = null;

        if (snapshot.exists()) {
            cloudData = snapshot.data();
            cloudVersion = Number(cloudData.clientUpdatedAt || 0);
        }

        const localBaseVersion = Number(data.baseVersion ?? -1);

        if (localBaseVersion !== cloudVersion) {

            if (cloudData) {
                showConflict(data, cloudData);
            } else {
                syncStatus.textContent = "Sync Conflict";
                saveMessage.textContent =
                    "Cloud data changed or is missing. Your local copy was preserved.";
            }

            return;
        }

        await setDoc(getWorkspaceRef(uid), {
            workspaceName: data.workspaceName,
            notes: data.notes,
            workflowStage: data.workflowStage,
            components: data.components,
            scrollPosition: data.scrollPosition || 0,
            clientUpdatedAt: data.updatedAt,
            lastUpdated: serverTimestamp()
        });

        lastSyncedAt = data.updatedAt;

        await saveLocalState({
            ...data,
            baseVersion: data.updatedAt,
            pending: false
        });

        syncStatus.textContent = "Synced";
        saveMessage.textContent = "Workspace synchronized successfully!";

    } catch (error) {
        console.error("Synchronization error:", error);

        syncStatus.textContent = "Sync Failed";
        saveMessage.textContent = "Could not synchronize. Your local changes are preserved.";
    }
}


// Save workspace locally and then to cloud
function saveWorkspace() {
        if (!currentUser || isRestoring || isConflictActive) {
            return;
        }
    saveQueue = saveQueue.then(async () => {

            if (!currentUser || isRestoring || isConflictActive) {
                return;
            }
        const data = captureWorkspace();

        try {

            // Save locally first
            await saveLocalState(data);

            syncStatus.textContent = "Saved Locally";

            if (navigator.onLine) {

                await synchronizeWorkspace(data);

            } else {

                syncStatus.textContent = "Offline";

                saveMessage.textContent =
                    "Changes saved locally. Waiting for internet.";

            }

        } catch (error) {

            console.error(error);

            syncStatus.textContent = "Local Save Failed";

            saveMessage.textContent =
                "Unable to save local changes.";

        }

    }).catch(error => {

        console.error("Save queue error:", error);

    });

    return saveQueue;

}


// Automatic state capture
function scheduleAutoSave() {
    if (isRestoring || !currentUser || isConflictActive) return;
   

    clearTimeout(saveTimer);

    syncStatus.textContent = "Unsaved Changes";

    saveTimer = setTimeout(() => {

        saveWorkspace();

    }, 1000);

}


// Monitor user edits
workspaceName.addEventListener(
    "input",
    scheduleAutoSave
);

workspaceNotes.addEventListener(
    "input",
    scheduleAutoSave
);

workflowStage.addEventListener(
    "change",
    scheduleAutoSave
);

let scrollTimer;

window.addEventListener("scroll", () => {

    if (isRestoring || isConflictActive || !currentUser) {
        return;
    }

    clearTimeout(scrollTimer);

    scrollTimer = setTimeout(() => {

        if (isRestoring || isConflictActive || !currentUser) {
            return;
        }

        saveWorkspace();

    }, 500);
});

document.querySelectorAll(
    ".components input"
).forEach(item => {

    item.addEventListener(
        "change",
        scheduleAutoSave
    );

});


// Manual save
saveButton.addEventListener("click", () => {

    clearTimeout(saveTimer);

    saveWorkspace();

});


// Internet connection restored
window.addEventListener("online", async () => {

    syncStatus.textContent = "Online";

    const localId = currentUser.uid + "_" + workspaceId;

    const localData = await getLocalState(localId);

    if (localData && localData.pending) {

        await synchronizeWorkspace(localData);

    } else {

        syncStatus.textContent = "Synced";

    }

});


// Internet disconnected
window.addEventListener("offline", () => {

    syncStatus.textContent = "Offline";

    saveMessage.textContent =
        "Internet disconnected. Local recovery is available.";

});

// Create account and link it with the anonymous account
registerButton.addEventListener("click", async () => {
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
        authMessage.textContent = "Please enter email and password.";
        return;
    }

    if (!auth.currentUser || !auth.currentUser.isAnonymous) {
        authMessage.textContent = "Anonymous account not available.";
        return;
    }

    try {
        const credential = EmailAuthProvider.credential(email, password);

        await linkWithCredential(auth.currentUser, credential);

        authMessage.textContent =
            "Account created! Your existing workspace is preserved.";

    } catch (error) {
        console.error(error);
        authMessage.textContent = error.message;
    }
});


// Login using an existing email account
loginButton.addEventListener("click", async () => {
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
        authMessage.textContent = "Please enter email and password.";
        return;
    }

    try {
        await signInWithEmailAndPassword(auth, email, password);

        authMessage.textContent = "Login successful!";

    } catch (error) {
        console.error(error);
        authMessage.textContent = error.message;
    }
});


logoutButton.addEventListener("click", async () => {


    emailInput.value = "";
    passwordInput.value = "";

    console.log("Email after clearing:", emailInput.value);
    console.log("Password after clearing:", passwordInput.value);

    try {

        await signOut(auth);

        clearWorkspace();

        authMessage.textContent = "Logged out successfully!";
        syncStatus.textContent = "Please sign in";

    } catch (error) {

        console.error("Logout error:", error);

    }

});


// Keep the local version
keepLocalButton.addEventListener("click", async () => {

    if (!localConflictData || !cloudConflictData) return;

    try {
        keepLocalButton.disabled = true;
        keepCloudButton.disabled = true;

        const ref = getWorkspaceRef();

        const expectedVersion = Number(
            cloudConflictData.clientUpdatedAt || 0
        );

        const newVersion = Math.max(
            Date.now(),
            expectedVersion + 1
        );

        const result = await runTransaction(db, async (transaction) => {

            const snapshot = await transaction.get(ref);

            if (!snapshot.exists()) {
                return { conflict: true, cloudData: null };
            }

            const latestCloud = snapshot.data();

            const latestVersion = Number(
                latestCloud.clientUpdatedAt || 0
            );

            if (latestVersion !== expectedVersion) {
                return {
                    conflict: true,
                    cloudData: latestCloud
                };
            }

            transaction.set(ref, {
                workspaceName: localConflictData.workspaceName,
                notes: localConflictData.notes,
                workflowStage: localConflictData.workflowStage,
                components: localConflictData.components,
                scrollPosition: localConflictData.scrollPosition || 0,
                clientUpdatedAt: newVersion,
                lastUpdated: serverTimestamp()
            });

            return { saved: true };
        });

        if (result.conflict) {

            if (result.cloudData) {
                showConflict(localConflictData, result.cloudData);
            } else {
                saveMessage.textContent =
                    "Cloud data is missing. Your local copy is preserved.";
            }

            return;
        }

        const updatedData = {
            ...localConflictData,
            updatedAt: newVersion,
            baseVersion: newVersion,
            pending: false
        };

        await saveLocalState(updatedData);

        lastSyncedAt = newVersion;

        displayWorkspace(updatedData);

        isConflictActive = false;
        conflictSection.hidden = true;

        saveMessage.textContent = "Your local version was saved successfully!";
        syncStatus.textContent = "Synced";

    } catch (error) {
        console.error("Keep Local error:", error);
        saveMessage.textContent = "Unable to save your local version.";
    } finally {
        keepLocalButton.disabled = false;
        keepCloudButton.disabled = false;
    }
});




// Keep the cloud version
keepCloudButton.addEventListener("click", async () => {

    if (!cloudConflictData) return;

    try {
        keepLocalButton.disabled = true;
        keepCloudButton.disabled = true;

        const cloudVersion = Number(
            cloudConflictData.clientUpdatedAt || 0
        );

        const cloudData = {
            ...cloudConflictData,
            id: currentUser.uid + "_" + workspaceId,
            userId: currentUser.uid,
            workspaceId: workspaceId,
            updatedAt: cloudVersion,
            baseVersion: cloudVersion,
            pending: false
        };

        await saveLocalState(cloudData);

        displayWorkspace(cloudData);

        lastSyncedAt = cloudVersion;

        isConflictActive = false;
        localConflictData = null;
        cloudConflictData = null;
        conflictSection.hidden = true;

        saveMessage.textContent =
            "Cloud version restored successfully!";

        syncStatus.textContent = "Synced";

    } catch (error) {
        console.error("Keep Cloud error:", error);

        saveMessage.textContent =
            "Unable to restore cloud version.";

    } finally {
        keepLocalButton.disabled = false;
        keepCloudButton.disabled = false;
    }
});

// Authentication
// Authentication
let authChangeCounter = 0;
let previousUserId = null;

onAuthStateChanged(auth, async (user) => {

    const currentRequest = ++authChangeCounter;

    clearTimeout(saveTimer);
    clearTimeout(scrollTimer);

    isConflictActive = false;
    localConflictData = null;
    cloudConflictData = null;

    const newUserId = user ? user.uid : null;

    // Clear workspace only when the account changes
    if (previousUserId !== newUserId) {
        clearWorkspace();
    }

    previousUserId = newUserId;

    if (user) {

        currentUser = user;

        syncStatus.textContent = "Connected";

        await loadWorkspace(user.uid, currentRequest);

        if (currentRequest !== authChangeCounter) {
            return;
        }

    } else {

        currentUser = null;

        emailInput.value = "";
        passwordInput.value = "";

        syncStatus.textContent = "Please sign in";

        authMessage.textContent =
            "Please create an account or sign in.";

    }

});