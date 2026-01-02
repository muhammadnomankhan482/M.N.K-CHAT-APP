import { 
    auth, collection, db, doc, getDoc, getDocs, onAuthStateChanged, 
    query, signOut, where, addDoc, onSnapshot, updateDoc,
    orderBy, serverTimestamp
} from "./config.js";

let currentUserId = null;
let currentUserData = null;
let currentRoomId = null;
let currentFriendId = null;
let currentFriendData = null;
let unsubscribeMessages = null;

window.logout = function () {
    signOut(auth).then(() => {
        window.location.replace("./login.html");
    }).catch((error) => {
        console.error("Sign out error:", error);
    });
}

function userChecking() {
    onAuthStateChanged(auth, (user) => {
        if (user) {
            currentUserId = user.uid;
            console.log("Current User ID:", currentUserId);
            loadUserData();
            checkURLForRoom();
        } else {
            window.location.replace("./login.html");
        }
    });
}

async function loadUserData() {
    try {
        const userQuery = query(collection(db, "users"), where("userId", "==", currentUserId));
        const userSnapshot = await getDocs(userQuery);
        
        if (!userSnapshot.empty) {
            currentUserData = userSnapshot.docs[0].data();
            console.log("User data loaded:", currentUserData);
            loadChatRooms();
        } else {
            console.error("User data not found");
        }
    } catch (error) {
        console.error("Error loading user data:", error);
    }
}

function checkURLForRoom() {
    const urlParams = new URLSearchParams(window.location.search);
    currentRoomId = urlParams.get('roomId');
    currentFriendId = urlParams.get('friendId');
    
    console.log("URL Params - Room:", currentRoomId, "Friend:", currentFriendId);
    
    if (currentRoomId && currentFriendId) {
        loadFriendData(currentFriendId);
        loadChatRoom(currentRoomId);
        document.getElementById("emptyState").style.display = "none";
        document.getElementById("chatMain").style.display = "flex";
        document.getElementById("chatInputArea").style.display = "flex";
    } else {
        document.getElementById("chatMain").style.display = "none";
        document.getElementById("emptyState").style.display = "flex";
        document.getElementById("chatInputArea").style.display = "none";
    }
}

async function loadFriendData(friendId) {
    try {
        console.log("Loading friend data for:", friendId);
        const friendQuery = query(collection(db, "users"), where("userId", "==", friendId));
        const friendSnapshot = await getDocs(friendQuery);
        
        if (!friendSnapshot.empty) {
            currentFriendData = friendSnapshot.docs[0].data();
            console.log("Friend data loaded:", currentFriendData);
            displayChatHeader();
            loadMessages();
            setupMessageInput();
        } else {
            console.error("Friend data not found");
        }
    } catch (error) {
        console.error("Error loading friend data:", error);
    }
}

function displayChatHeader() {
    const chatHeader = document.getElementById("chatHeader");
    
    if (currentFriendData) {
        chatHeader.innerHTML = `
            <img src="profile.jpg" alt="${currentFriendData.firstName}" class="chat-header-avatar">
            <div class="chat-header-info">
                <div class="chat-header-name">${currentFriendData.firstName} ${currentFriendData.lastName}</div>
                <div class="chat-header-status">Online</div>
            </div>
            <div>
                <i class="fas fa-phone-alt" style="margin-right: 15px; cursor: pointer;"></i>
                <i class="fas fa-video" style="cursor: pointer;"></i>
            </div>
        `;
    }
}

function setupMessageInput() {
    const messageInput = document.getElementById("messageInput");
    const sendBtn = document.getElementById("sendBtn");
    
    sendBtn.addEventListener("click", sendMessage);
    
    messageInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            sendMessage();
        }
    });
}

