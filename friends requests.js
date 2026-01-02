import { 
    auth, collection, db, getDocs, onAuthStateChanged, query, 
    signOut, where, doc, updateDoc, arrayUnion, arrayRemove, getDoc,addDoc
} from "./config.js";

let currentUserId = null;
let currentUserDocId = null;
let currentUserData = null;
let allRequests = [];


window.logout = function () {
    signOut(auth).then(() => {
        window.location.replace("./login.html");
    }).catch((error) => {
        console.error("Sign out error:", error);
    });
}

function userChecking() {
    // const auth = getAuth();
    onAuthStateChanged(auth, (user) => {
        if (user) {
            // User is signed in, see docs for a list of available properties
            // https://firebase.google.com/docs/reference/js/auth.user
            const uid = user.uid;
            currentUserId = uid
            loadAllData(currentUserId)
            // ...
        } else {
            window.location.replace("./login.html")
            // User is signed out
            // ...
        }
    });
}

userChecking();

async function loadAllData(currentUserId) {
    try {
        const currentUserQuery = query(collection(db, "users"), where("userId", "==", currentUserId));
        const currentUserSnapshot = await getDocs(currentUserQuery);
        
        if (currentUserSnapshot.empty) {
            console.error("Current user not found");
            return;
        }
        
        currentUserData = currentUserSnapshot.docs[0].data();
        currentUserDocId = currentUserSnapshot.docs[0].id;

        loadFriendRequests(currentUserId, currentUserDocId);

    } catch (error) {
        console.error("Error loading data:", error);
    }
}

async function loadFriendRequests(currentUserId, currentUserDocId) {
    try {
        let usersContainer = document.getElementById("friendRequest");
        usersContainer.innerHTML = "";
        
        const docRef = doc(db, "users", currentUserDocId);
        const docSnap = await getDoc(docRef);
        
        if (!docSnap.exists()) {
            console.log("No such document!");
            usersContainer.innerHTML = `<p class="text-center text-gray-500">No user data found</p>`;
            return;
        }

        const currentUserData = docSnap.data();
        const { friendRequest } = currentUserData;

        if (!friendRequest || friendRequest.length === 0) {
            usersContainer.innerHTML = `<p class="text-center text-gray-500">No friend requests</p>`;
            allRequests = [];
            return;
        }

        const usersRef = collection(db, "users");
        const q = query(usersRef, where('userId', 'in', friendRequest));
        const querySnapshot = await getDocs(q);

        if (querySnapshot.empty) {
            usersContainer.innerHTML = `<p class="text-center text-gray-500">No users found for these friend requests</p>`;
            allRequests = [];
            return;
        }

        allRequests = [];
        querySnapshot.forEach((docSnap) => {
            const user = docSnap.data();
            const { firstName, lastName, userId } = user;
            const friendDocId = docSnap.id;
            
            const requestItem = {
                id: userId,
                docId: friendDocId,
                firstName: firstName,
                lastName: lastName,
                html: `
                    <div class="request-card">
                    <img src="profile.jpg" alt="${firstName} ${lastName}" class="avatar">
                    <div class="name">${firstName} ${lastName}</div>
                    <div class="mutual-friends">7 mutual friends</div>
                    <div class="request-actions">
                        <button class="btn btn-accept" onClick="acceptFriendRequestFromList('${currentUserId}', '${userId}', '${currentUserDocId}', '${friendDocId}')">Accept</button>
                        <button class="btn btn-decline" onClick="declineFriendRequest('${currentUserId}', '${userId}', '${currentUserDocId}', '${friendDocId}')">Decline</button>
                    </div>
                </div>`
            };
            
            allRequests.push(requestItem);
        });

        renderRequestsList();

    } catch (error) {
        console.error("Error loading friend requests:", error);
        document.getElementById("friendRequest").innerHTML = `<p class="text-center text-gray-500">Error loading requests</p>`;
    }
}

function renderRequestsList() {
    let container = document.getElementById("friendRequest");
    if (allRequests.length === 0) {
        container.innerHTML = `<p class="text-center text-gray-500">No friend requests</p>`;
        return;
    }
    
    container.innerHTML = allRequests.map(request => request.html).join('');
}

window.acceptFriendRequestFromList = async (currentUserId, friendId, currentUserDocId, friendDocId) => {
    try {
        const myRef = doc(db, 'users', currentUserDocId);
        const friendRef = doc(db, 'users', friendDocId);

        await updateDoc(myRef, {
            friends: arrayUnion(friendId),
            friendRequest: arrayRemove(friendId)
        });

        await updateDoc(friendRef, {
            friends: arrayUnion(currentUserId),
            sentRequests: arrayRemove(currentUserId)
        });

        loadAllData(currentUserId);

        Swal.fire({
            position: "top-end",
            icon: "success",
            title: "You are now friends",
            showConfirmButton: false,
            timer: 1500
        });

    } catch (error) {
        console.error("Error accepting friend request:", error);
        alert("Error accepting friend request. Please try again.");
    }
}

window.declineFriendRequest = async (currentUserId, friendId, currentUserDocId, friendDocId) => {
    try {
        const myRef = doc(db, 'users', currentUserDocId);
        const friendRef = doc(db, 'users', friendDocId);

        await updateDoc(myRef, {
            friendRequest: arrayRemove(friendId)
        });

        await updateDoc(friendRef, {
            sentRequests: arrayRemove(currentUserId)
        });

        loadAllData(currentUserId);

        Swal.fire({
            position: "top-end",
            icon: "success",
            title: "Request Declined",
            showConfirmButton: false,
            timer: 1500
        });

    } catch (error) {
        console.error("Error declining friend request:", error);
        alert("Error declining friend request. Please try again.");
    }
}