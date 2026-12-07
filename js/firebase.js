
import { initializeApp } from
"https://www.gstatic.com/firebasejs/11.0.1/firebase-app.js";

import {
    getAuth
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-auth.js";

import {
    getFirestore
} from "https://www.gstatic.com/firebasejs/11.0.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDfQLqu9k6bpk0hY6aqPeP4eM2ehurPv7g",
  authDomain: "statesync-web-f437d.firebaseapp.com",
  projectId: "statesync-web-f437d",
  storageBucket: "statesync-web-f437d.firebasestorage.app",
  messagingSenderId: "1073854924724",
  appId: "1:1073854924724:web:da4fb39e2031c0ec1dd4e1",
  measurementId: "G-N3NGW4T7NN"
};


const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

export const db = getFirestore(app);