async function loadChatRooms() {
    try {
        const chatList = document.getElementById("chatList");
        
        if (!currentUserData || !currentUserData.friends || currentUserData.friends.length === 0) {
            chatList.innerHTML = '<div class="text-center text-gray-500" style="padding: 20px;">No friends yet. Add friends to start chatting!</div>';
            return;
        }
        
        const roomsQuery = query(
            collection(db, "chatrooms"),
            where("users", "array-contains", currentUserId)
        );
        
        const roomsSnapshot = await getDocs(roomsQuery);
        
        if (roomsSnapshot.empty) {
            await displayFriendsAsChats();
            return;
        }
        
        chatList.innerHTML = "";
        const processedFriends = new Set();
        
        for (const roomDoc of roomsSnapshot.docs) {
            const roomData = roomDoc.data();
            const roomId = roomDoc.id;
            
            const otherUserId = roomData.users.find(id => id !== currentUserId);
            
            if (otherUserId && currentUserData.friends.includes(otherUserId)) {
                const userQuery = query(collection(db, "users"), where("userId", "==", otherUserId));
                const userSnapshot = await getDocs(userQuery);
                
                if (!userSnapshot.empty) {
                    const otherUserData = userSnapshot.docs[0].data();
                    const lastMessage = roomData.lastMessage || "Start a conversation";
                    const lastTime = roomData.lastMessageTime ? 
                        roomData.lastMessageTime.toDate().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 
                        "Just now";
                    
                    createChatItem(roomId, otherUserId, otherUserData, lastMessage, lastTime);
                    processedFriends.add(otherUserId);
                }
            }
        }
        
        await addFriendsWithoutChats(processedFriends);
        
    } catch (error) {
        console.error("Error loading chat rooms:", error);
        document.getElementById("chatList").innerHTML = '<div class="text-center text-gray-500" style="padding: 20px;">Error loading chats</div>';
    }
}

async function displayFriendsAsChats() {
    const chatList = document.getElementById("chatList");
    
    if (!currentUserData.friends || currentUserData.friends.length === 0) {
        chatList.innerHTML = '<div class="text-center text-gray-500" style="padding: 20px;">No friends yet. Add friends to start chatting!</div>';
        return;
    }
    
    chatList.innerHTML = "";
    
    for (const friendId of currentUserData.friends) {
        try {
            const userQuery = query(collection(db, "users"), where("userId", "==", friendId));
            const userSnapshot = await getDocs(userQuery);
            
            if (!userSnapshot.empty) {
                const friendData = userSnapshot.docs[0].data();
                
                const chatItem = document.createElement("div");
                chatItem.className = "chat-item";
                chatItem.id = `friend-${friendId}`;
                
                chatItem.innerHTML = `
                    <img src="profile.jpg" alt="${friendData.firstName}" class="chat-avatar">
                    <div class="chat-info">
                        <div class="chat-name">${friendData.firstName} ${friendData.lastName}</div>
                        <div class="chat-preview">Click to start chatting</div>
                    </div>
                    <div class="chat-time">--:--</div>
                `;
                
                chatItem.addEventListener("click", () => {
                    createOrLoadChatRoom(friendId);
                });
                
                chatList.appendChild(chatItem);
            }
        } catch (error) {
            console.error(`Error loading friend ${friendId}:`, error);
        }
    }
}

async function addFriendsWithoutChats(processedFriends) {
    for (const friendId of currentUserData.friends) {
        if (processedFriends.has(friendId)) continue;
        
        try {
            const userQuery = query(collection(db, "users"), where("userId", "==", friendId));
            const userSnapshot = await getDocs(userQuery);
            
            if (!userSnapshot.empty) {
                const friendData = userSnapshot.docs[0].data();
                
                const chatItem = document.createElement("div");
                chatItem.className = "chat-item";
                chatItem.id = `friend-${friendId}`;
                
                chatItem.innerHTML = `
                    <img src="profile.jpg" alt="${friendData.firstName}" class="chat-avatar">
                    <div class="chat-info">
                        <div class="chat-name">${friendData.firstName} ${friendData.lastName}</div>
                        <div class="chat-preview">Click to start chatting</div>
                    </div>
                    <div class="chat-time">--:--</div>
                `;
                
                chatItem.addEventListener("click", () => {
                    createOrLoadChatRoom(friendId);
                });
                
                document.getElementById("chatList").appendChild(chatItem);
            }
        } catch (error) {
            console.error(`Error loading friend ${friendId}:`, error);
        }
    }
}

function createChatItem(roomId, friendId, friendData, lastMessage, lastTime) {
    const chatItem = document.createElement("div");
    chatItem.className = "chat-item";
    if (roomId === currentRoomId) {
        chatItem.classList.add("active");
    }
    
    chatItem.innerHTML = `
        <img src="profile.jpg" alt="${friendData.firstName}" class="chat-avatar">
        <div class="chat-info">
            <div class="chat-name">${friendData.firstName} ${friendData.lastName}</div>
            <div class="chat-preview">${lastMessage.substring(0, 30)}${lastMessage.length > 30 ? '...' : ''}</div>
        </div>
        <div class="chat-time">${lastTime}</div>
    `;
    
    chatItem.addEventListener("click", () => {
        window.location.href = `chats.html?roomId=${roomId}&friendId=${friendId}`;
    });
    
    document.getElementById("chatList").appendChild(chatItem);
}

