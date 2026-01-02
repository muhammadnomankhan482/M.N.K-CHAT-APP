import { auth, createUserWithEmailAndPassword, db, provider, doc, getDoc, onAuthStateChanged, setDoc, signInWithPopup } from "./config.js";

let firstName = document.getElementById("firstName");
let lastName = document.getElementById("lastName");
let email = document.getElementById("email");
let password = document.getElementById("password");


window.signup = function (event) {
    event.preventDefault();

    createUserWithEmailAndPassword(auth, email.value, password.value)
        .then(async (userCredential) => {
            const user = userCredential.user;
            console.log(user)
            try {
                await savingDataInDB(firstName.value, lastName.value, email.value, user.uid)
                firstName.value = ''
                lastName.value = ''
                email.value = ''
                password.value = ''
                // ...
            } catch(error){
                console.error("db error", error)
            }
        })
        .catch((error) => {
            const errorCode = error.code;
            const errorMessage = error.message;
                alert("signup failed: " + errorMessage+ errorCode)
            // ..
        });

}

function userChecking() {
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

async function savingDataInDB(firstName, lastName, email, userId) {
    // Add a new document in collection "cities"
    console.log(firstName, lastName, email, userId)
    await setDoc(doc(db, "users", userId), {
        firstName: firstName,
        lastName: lastName,
        email: email,
        userId: userId,
        friends: [],
        friendRequest: [],
        sentRequests: []
    });
}

window.signUpWithGoogle = async function() {
    try {
        console.log("Starting Google sign-up...");
        
        const result = await signInWithPopup(auth, provider);
        const user = result.user;
        
        console.log("Google sign-up successful:", user.email);
        
        const userDocRef = doc(db, "users", user.uid);
        const userDoc = await getDoc(userDocRef);
        
        if (userDoc.exists()) {
            alert("Account already exists! Please login instead.");
            window.location.href = "./login.html";
            return;
        }
        
        await setDoc(userDocRef, {
            userId: user.uid,
            firstName: user.displayName?.split(' ')[0] || 'User',
            lastName: user.displayName?.split(' ')[1] || '',
            email: user.email
        });
        
        console.log(" New user signed up via Google and saved to database");
        
        setTimeout(() => {
            window.location.href = "./people you may know.html";
        }, 1500);
        
    } catch (error) {
        console.error(" Google Sign-up Error:", error);
        
        if (error.code === 'auth/popup-closed-by-user') {
            alert("Sign-up cancelled. Please try again.");
        } else if (error.code === 'auth/popup-blocked') {
            alert("Popup blocked! Please allow popups for this site.");
        } else if (error.code === 'auth/account-exists-with-different-credential') {
            alert("This email is already registered with a different method. Please use email login.");
        } else {
            alert("Sign-up failed: " + error.message);
        }
    }
};