import { arrayUnion, auth, collection, db, doc, getDocs, onAuthStateChanged, query, signOut, updateDoc, where } from "./config.js";

let currentUserId = null;
let currentUserDocId = null;
let currentUserData = null;
let allPeople = [];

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


window.logout = () => {
    signOut(auth).then(() => {
        // Sign-out successful.
        window.location.replace('./login.html')
    }).catch((error) => {
        // An error happened.
    });

}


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

        loadPeopleYouMayKnow(currentUserId, currentUserData, currentUserDocId);
    } catch (error) {
        console.error("Error loading data:", error);
    }
}

async function loadPeopleYouMayKnow(currentUserId, currentUserData, currentUserDocId) {
    try {
        const q = query(collection(db, "users"), where("userId", "!=", currentUserId));
        const querySnapshot = await getDocs(q);
        console.log("Total users found:", querySnapshot.size);
        let friendList = document.getElementById("friend-list");
        allPeople = [];

        for (const docSnap of querySnapshot.docs) {
            const userData = docSnap.data();
            const userId = userData.userId;
            const userDocId = docSnap.id;

            if (currentUserData.friends && currentUserData.friends.includes(userId)) {
                continue;
            }

            if (currentUserData.sentRequests && currentUserData.sentRequests.includes(userId)) {
                continue;
            }

            if (currentUserData.friendRequest && currentUserData.friendRequest.includes(userId)) {
                continue;
            }

            const buttonText = "Add Friend";
            const buttonFunction = `addFriend('${currentUserId}', '${userId}', '${currentUserDocId}', '${userDocId}')`;

            const userItem = {
                id: userId,
                docId: userDocId,
                firstName: userData.firstName,
                lastName: userData.lastName,
                buttonText: buttonText,
                buttonFunction: buttonFunction,
                html: `
                <div class="person-card">
                    <img src="profile.jpg" alt="${userData.firstName} ${userData.lastName}" class="avatar">
                    <div class="name">${userData.firstName} ${userData.lastName}</div>
                    <div class="mutual-friends">12 mutual friends</div>
                    <button class="btn btn-add" onClick="${buttonFunction}" id="btn-${userId}">${buttonText}</button>
                </div>`
            };

            allPeople.push(userItem);
        }

        renderPeopleList();

    } catch (error) {
        console.error("Error loading users:", error);
        document.getElementById("friend-list").innerHTML = `<p class="text-center text-gray-500">Error loading users</p>`;
    }
}

function renderPeopleList() {
    let friendList = document.getElementById("friend-list");
    if (allPeople.length === 0) {
        friendList.innerHTML = `<p class="text-center text-gray-500">No users to show</p>`;
        return;
    }

    friendList.innerHTML = allPeople.map(person => person.html).join('');
}

window.addFriend = async (currentUserId, friendId, currentUserDocId, friendDocId) => {
    try {
        const friendRef = doc(db, 'users', friendDocId);
        await updateDoc(friendRef, {
            friendRequest: arrayUnion(currentUserId)
        });

        const myRef = doc(db, 'users', currentUserDocId);
        await updateDoc(myRef, {
            sentRequests: arrayUnion(friendId)
        });

        loadAllData(currentUserId);

        Swal.fire({
            position: "top-end",
            icon: "success",
            title: "Request Sent",
            showConfirmButton: false,
            timer: 1500
        });

    } catch (error) {
        console.error("Error adding friend:", error);
        alert("Error adding friend. Please try again.");
    }
}