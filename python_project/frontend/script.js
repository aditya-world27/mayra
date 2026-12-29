const API_BASE = "/api";

let state = {
    language: localStorage.getItem("mayra_lang") || "Hindi",
    provider: localStorage.getItem("mayra_provider") || "gemini",
    geminiModel: localStorage.getItem("mayra_gemini_model") || "gemini-4-hydrogen",
    groqModel: localStorage.getItem("mayra_groq_model") || "llama-3.3-70b-versatile",
    selectedVoiceModel: localStorage.getItem("mayra_voice_model") || "hindi_girl",
    memories: JSON.parse(localStorage.getItem("mayra_memories") || '[{"text":"User name is Aditya","cat":"Personal"}]'),
    history: JSON.parse(localStorage.getItem("mayra_history") || "[]"),
    projects: JSON.parse(localStorage.getItem("mayra_projects") || '[{"title":"MAYRA AI Core","desc":"Dual Gemini + Groq Personal Assistant"}]'),
    inVoiceCall: false,
    isListening: false,
};

window.addEventListener("DOMContentLoaded", async () => {
    renderWaveformBars();
    await loadModelCatalog();
    setLanguage(state.language);
    renderMemories();
    renderHistory();
    renderProjects();

    document.getElementById("sendBtn")?.addEventListener("click", () => sendMessage());
    document.getElementById("chatInput")?.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            sendMessage();
        }
    });
});

function renderWaveformBars() {
    const row = document.getElementById("waveformRow");
    if (!row) return;
    row.innerHTML = Array.from({ length: 28 }, (_, i) => {
        const h = 8 + Math.round(Math.sin(i * 0.45) * 10 + 10);
        return `<span class="wave-bar" style="height:${h}px; animation-delay:${(i * 40)}ms"></span>`;
    }).join("");
}

async function loadModelCatalog() {
    try {
        const res = await fetch(`${API_BASE}/models`);
        const data = await res.json();
        const fillSelect = (el, items, val) => {
            if (!el) return;
            el.innerHTML = items.map(m => `<option value="${m.id}">${m.label}</option>`).join("");
            if (val) el.value = val;
        };
        fillSelect(document.getElementById("topGeminiModel"), data.gemini_models || [], state.geminiModel);
        fillSelect(document.getElementById("geminiModelSelect"), data.gemini_models || [], state.geminiModel);
        fillSelect(document.getElementById("topGroqModel"), data.groq_models || [], state.groqModel);
        fillSelect(document.getElementById("groqModelSelect"), data.groq_models || [], state.groqModel);
        fillSelect(document.getElementById("systemVoiceSelect"), data.voice_models || [], state.selectedVoiceModel);
    } catch (e) {}
}

function syncModelSelection(provider, model) {
    state.provider = provider;
    localStorage.setItem("mayra_provider", provider);
    if (provider === "gemini") {
        state.geminiModel = model;
        localStorage.setItem("mayra_gemini_model", model);
    } else {
        state.groqModel = model;
        localStorage.setItem("mayra_groq_model", model);
    }
}

function switchPage(pageId) {
    document.querySelectorAll(".page-view").forEach(el => el.classList.add("hidden"));
    document.getElementById(`page-${pageId}`)?.classList.remove("hidden");
    document.querySelectorAll(".nav-item").forEach(btn => btn.classList.toggle("active", btn.dataset.page === pageId));
}

function setLanguage(lang) {
    state.language = lang;
    localStorage.setItem("mayra_lang", lang);
    state.selectedVoiceModel = lang === "Hindi" ? "hindi_girl" : lang === "Japanese" ? "japanese_girl" : "english_girl";
    localStorage.setItem("mayra_voice_model", state.selectedVoiceModel);
    const sel = document.getElementById("systemVoiceSelect");
    if (sel) sel.value = state.selectedVoiceModel;
}

function startNewChat() {
    switchPage("chat");
    const box = document.getElementById("chatMessages");
    if (box) box.innerHTML = "";
}