async function createOrLoadChatRoom(friendId) {
    try {
        console.log("Creating/loading chat room for friend:", friendId);
        
        const q = query(
            collection(db, "chatrooms"), 
            where("users", "array-contains", currentUserId)
        );
        
        const querySnapshot = await getDocs(q);
        let existingRoomId = null;
        
        querySnapshot.forEach((doc) => {
            const roomData = doc.data();
            if (roomData.users.includes(friendId)) {
                existingRoomId = doc.id;
            }
        });
        
        if (existingRoomId) {
            console.log("Existing room found:", existingRoomId);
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
        console.error("Error creating/loading chat room:", error);
        Swal.fire({
            icon: "error",
            title: "Chat Error",
            text: "Failed to open chat. Please try again.",
            timer: 3000
        });
    }
}

function loadChatRoom(roomId) {
    console.log("Loading chat room:", roomId);
    setupMessageListener(roomId);
}

function setupMessageListener(roomId) {
    if (unsubscribeMessages) {
        unsubscribeMessages();
    }
    
    const messagesRef = collection(db, "chatrooms", roomId, "messages");
    const messagesQuery = query(messagesRef, orderBy("timestamp", "asc"));
    
    unsubscribeMessages = onSnapshot(messagesQuery, (snapshot) => {
        const chatMessages = document.getElementById("chatMessages");
        chatMessages.innerHTML = "";
        
        if (snapshot.empty) {
            chatMessages.innerHTML = '<div class="text-center text-gray-500" style="padding: 40px;">Start a conversation!</div>';
            return;
        }
        
        snapshot.forEach((doc) => {
            const message = doc.data();
            displayMessage(message);
        });
        
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }, (error) => {
        console.error("Error listening to messages:", error);
    });
}

function displayMessage(message) {
    const chatMessages = document.getElementById("chatMessages");
    const messageTime = message.timestamp ? 
        message.timestamp.toDate().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 
        "Just now";
    
    const messageDiv = document.createElement("div");
    messageDiv.className = `message ${message.senderId === currentUserId ? 'sent' : 'received'}`;
    
    messageDiv.innerHTML = `
        <div class="message-content">
            ${message.text}
            <div class="message-time">${messageTime}</div>
        </div>
    `;
    
    chatMessages.appendChild(messageDiv);
}

async function loadMessages() {
    if (!currentRoomId) return;
    
    try {
        const messagesRef = collection(db, "chatrooms", currentRoomId, "messages");
        const messagesQuery = query(messagesRef, orderBy("timestamp", "asc"));
        const messagesSnapshot = await getDocs(messagesQuery);
        
        const chatMessages = document.getElementById("chatMessages");
        chatMessages.innerHTML = "";
        
        if (messagesSnapshot.empty) {
            chatMessages.innerHTML = '<div class="text-center text-gray-500" style="padding: 40px;">Start a conversation!</div>';
            return;
        }
        
        messagesSnapshot.forEach((doc) => {
            const message = doc.data();
            displayMessage(message);
        });
        
        chatMessages.scrollTop = chatMessages.scrollHeight;
        
    } catch (error) {
        console.error("Error loading messages:", error);
        document.getElementById("chatMessages").innerHTML = 
            '<div class="text-center text-gray-500" style="padding: 40px;">Error loading messages</div>';
    }
}

async function sendMessage() {
    const messageInput = document.getElementById("messageInput");
    const messageText = messageInput.value.trim();
    
    if (!messageText || !currentRoomId || !currentFriendId) {
        return;
    }
    
    try {
        console.log("Sending message:", messageText);
        
        const messagesRef = collection(db, "chatrooms", currentRoomId, "messages");
        await addDoc(messagesRef, {
            text: messageText,
            senderId: currentUserId,
            receiverId: currentFriendId,
            timestamp: serverTimestamp(),
            read: false
        });
        
        const roomRef = doc(db, "chatrooms", currentRoomId);
        await updateDoc(roomRef, {
            lastMessage: messageText,
            lastMessageTime: serverTimestamp()
        });
        
        messageInput.value = "";
        messageInput.focus();
        
    } catch (error) {
        console.error("Error sending message:", error);
        Swal.fire({
            icon: "error",
            title: "Failed to send message",
            text: "Please try again",
            timer: 2000
        });
    }
}

userChecking();