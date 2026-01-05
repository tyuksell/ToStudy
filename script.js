// --- INDEXEDDB KURULUMU ---
const dbName = "DijitalAjandaDB";
let db;

const request = indexedDB.open(dbName, 1);
request.onupgradeneeded = (e) => {
    db = e.target.result;
    if (!db.objectStoreNames.contains("dosyalar")) {
        db.createObjectStore("dosyalar", { keyPath: "id" });
    }
};
request.onsuccess = (e) => {
    db = e.target.result;
    loadDataFromDB();
};

// --- DEĞİŞKENLER ---
const audioList = document.getElementById('audioList');
const noteList = document.getElementById('noteList');
const editModal = document.getElementById('editModal');
const deleteModal = document.getElementById('deleteModal');
const modalInput = document.getElementById('modalInput');
let currentEditId = null;
let currentDeleteId = null; // Silinecek ID takibi buradadır

// --- DOSYA YÜKLEME ---
document.getElementById('audioInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file) {
        const base64 = await toBase64(file);
        const data = { 
            id: Date.now(), 
            name: file.name, 
            data: base64, 
            type: 'audio',
            folder: currentFolder 
        };
        saveToDB(data);
        e.target.value = ""; 
    }
});

document.getElementById('noteInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file && file.type === "image/jpeg") {
        const base64 = await toBase64(file);
        const data = { 
            id: Date.now(), 
            name: "Yeni Not", 
            data: base64, 
            type: 'note',
            folder: currentFolder 
        };
        saveToDB(data);
        e.target.value = ""; 
    }
});

// --- VERİTABANI İŞLEMLERİ ---
function saveToDB(item) {
    const transaction = db.transaction(["dosyalar"], "readwrite");
    const store = transaction.objectStore("dosyalar");
    store.add(item);
    transaction.oncomplete = () => {
        loadDataFromDB(); 
    };
}

function loadDataFromDB() {
    if (!db) return;
    const transaction = db.transaction(["dosyalar"], "readonly");
    const store = transaction.objectStore("dosyalar");
    const request = store.getAll();

    request.onsuccess = () => {
        audioList.innerHTML = "";
        noteList.innerHTML = "";
        request.result.forEach(i => {
            if (i.folder === currentFolder || (!i.folder && currentFolder === "Genel")) {
                i.type === 'audio' ? renderAudio(i) : renderNote(i);
            }
        });
    };
}

// SİLME İŞLEMİ (TAMAMLANDI)
function deleteFromDB() {
    if (currentDeleteId) {
        const transaction = db.transaction(["dosyalar"], "readwrite");
        const store = transaction.objectStore("dosyalar");
        store.delete(currentDeleteId);
        
        transaction.oncomplete = () => {
            // Arayüzden ilgili öğeyi bul ve kaldır
            const element = document.getElementById(`item-${currentDeleteId}`);
            if (element) element.remove();
            closeDeleteModal();
        };
    }
}

// --- RENDER FONKSİYONLARI ---
// --- RENDER FONKSİYONLARI ---
function renderAudio(obj) {
    const div = document.createElement('div');
    div.className = 'audio-item';
    div.id = `item-${obj.id}`;
    div.innerHTML = `
        <div class="item-actions">
            <button class="action-btn" onclick="openEditModal(${obj.id})">✏️</button>
            <button class="action-btn" onclick="deleteItem(${obj.id})">🗑️</button>
        </div>
        <p id="title-${obj.id}" style="font-weight:bold; margin-bottom:5px;">${obj.name}</p>
        <audio controls src="${obj.data}"></audio>
        
        <div class="time-jump-container" style="display: flex; align-items: center; justify-content: center; gap: 8px; margin: 10px 0;">
            <input type="number" placeholder="DK" class="jump-input dk" min="0">
            <span style="font-weight: bold; opacity: 0.7;">:</span>
            <input type="number" placeholder="SN" class="jump-input sn" min="0" max="59">
            <button onclick="jumpToTime(this)" class="speed-btn" style="background: var(--primary); font-size: 0.75rem; margin-left: 5px;">GİT</button>
        </div>

        <div class="speed-controls">
            <button class="speed-btn active" onclick="setSpeed(this, 1)">1x</button>
            <button class="speed-btn" onclick="setSpeed(this, 1.5)">1.5x</button>
            <button class="speed-btn" onclick="setSpeed(this, 2)">2x</button>
            <button class="speed-btn" onclick="setSpeed(this, 3)">3x</button>
        </div>
    `;
    audioList.prepend(div);
}

// Belirtilen Dakika ve Saniyeye Gitme Fonksiyonu
function jumpToTime(btn) {
    const container = btn.parentElement;
    const dk = parseInt(container.querySelector('.dk').value) || 0;
    const sn = parseInt(container.querySelector('.sn').value) || 0;
    const audio = container.closest('.audio-item').querySelector('audio');
    
    const totalSeconds = (dk * 60) + sn;
    
    if (!isNaN(audio.duration)) {
        // Eğer girilen süre toplam süreden büyükse sona git, değilse girilen süreye git
        audio.currentTime = Math.min(totalSeconds, audio.duration);
        // audio.play() satırı kaldırıldı, çalması için kullanıcı basmalı.
    }
}

