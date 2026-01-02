import { 
    addDoc,
    arrayRemove,
    auth, collection, db, doc, getDocs, onAuthStateChanged, query, 
    signOut, updateDoc, where
} from "./config.js";

let currentUserId = null;
let currentUserDocId = null;
let currentUserData = null;
let allFriends = [];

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
          loadFriends(currentUserId, currentUserData, currentUserDocId);

    } catch (error) {
        console.error("Error loading data:", error);
    }
}

async function loadFriends(currentUserId, currentUserData, currentUserDocId , friendDocId) {
    try {
        let friendsContainer = document.getElementById("friends");
        friendsContainer.innerHTML = "";
        
        const { friends } = currentUserData;

        if (!friends || friends.length === 0) {
            friendsContainer.innerHTML = `<p class="text-center text-gray-500">No friends yet. Add some friends!</p>`;
            allFriends = [];
            return;
        }

        const usersRef = collection(db, "users");
        const q = query(usersRef, where('userId', 'in', friends));
        const querySnapshot = await getDocs(q);

        if (querySnapshot.empty) {
            friendsContainer.innerHTML = `<p class="text-center text-gray-500">No friends data found</p>`;
            allFriends = [];
            return;
        }

        allFriends = [];
        querySnapshot.forEach((docSnap) => {
            const user = docSnap.data();
            const { firstName, lastName, userId } = user;
            const friendDocId = docSnap.id;
            
            const friendItem = {
                id: userId,
                firstName: firstName,
                lastName: lastName,
                friendDocId: friendDocId,
                html: `
                    <div class="friend-card">
                    <img src="profile.jpg" alt="Michael Brown" class="avatar">
                    <div class="name">${firstName} ${lastName}</div>
                    <div class="last-seen">Last seen 2 hours ago</div>
                    <button class="btn btn-message" onclick="checkRoom('${user.userId}')">Chat</button>
                    <button class="btn btn-remove" onclick="unfriend('${currentUserId}', '${userId}', '${currentUserDocId}', '${friendDocId}')">Unfriend</button>
                </div>`
            };
            
            allFriends.push(friendItem);
        });

        renderFriendsList();

    } catch (error) {
        console.error("Error loading friends:", error);
        document.getElementById("friends").innerHTML = `<p class="text-center text-gray-500">Error loading friends</p>`;
    }
}

function renderFriendsList() {
    let container = document.getElementById("friends");
    if (allFriends.length === 0) {
        container.innerHTML = `<p class="text-center text-gray-500">No friends yet</p>`;
        return;
    }
    
    container.innerHTML = allFriends.map(friend => friend.html).join('');
}

window.checkRoom = async (friendId) => {
    try {
        console.log("Opening chat with friend:", friendId);
        
        const q = query(
            collection(db, "chatrooms"), 
            where("users", "array-contains", currentUserId)
        );
        
        const querySnapshot = await getDocs(q);
        let existingRoomId = null;
        
        querySnapshot.forEach((doc) => {
            const roomData = doc.data();
            if (roomData.users && roomData.users.includes(friendId)) {
                existingRoomId = doc.id;
            }
        });
        
        if (existingRoomId) {
            console.log("Redirecting to existing room:", existingRoomId);
            window.location.href = `chats.html?roomId=${existingRoomId}&friendId=${friendId}`;
        } else {
            console.log("Creating new room...");
            const docRef = await addDoc(collection(db, "chatrooms"), { 
                userDetails: {
                    [currentUserId]: true,
                    [friendId]: true
                },
                users: [currentUserId, friendId],
                createdAt: new Date(), 
                lastMessage: "",
                lastMessageTime: new Date()
            });
            
            console.log("New room created:", docRef.id);
            window.location.href = `chats.html?roomId=${docRef.id}&friendId=${friendId}`;
        }
        
    } catch (error) {
        console.error("Error in checkRoom:", error);
        Swal.fire({
            icon: "error",
            title: "Chat Error",
            text: "Failed to open chat. Please try again.",
            timer: 3000
        });
    }
}

window.unfriend = async (currentUserId, friendId, currentUserDocId, friendDocId) => {
    try {

        const myRef = doc(db, 'users', currentUserDocId);
        const friendRef = doc(db, 'users', friendDocId);

        await updateDoc(myRef, {
            friends: arrayRemove(friendId)
        });

        await updateDoc(friendRef, {
            friends: arrayRemove(currentUserId)
        });

        loadAllData(currentUserId);

        Swal.fire({
            position: "top-end",
            icon: "success",
            title: "Unfriended successfully!",
            showConfirmButton: false,
            timer: 1500
        });

    } catch (error) {
        console.error("Error unfriending:", error);
        alert("Error unfriending. Please try again.");
    }
}