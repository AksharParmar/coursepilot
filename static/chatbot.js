document.addEventListener('DOMContentLoaded', function () {
    // ------------------ CHATBOT ------------------ //
    const chatToggle = document.getElementById("chatbot-toggle");
    const chatWindow = document.getElementById("chat-window");
    const chatForm = document.getElementById("chat-form");
    const chatInput = document.getElementById("chat-input");
    const chatMessages = document.getElementById("chat-messages");

    if (chatToggle && chatWindow && chatForm && chatInput && chatMessages) {
        // Ensure chat window is hidden on load
        chatWindow.classList.add("hidden");

        chatToggle.addEventListener("click", () => {
            chatWindow.classList.toggle("hidden");
            chatWindow.classList.toggle("expanded");
        });

        chatForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const userInput = chatInput.value.trim();
            if (!userInput) return;

            appendMessage("You", userInput, "user");
            chatInput.value = "";

            try {
                const response = await fetch("/chat", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ message: userInput }),
                });

                const data = await response.json();
                appendMessage("Bot", data.reply, "bot");
            } catch (error) {
                console.error('Error:', error);
                appendMessage("Bot", "Something went wrong!", "bot");
            }
        });

        function appendMessage(sender, text, type) {
            const msg = document.createElement("div");
            msg.classList.add("chat-message", type); // add user or bot class
            msg.innerHTML = `<strong>${sender}:</strong> ${text}`;
            chatMessages.appendChild(msg);
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }
    }

    // ------------------ PROFILE AVATAR ------------------ //
    const avatarInput = document.getElementById('upload-avatar');
    const avatarImg = document.getElementById('profile-avatar');

    const savedAvatar = localStorage.getItem('profileAvatar');
    if (savedAvatar) {
        avatarImg.src = savedAvatar;
    }

    if (avatarInput && avatarImg) {
        avatarInput.addEventListener('change', () => {
            const file = avatarInput.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = function (e) {
                const base64Image = e.target.result;
                avatarImg.src = base64Image;
                localStorage.setItem('profileAvatar', base64Image);
            };
            reader.readAsDataURL(file);
        });
    }
});