async function sendMessage(overridePrompt = null) {
    const input = document.getElementById("chatInput");
    const msg = overridePrompt || input?.value.trim() || "";
    if (!msg) return;
    if (!state.inVoiceCall) switchPage("chat");
    appendChatBubble("user", msg);
    if (!overridePrompt && input) input.value = "";

    const loadingId = "loading-" + Date.now();
    appendChatBubble("ai", "Thinking...", loadingId);

    try {
        const res = await fetch(`${API_BASE}/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                message: msg,
                provider: state.provider,
                language: state.language,
                gemini_model: state.geminiModel,
                groq_model: state.groqModel,
                memories: state.memories.map(m => `[${m.cat}] ${m.text}`),
                auto_failover: true,
            }),
        });
        const data = await res.json();
        const reply = data.response || data.error || "No response.";
        const loadingEl = document.getElementById(loadingId);
        if (loadingEl) loadingEl.innerText = reply;
        saveToHistory(msg, reply);
        speakText(reply, () => {
            if (state.inVoiceCall) startSpeechRecognition();
        });
    } catch (e) {
        const loadingEl = document.getElementById(loadingId);
        if (loadingEl) loadingEl.innerText = "Backend unreachable.";
    }
}

function appendChatBubble(sender, text, customId = "") {
    const box = document.getElementById("chatMessages");
    if (!box) return;
    const isUser = sender === "user";
    const div = document.createElement("div");
    div.className = `flex ${isUser ? "justify-end" : "justify-start"}`;
    div.innerHTML = `<div class="${isUser ? "glow-btn text-white" : "mayra-card"} p-3.5 rounded-2xl max-w-2xl text-xs"><div id="${customId}">${text}</div></div>`;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
}

let currentAudio = null;
async function speakText(text, onEndCallback = null) {
    if (currentAudio) currentAudio.pause();
    const row = document.getElementById("waveformRow");
    row?.classList.add("listening");
    try {
        const res = await fetch(`${API_BASE}/speak`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, model: state.selectedVoiceModel }),
        });
        if (res.ok) {
            const url = URL.createObjectURL(await res.blob());
            currentAudio = new Audio(url);
            currentAudio.onended = () => {
                row?.classList.remove("listening");
                if (onEndCallback) onEndCallback();
            };
            await currentAudio.play();
            return;
        }
    } catch (e) {}
    row?.classList.remove("listening");
    if (onEndCallback) onEndCallback();
}

function saveToHistory(userMsg, aiMsg) {
    state.history.unshift({ id: Date.now(), title: userMsg.slice(0, 42), ai: aiMsg });
    localStorage.setItem("mayra_history", JSON.stringify(state.history.slice(0, 60)));
    renderHistory();
}

function renderHistory() {
    const list = document.getElementById("historyList");
    if (!list) return;
    list.innerHTML = state.history.map(h => `<div class="mayra-card p-3 rounded-xl"><div class="font-bold">${h.title}</div><div class="text-slate-400 truncate">${h.ai}</div></div>`).join("");
}

function addMemoryItem() {
    const inp = document.getElementById("newMemoryInput");
    const cat = document.getElementById("memoryCategory")?.value || "Personal";
    if (!inp?.value.trim()) return;
    state.memories.unshift({ text: inp.value.trim(), cat });
    localStorage.setItem("mayra_memories", JSON.stringify(state.memories));
    inp.value = "";
    renderMemories();
}

function renderMemories() {
    const list = document.getElementById("memoryList");
    if (!list) return;
    list.innerHTML = state.memories.map((mem, idx) => `
        <div class="mayra-card p-3 rounded-xl flex justify-between items-center">
            <div><span class="text-purple-300 font-semibold">${mem.cat}</span> · ${mem.text}</div>
            <button onclick="state.memories.splice(${idx}, 1); localStorage.setItem('mayra_memories', JSON.stringify(state.memories)); renderMemories();" class="text-red-400"><i class="fa-solid fa-trash"></i></button>
        </div>`).join("");
}

function renderProjects() {
    const grid = document.getElementById("projectsGrid");
    if (!grid) return;
    grid.innerHTML = state.projects.map(p => `<div class="mayra-card p-4 rounded-xl"><div class="font-bold text-purple-300">${p.title}</div><div class="text-slate-400 mt-1">${p.desc}</div></div>`).join("");
}

async function saveApiConfigurations() {
    const primary = document.getElementById("primaryProviderSelect")?.value || "gemini";
    const gemini_model = document.getElementById("geminiModelSelect")?.value || state.geminiModel;
    const groq_model = document.getElementById("groqModelSelect")?.value || state.groqModel;
    state.provider = primary;
    state.geminiModel = gemini_model;
    state.groqModel = groq_model;
    await fetch(`${API_BASE}/keys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ primary, gemini_model, groq_model }),
    });
    const status = document.getElementById("apiSaveStatus");
    if (status) status.innerText = "Saved!";
}

async function saveProfile() {
    const name = document.getElementById("editName")?.value || "Aditya";
    const username = document.getElementById("editUsername")?.value || "its.aditya.world";
    const bio = document.getElementById("editBio")?.value || "";
    document.getElementById("rightName").innerText = name;
    document.getElementById("heroUserName").innerText = name + "!";
    document.getElementById("rightUsername").innerText = "@" + username;
    document.getElementById("rightBio").innerText = bio;
    await fetch(`${API_BASE}/profile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, bio }),
    });
}

let recognition;
if ("webkitSpeechRecognition" in window || "SpeechRecognition" in window) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SR();
    recognition.onresult = (e) => sendMessage(e.results[0][0].transcript);
}

function startSpeechRecognition() {
    if (!recognition) return;
    recognition.lang = state.language === "Hindi" ? "hi-IN" : state.language === "Japanese" ? "ja-JP" : "en-IN";
    recognition.start();
}

function toggleSingleVoiceInput() {
    startSpeechRecognition();
}

function startVoiceCall() {
    state.inVoiceCall = true;
    document.getElementById("voiceCallOverlay")?.classList.remove("hidden");
    startSpeechRecognition();
}

function interruptCallSpeech() {
    if (currentAudio) currentAudio.pause();
    startSpeechRecognition();
}

function endVoiceCall() {
    state.inVoiceCall = false;
    if (currentAudio) currentAudio.pause();
    document.getElementById("voiceCallOverlay")?.classList.add("hidden");
}

function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen();
}

function handleGlobalSearch(e) {
    if (e.key === "Enter") sendMessage(e.target.value);
}