function renderNote(obj) {
    const div = document.createElement('div');
    div.className = 'note-item';
    div.id = `item-${obj.id}`;
    div.innerHTML = `
        <div class="item-actions">
            <button class="action-btn" onclick="openEditModal(${obj.id})">✏️</button>
            <button class="action-btn" onclick="deleteItem(${obj.id})">🗑️</button>
        </div>
        <img src="${obj.data}" class="note-img" onclick="openImageModal('${obj.data}')" style="cursor:zoom-in">
        <p id="title-${obj.id}" style="font-size:0.8rem; margin-top:5px; text-align:center">${obj.name}</p>
    `;
    noteList.prepend(div);
}

// --- MODAL YÖNETİMİ ---
document.addEventListener('DOMContentLoaded', () => {
    // "Evet, Sil" butonuna tıklama olayını bağladık
    const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
    if (confirmDeleteBtn) confirmDeleteBtn.addEventListener('click', deleteFromDB);
    
    // Klasör sistemini başlat
    initFolderSystem();
});

function deleteItem(id) { 
    currentDeleteId = id; // Hangi ID silinecekse değişkene atıyoruz
    deleteModal.style.display = 'flex'; 
}

function closeModal() { editModal.style.display = 'none'; currentEditId = null; }
function closeDeleteModal() { deleteModal.style.display = 'none'; currentDeleteId = null; }

function setSpeed(btn, s) {
    const audio = btn.closest('.audio-item').querySelector('audio');
    audio.playbackRate = s;
    btn.parentElement.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

function toBase64(file) {
    return new Promise((res) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => res(reader.result);
    });
}

// --- GÖRSEL ÖNİZLEME VE ZOOM ---
const imageModal = document.getElementById('imageModal');
const fullImage = document.getElementById('fullImage');
let scale = 1, lastScale = 1, startDist = 0;

function openImageModal(src) {
    fullImage.src = src;
    imageModal.style.display = 'flex';
    scale = 1;
    fullImage.style.transform = `scale(${scale})`;
}
function closeImageModal() { imageModal.style.display = 'none'; }

const zoomContainer = document.getElementById('zoomContainer');
zoomContainer.addEventListener('touchstart', (e) => { if (e.touches.length === 2) startDist = Math.hypot(e.touches[0].pageX - e.touches[1].pageX, e.touches[0].pageY - e.touches[1].pageY); });
zoomContainer.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2) {
        e.preventDefault();
        const dist = Math.hypot(e.touches[0].pageX - e.touches[1].pageX, e.touches[0].pageY - e.touches[1].pageY);
        scale = Math.min(Math.max(1, lastScale * (dist / startDist)), 4);
        fullImage.style.transform = `scale(${scale})`;
    }
}, { passive: false });
zoomContainer.addEventListener('touchend', () => lastScale = scale);
zoomContainer.addEventListener('wheel', (e) => { e.preventDefault(); scale = Math.min(Math.max(1, scale + e.deltaY * -0.01), 4); fullImage.style.transform = `scale(${scale})`; lastScale = scale; }, { passive: false });

// --- KLASÖRLEME SİSTEMİ ---
let currentFolder = localStorage.getItem('last_folder') || "Genel";

function initFolderSystem() {
    const select = document.getElementById('folderSelect');
    if (!select) return;
    let folders = JSON.parse(localStorage.getItem('app_folders') || '["Genel"]');
    select.innerHTML = folders.map(f => `<option value="${f}" ${f === currentFolder ? 'selected' : ''}>${f}</option>`).join('');
    select.onchange = (e) => { currentFolder = e.target.value; localStorage.setItem('last_folder', currentFolder); loadDataFromDB(); };
}

// --- MODERN INPUT MODAL MANTIĞI ---
const inputModal = document.getElementById('inputModal');
const inputModalField = document.getElementById('inputModalField');
const inputModalTitle = document.getElementById('inputModalTitle');
const inputModalSaveBtn = document.getElementById('inputModalSaveBtn');
let inputModalAction = null;

function openInputModal(title, defaultValue, action) {
    inputModalTitle.innerText = title;
    inputModalField.value = defaultValue;
    inputModalAction = action;
    inputModal.style.display = 'flex';
    inputModalField.focus();
}

function closeInputModal() { inputModal.style.display = 'none'; inputModalField.value = ""; inputModalAction = null; }

inputModalSaveBtn.addEventListener('click', () => {
    const val = inputModalField.value.trim();
    if (val && inputModalAction) { inputModalAction(val); closeInputModal(); }
});

window.onclick = (e) => {
    if (e.target == editModal) closeModal();
    if (e.target == deleteModal) closeDeleteModal();
    if (e.target == inputModal) closeInputModal();
    if (e.target == imageModal) closeImageModal();
};

function addNewFolder() {
    openInputModal("Yeni Ders / Klasör Adı", "", (folderName) => {
        let folders = JSON.parse(localStorage.getItem('app_folders') || '["Genel"]');
        if (!folders.includes(folderName)) {
            folders.push(folderName);
            localStorage.setItem('app_folders', JSON.stringify(folders));
            initFolderSystem();
        } else { alert("Bu isimde bir klasör zaten mevcut."); }
    });
}

function openEditModal(id) {
    const store = db.transaction(["dosyalar"], "readonly").objectStore("dosyalar");
    store.get(id).onsuccess = (e) => {
        const item = e.target.result;
        openInputModal("İsmi Düzenle", item.name, (newName) => {
            const updateStore = db.transaction(["dosyalar"], "readwrite").objectStore("dosyalar");
            item.name = newName;
            updateStore.put(item).onsuccess = () => { document.getElementById(`title-${id}`).innerText = newName; };
        });
    };
}