// Import Firebase SDKs from CDN
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { 
  getFirestore, 
  collection, 
  addDoc, 
  onSnapshot, 
  getDocs, 
  deleteDoc, 
  doc,
  serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyB3Z-NJkvnzGwWVF_8tw8M07ghoTdZs_TI",
  authDomain: "teacherstudy-12846.firebaseapp.com",
  projectId: "teacherstudy-12846",
  storageBucket: "teacherstudy-12846.firebasestorage.app",
  messagingSenderId: "676416832399",
  appId: "1:676416832399:web:ecbd0a2bfe96224ee541fa"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const wordsCollectionRef = collection(db, "wordcloud_words");

// UI Elements
const wordInput = document.getElementById("word-input");
const wordForm = document.getElementById("word-submit-form");
const submitBtn = document.getElementById("submit-btn");
const formFeedback = document.getElementById("form-feedback-message");

const statTotalCount = document.getElementById("stat-total-count");
const statUniqueCount = document.getElementById("stat-unique-count");
const hotWordsList = document.getElementById("hot-words-ranking-list");

const adminToggle = document.getElementById("admin-panel-toggle");
const adminChevron = document.getElementById("admin-chevron");
const adminContent = document.getElementById("admin-panel-content");
const adminPasscode = document.getElementById("admin-passcode");
const clearDbBtn = document.getElementById("clear-db-btn");
const adminFeedback = document.getElementById("admin-feedback-message");

const canvas = document.getElementById("word-cloud-canvas");
const canvasWrapper = canvas.parentNode;
const refreshCloudBtn = document.getElementById("refresh-cloud-btn");
const loadingOverlay = document.getElementById("canvas-loading-overlay");
const emptyOverlay = document.getElementById("canvas-empty-overlay");

// App State
let wordsList = []; // Array of { id, word }
let wordFrequencies = []; // Array of [word, count]
let isFirstLoad = true;

// Palette for Word Cloud
const colorPalette = [
  '#00f2fe', // Cyan
  '#0072ff', // Blue
  '#9d50bb', // Purple
  '#ff007f', // Deep Pink
  '#f5af19', // Orange
  '#00b09b', // Green-Teal
  '#f12711', // Red-Orange
  '#00ff87'  // Neon Green
];

/* ==========================================
   Canvas Sizing & Layout Setup
   ========================================== */
function resizeCanvas() {
  const width = canvasWrapper.clientWidth;
  const height = canvasWrapper.clientHeight;
  
  // Update canvas pixel dimensions to match CSS dimensions
  canvas.width = width;
  canvas.height = height;
  
  // If we have words, redraw the cloud on resize
  if (wordFrequencies.length > 0) {
    renderWordCloud();
  }
}

// Attach resize listener
window.addEventListener("resize", debounce(resizeCanvas, 300));

// Setup initial dimensions on load
document.addEventListener("DOMContentLoaded", () => {
  resizeCanvas();
  // Animate accordion toggle
  adminToggle.addEventListener("click", toggleAdminPanel);
  // Manual refresh button
  refreshCloudBtn.addEventListener("click", renderWordCloud);
});

/* ==========================================
   Accordion Panel Logic
   ========================================== */
function toggleAdminPanel() {
  adminContent.classList.toggle("collapsed");
  adminChevron.classList.toggle("admin-chevron-rotate");
}

/* ==========================================
   Debounce utility
   ========================================== */
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

/* ==========================================
   Firebase Real-time Listener (onSnapshot)
   ========================================== */
onSnapshot(wordsCollectionRef, (querySnapshot) => {
  wordsList = [];
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    if (data.word) {
      wordsList.push({
        id: doc.id,
        word: data.word.trim()
      });
    }
  });
  
  // Hide loading spinner on first data load
  if (isFirstLoad) {
    loadingOverlay.classList.add("hidden");
    isFirstLoad = false;
  }
  
  // Process the word counts
  processWordCounts();
}, (error) => {
  console.error("Firestore onSnapshot error: ", error);
  showFeedback(formFeedback, "連線錯誤，請重試或聯絡老師", "error");
});

/* ==========================================
   Data Processing & Calculations
   ========================================== */
function processWordCounts() {
  const freqMap = {};
  
  // Count frequency
  wordsList.forEach(item => {
    // Standardize to first letter upper-cased for English, or keep original casing
    // We trim first. Let's group case-insensitively, but display the most common format.
    const key = item.word.toLowerCase();
    if (freqMap[key]) {
      freqMap[key].count += 1;
      // Prefer original capitalisation if it starts with capital letters
      if (item.word !== key && freqMap[key].display === key) {
        freqMap[key].display = item.word;
      }
    } else {
      freqMap[key] = {
        count: 1,
        display: item.word
      };
    }
  });
  
  // Convert map to sorting array
  wordFrequencies = Object.values(freqMap).map(item => [item.display, item.count]);
  
  // Sort by count descending
  wordFrequencies.sort((a, b) => b[1] - a[1]);
  
  // Update Stats Cards
  updateStats(wordsList.length, wordFrequencies.length);
  
  // Update Hot Words ranking (Top 5)
  updateHotWordsList();
  
  // Update Overlays and Render Cloud
  if (wordFrequencies.length === 0) {
    emptyOverlay.classList.remove("hidden");
  } else {
    emptyOverlay.classList.add("hidden");
    renderWordCloud();
  }
}

