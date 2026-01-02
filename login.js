import { auth, onAuthStateChanged, signInWithEmailAndPassword, signInWithPopup, provider, GoogleAuthProvider, doc, db, getDoc, setDoc } from "./config.js";

let email = document.getElementById("email");
let password = document.getElementById("password");

window.login = function (event) {
    event.preventDefault();

    window.login = function (event) {
        event.preventDefault();

        // const auth = getAuth();
        signInWithEmailAndPassword(auth, email.value, password.value)
            .then((userCredential) => {
                // Signed in 
                const user = userCredential.user;
                console.log(user);
                window.location.replace("./people you may know.html")
                // ...
            })
            .catch((error) => {
                const errorCode = error.code;
                const errorMessage = error.message;
                alert("Login failed: " + errorMessage + errorCode)
            });

    }

}

function userChecking() {
    // const auth = getAuth();
    onAuthStateChanged(auth, (user) => {
        if (user) {
            // User is signed in, see docs for a list of available properties
            // https://firebase.google.com/docs/reference/js/auth.user
            const uid = user.uid;
            setTimeout(() => {
                window.location.href = "./people you may know.html"
            }, 8000);
            // ...
        } else {
            // User is signed out
            // ...
        }
    });
}

userChecking();


window.signinWithGoogle = async function () {
    try {
        const result = await signInWithPopup(auth, provider);
        const user = result.user;

        console.log("Google User:", user);

        const userDocRef = doc(db, "users", user.uid);
        const userDoc = await getDoc(userDocRef);

        if (!userDoc.exists()) {
            await setDoc(userDocRef, {
                userId: user.uid,
                firstName: user.displayName?.split(' ')[0] || 'User',
                lastName: user.displayName?.split(' ')[1] || '',
                email: user.email,
                friends: [],
                friendRequest: [],
                sentRequests: []
            });
            console.log(" New user saved to Firestore");
        } else {
            console.log(" Existing user logged in");
        }

        window.location.replace("./people you may know.html");

    } catch (error) {
        console.error("Google Sign-In Error:", error);

        if (error.code === 'auth/popup-closed-by-user') {
            console.log("User closed the popup");
        } else if (error.code === 'auth/popup-blocked') {
            alert("Popup blocked! Please allow popups.");
        } else {
            alert("Google login failed: " + error.message);
        }
    }
};