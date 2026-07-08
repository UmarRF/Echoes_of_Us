// Front-end View Manager & Data Loader
let currentSongId = null;

// NAVIGASI VIEW ENGINE

function switchView(viewId) {
    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
        view.classList.add('hidden');
    });
    
    const targetView = document.getElementById(`view-${viewId}`);
    if (targetView) {
        targetView.classList.remove('hidden');
        targetView.classList.add('active');
    }
}

let selectedSongId = null; // Menyimpan ID lagu yang sedang dipreview

// FUNGSI BARU: Khusus untuk mencetak lagu ke layar (HTML)
function renderSongList(songsToRender) {
    const songList = document.getElementById('song-list');
    
    // Kalau lagu yang dicari tidak ada
    if (songsToRender.length === 0) {
        songList.innerHTML = '<p style="color: #a0a5b5; text-align: center; margin-top: 20px;">Lagu tidak ditemukan.</p>';
        return;
    }

    songList.innerHTML = songsToRender.map(song => {
        // Biar lagu yang sedang diklik tetap berstatus 'active' walau lagi di-search
        const isActive = (selectedSongId === song.id) ? 'active' : '';
        return `
            <div class="song-card ${isActive}" id="card-${song.id}" onclick="selectSongPreview(${song.id})">
                <img src="${song.cover_url || '/images/default-cover.png'}" alt="Cover">
                <div class="song-info">
                    <h3>${song.title}</h3>
                    <p>${'◆ '.repeat(song.difficulty)} <span style="color:#5a8bd4">♥</span></p>
                </div>
            </div>
        `;
    }).join('');
}

// Fungsi loadSongs yang baru
async function loadSongs() {
    try {
        const res = await fetch('/api/songs');
        const songs = await res.json();
        
        if (!Array.isArray(songs)) {
            console.error("Data server bermasalah");
            return;
        }

        window.songsData = songs; 
        renderSongList(songs); // Panggil fungsi pencetak lagu di atas
    } catch (error) {
        console.error("Koneksi gagal:", error);
    }
}

// FUNGSI BARU: Untuk mengatur UI saat lagu diklik
function selectSongPreview(id) {
    selectedSongId = id;
    const song = window.songsData.find(s => s.id === id);

    // 1. Reset semua kartu lagu, lalu tambahkan class active ke lagu yang dipilih
    document.querySelectorAll('.song-card').forEach(card => card.classList.remove('active'));
    document.getElementById(`card-${id}`).classList.add('active');

    // 2. Ganti gambar di piringan hitam & munculkan
    const vinylCover = document.getElementById('current-vinyl-cover');
    if(vinylCover) {
        vinylCover.src = song.cover_url || '/images/default-cover.png';
        vinylCover.classList.remove('hidden'); 
    }

    // 3. Update teks judul di overlay kanan, lalu tampilkan
    document.getElementById('detail-title').innerText = song.title;
    document.getElementById('song-detail-overlay').classList.remove('hidden');

    // --- 4. KODE BARU: Ganti Background Panel Kiri ---
    const leftPanel = document.querySelector('.left-panel');
    const coverUrl = song.cover_url || '/images/default-cover.png';
    
    // Kita tumpuk gambar dengan warna gelap (linear-gradient) agar teks tetap terbaca
    leftPanel.style.background = `linear-gradient(rgba(35, 40, 52, 0.75), rgba(35, 40, 52, 0.95)), url('${coverUrl}')`;
    leftPanel.style.backgroundSize = 'cover';
    leftPanel.style.backgroundPosition = 'center';
    leftPanel.style.backgroundRepeat = 'no-repeat';
}

// FUNGSI BARU: Event listener untuk Tombol Start!
document.getElementById('btn-play-now').addEventListener('click', () => {
    if(selectedSongId !== null) {
        startGame(selectedSongId); // Panggil fungsi bawaan dari game.js
    }
});

function startGame(id) {
    currentSongId = id;
    fetch(`/api/songs/${id}`)
        .then(res => res.json())
        .then(songData => {
            switchView('game');
            window.RhythmEngine.init(songData);
        })
        .catch(err => console.error("Gagal memulai game:", err));
}

// EVENT LISTENERS TOMBOL

// 1. Landing Page -> Layar Pilih Mode
document.getElementById('btn-start').addEventListener('click', () => {
    switchView('mode');
});

// 2. Layar Pilih Mode -> Back ke Landing Page
document.getElementById('btn-back-to-landing').addEventListener('click', () => {
    switchView('landing');
});

// 3. Mode Arcade -> Layar Pilih Musik
document.getElementById('btn-mode-arcade').addEventListener('click', () => {
    switchView('menu');
    loadSongs();
});

// 4. Layar Pilih Musik -> Back ke Pilih Mode
document.getElementById('btn-back-to-mode').addEventListener('click', () => {
    switchView('mode');
});

// 5. Mode Story -> Layar Story (Chapter)
document.getElementById('btn-mode-story').addEventListener('click', () => {
    switchView('story');
});

// 6. Layar Story -> Back ke Pilih Mode
document.getElementById('btn-story-to-mode').addEventListener('click', () => {
    switchView('mode');
});

// 7. Result Screen -> Layar Pilih Musik Arcade
document.getElementById('btn-back').addEventListener('click', () => {
    switchView('menu');
    loadSongs();
});

// FUNGSI BARU: Event Listener untuk fitur Search
const searchInput = document.getElementById('search-input');
if (searchInput) {
    searchInput.addEventListener('input', (e) => {
        // Ambil teks yang diketik lalu ubah jadi huruf kecil semua
        const keyword = e.target.value.toLowerCase(); 
        
        // Saring (filter) data lagu yang judulnya cocok dengan teks yang diketik
        const filteredSongs = window.songsData.filter(song => 
            song.title.toLowerCase().includes(keyword)
        );
        
        // Cetak ulang lagunya berdasarkan hasil filter
        renderSongList(filteredSongs); 
    });
}

// FUNGSI BARU: Tombol Setting & Pengaturan Volume
const btnSettings = document.getElementById('btn-settings');
const volumePopover = document.getElementById('volume-popover');
const volumeSlider = document.getElementById('volume-slider');

if (btnSettings && volumePopover) {
    // 1. Munculkan/sembunyikan pop-up volume saat tombol Setting diklik
    btnSettings.addEventListener('click', () => {
        volumePopover.classList.toggle('hidden');
    });

    // 2. Baca nilai dari slider (0.0 sampai 1.0)
    volumeSlider.addEventListener('input', (e) => {
        const volumeValue = parseFloat(e.target.value);
        
        // PENTING: Sambungkan nilai ini ke audio game kamu!
        // Jika kode game kamu menggunakan tag <audio id="bgm">, kodenya begini:
        // const bgMusic = document.getElementById('bgm');
        // if (bgMusic) bgMusic.volume = volumeValue;
        
        console.log("Volume diubah ke:", volumeValue);
    });
}