function updateStats(total, unique) {
  statTotalCount.textContent = total;
  statUniqueCount.textContent = unique;
}

function updateHotWordsList() {
  hotWordsList.innerHTML = "";
  
  if (wordFrequencies.length === 0) {
    hotWordsList.innerHTML = `<li class="empty-list-placeholder">尚無數據</li>`;
    return;
  }
  
  // Get top 5 words
  const topWords = wordFrequencies.slice(0, 5);
  topWords.forEach((item, index) => {
    const word = item[0];
    const count = item[1];
    
    const li = document.createElement("li");
    li.className = "hot-word-row";
    li.innerHTML = `
      <span class="hot-word-rank">${index + 1}</span>
      <span class="hot-word-text" title="${word}">${escapeHTML(word)}</span>
      <span class="hot-word-count">${count} 次</span>
    `;
    hotWordsList.appendChild(li);
  });
}

/* ==========================================
   WordCloud2.js Rendering
   ========================================== */
function renderWordCloud() {
  if (wordFrequencies.length === 0) return;
  
  // Find max count to scale font sizes dynamically
  const maxCount = Math.max(...wordFrequencies.map(item => item[1]));
  
  // Set scaling factor based on canvas size
  const width = canvas.width;
  const baseSize = width < 500 ? 20 : 42;
  const minSize = width < 500 ? 10 : 14;
  
  const options = {
    list: wordFrequencies,
    fontFamily: 'Outfit, Inter, sans-serif',
    fontWeight: '700',
    color: function() {
      // Pick random color from our glow palette
      return colorPalette[Math.floor(Math.random() * colorPalette.length)];
    },
    // Dynamically scale weight: map count to size range [minSize, baseSize + minSize]
    weightFactor: function(count) {
      if (maxCount === 1) return baseSize;
      return ((count - 1) / (maxCount - 1)) * baseSize + minSize;
    },
    backgroundColor: 'transparent',
    gridSize: Math.round(16 * canvas.width / 1024),
    drawOutOfBound: false,
    minRotation: 0,
    maxRotation: Math.PI / 2,
    rotationSteps: 2, // 0 and 90 degrees
    rotateRatio: 0.25 // 25% rotated
  };
  
  try {
    // Run WordCloud generator
    WordCloud(canvas, options);
  } catch (err) {
    console.error("WordCloud rendering error: ", err);
  }
}

/* ==========================================
   Submit Logic (Write to Database)
   ========================================== */
wordForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  
  const word = wordInput.value.trim();
  
  if (!word) {
    showFeedback(formFeedback, "單字欄位不可為空", "error");
    return;
  }
  
  // Basic validation: length check
  if (word.length > 20) {
    showFeedback(formFeedback, "單字長度請限制在 20 個字元內", "error");
    return;
  }
  
  // Disable button to prevent double-submit
  submitBtn.disabled = true;
  
  try {
    // Write document to Firestore
    await addDoc(wordsCollectionRef, {
      word: word,
      timestamp: serverTimestamp()
    });
    
    // Success feedback
    showFeedback(formFeedback, `成功送出單字: "${word}"！`, "success");
    wordInput.value = "";
    wordInput.focus();
  } catch (err) {
    console.error("Firebase write error: ", err);
    showFeedback(formFeedback, "送出失敗，請確認網路連線是否正常", "error");
  } finally {
    submitBtn.disabled = false;
  }
});

/* ==========================================
   Admin Logic (Clear Database)
   ========================================== */
clearDbBtn.addEventListener("click", async () => {
  const passcode = adminPasscode.value.trim();
  
  if (passcode !== "teacher123") {
    showFeedback(adminFeedback, "管理密碼錯誤！無法執行清除指令", "error");
    return;
  }
  
  if (!confirm("確定要刪除所有班級提交的文字資料嗎？此動作無法復原！")) {
    return;
  }
  
  clearDbBtn.disabled = true;
  showFeedback(adminFeedback, "正在清除資料庫...", "success");
  
  try {
    // Fetch all documents
    const querySnapshot = await getDocs(wordsCollectionRef);
    
    // Delete documents one by one in parallel
    const deletePromises = [];
    querySnapshot.forEach((documentSnapshot) => {
      const docRef = doc(db, "wordcloud_words", documentSnapshot.id);
      deletePromises.push(deleteDoc(docRef));
    });
    
    await Promise.all(deletePromises);
    
    showFeedback(adminFeedback, "資料庫已成功清空！", "success");
    adminPasscode.value = "";
  } catch (err) {
    console.error("Database clear error: ", err);
    showFeedback(adminFeedback, `清除失敗: ${err.message}`, "error");
  } finally {
    clearDbBtn.disabled = false;
  }
});

/* ==========================================
   Helper Utilities
   ========================================== */
function showFeedback(element, message, type) {
  element.textContent = message;
  element.className = `feedback-msg ${type}`;
  
  // Auto-hide success message after 4 seconds
  if (type === "success") {
    setTimeout(() => {
      if (element.textContent === message) {
        element.style.display = "none";
      }
    }, 4000);
  }
}

function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}
