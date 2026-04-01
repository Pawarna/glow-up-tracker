<template>
  <div class="container">
    <header>
      <div class="header-top">
        <h1>Glow Up Tracker</h1>
      </div>
      
      <nav class="nav-tabs">
        <button @click="currentMode = 'tracker'" :class="{ active: currentMode === 'tracker' }">📝 Tracker</button>
        <button @click="currentMode = 'dashboard'" :class="{ active: currentMode === 'dashboard' }">📊 Dashboard</button>
        <button @click="currentMode = 'manage'" :class="{ active: currentMode === 'manage' }">⚙️ Manage</button>
      </nav>

      <p v-if="currentMode === 'tracker'" class="subtitle">Fokus Hari Ini: {{ formattedDate }}</p>
    </header>

    <main v-if="currentMode === 'tracker'">
      <div class="progress-box">
        <div class="progress-info">
          <span>Progres Hari Ini</span>
          <strong>{{ completedTasks.length }} / {{ todayTasks.length }} Selesai</strong>
        </div>
        <div class="progress-bar-bg">
          <div class="progress-bar-fill" :style="{ width: progressPercentage + '%' }"></div>
        </div>
      </div>

      <div v-if="todayTasks.length === 0" class="empty-state">
        Tidak ada aktivitas untuk hari ini. Waktunya istirahat!
      </div>

      <div class="task-list">
        <label 
          v-for="task in todayTasks" 
          :key="task.id" 
          class="task-item"
          :class="{ 'completed': isCompleted(task.id) }"
        >
          <input type="checkbox" :value="task.id" v-model="completedTasks">
          <div class="task-content">
            <span class="task-text">{{ task.text }}</span>
            <span class="task-badge" :class="task.type">{{ task.type }}</span>
          </div>
        </label>
      </div>
    </main>

    <main v-else-if="currentMode === 'dashboard'" class="dashboard-mode">
      <h2>Analisis Konsistensi</h2>
      
      <div class="stats-grid">
        <div class="stat-card">
          <span class="stat-value">{{ totalDaysActive }}</span>
          <span class="stat-label">Hari Aktif</span>
        </div>
        <div class="stat-card">
          <span class="stat-value">{{ averageConsistency }}%</span>
          <span class="stat-label">Rata-rata Konsistensi</span>
        </div>
      </div>

      <div class="chart-container">
        <Line v-if="chartData.labels.length > 0" :data="chartData" :options="chartOptions" />
        <div v-else class="empty-state">Belum ada data historis yang cukup untuk grafik.</div>
      </div>
    </main>

    <main v-else class="manage-mode">
      <div class="form-card">
        <h2>{{ editingId ? 'Edit Aktivitas' : 'Tambah Aktivitas Baru' }}</h2>
        <form @submit.prevent="saveTask">
          <div class="form-group">
            <label>Nama Aktivitas</label>
            <input v-model="formData.text" type="text" required placeholder="Contoh: Baca Buku 10 Lembar" />
          </div>

          <div class="form-group">
            <label>Tipe Rutinitas</label>
            <select v-model="formData.type">
              <option value="daily">Harian (Daily)</option>
              <option value="weekly">Mingguan (Weekly)</option>
              <option value="monthly">Bulanan (Monthly)</option>
            </select>
          </div>

          <div v-if="formData.type === 'weekly'" class="form-group">
            <label>Pilih Hari (0=Minggu, 1=Senin, ..., 6=Sabtu)</label>
            <input v-model="formData.activeDays" type="text" placeholder="Contoh: 1,3,5" />
          </div>

          <div v-if="formData.type === 'monthly'" class="form-group">
            <label>Pilih Tanggal (1 - 31)</label>
            <input v-model="formData.activeDates" type="text" placeholder="Contoh: 1,15" />
          </div>

          <div class="form-actions">
            <button type="button" v-if="editingId" @click="resetForm" class="btn-cancel">Batal</button>
            <button type="submit" class="btn-save">{{ editingId ? 'Update' : 'Simpan' }}</button>
          </div>
        </form>
      </div>

      <h3>Daftar Semua Aktivitas</h3>
      <div class="task-list">
        <div v-for="task in allTasks" :key="task.id" class="task-item manage-item">
          <div class="task-content">
            <span class="task-text">{{ task.text }}</span>
            <span class="task-badge" :class="task.type">{{ task.type }}</span>
          </div>
          <div class="action-buttons">
            <button @click="editTask(task)" class="btn-edit">Edit</button>
            <button @click="deleteTask(task.id)" class="btn-delete">Hapus</button>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { collection, doc, setDoc, getDoc, addDoc, updateDoc, deleteDoc, onSnapshot, query, orderBy } from 'firebase/firestore'
import { db } from './firebase'
import { seedDatabase } from './seed'

// --- CHART.JS SETUP ---
import { Line } from 'vue-chartjs'
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler } from 'chart.js'
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler)

// --- STATE MANAGEMENT ---
const currentMode = ref('tracker') // 'tracker' | 'dashboard' | 'manage'
const allTasks = ref([])
const completedTasks = ref([])
const progressHistory = ref([]) // Menyimpan riwayat harian untuk grafik

// Waktu
const today = new Date()
const currentDateString = today.toISOString().split('T')[0]
const currentDayOfWeek = today.getDay()
const currentDateOfMonth = today.getDate()
const formattedDate = new Intl.DateTimeFormat('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(today)

// State Form CRUD
const editingId = ref(null)
const formData = ref({ text: '', type: 'daily', activeDays: '', activeDates: '' })

// --- LIFECYCLE & FIREBASE LISTENER ---
onMounted(async () => {
  await seedDatabase()

  // 1. Listener untuk daftar aktivitas
  onSnapshot(collection(db, 'tasks'), (snapshot) => {
    allTasks.value = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))
  })

  // 2. Listener untuk riwayat progres (Dashboard)
  const q = query(collection(db, 'progress_logs'), orderBy('date', 'asc'))
  onSnapshot(q, (snapshot) => {
    progressHistory.value = snapshot.docs.map(doc => doc.data())
    
    // Set completedTasks untuk hari ini jika ada di log
    const todayLog = progressHistory.value.find(log => log.date === currentDateString)
    if (todayLog) {
      completedTasks.value = todayLog.completedList || []
    }
  })
})

// --- LOGIKA TRACKER & AUTO-SAVE KE HISTORY ---
const todayTasks = computed(() => {
  return allTasks.value.filter(task => {
    if (task.type === 'daily') return true
    if (task.type === 'weekly' && task.activeDays && task.activeDays.includes(currentDayOfWeek)) return true
    if (task.type === 'monthly' && task.activeDates && task.activeDates.includes(currentDateOfMonth)) return true
    return false
  })
})

const progressPercentage = computed(() => {
  if (todayTasks.value.length === 0) return 0
  return Math.round((completedTasks.value.length / todayTasks.value.length) * 100)
})

const isCompleted = (id) => completedTasks.value.includes(id)

// Simpan progres setiap kali centang diubah
watch(completedTasks, async (newVal) => {
  if (currentMode.value !== 'tracker') return 
  
  // Sekarang kita simpan ke collection 'progress_logs' dengan ID berupa tanggal hari ini
  await setDoc(doc(db, 'progress_logs', currentDateString), {
    date: currentDateString,
    completedList: newVal, // Simpan array ID yang dicentang
    percentage: progressPercentage.value, // Simpan persentase untuk grafik
    totalTasks: todayTasks.value.length
  }, { merge: true })
}, { deep: true })


// --- LOGIKA DASHBOARD ANALISIS ---
const totalDaysActive = computed(() => progressHistory.value.length)

const averageConsistency = computed(() => {
  if (progressHistory.value.length === 0) return 0
  const total = progressHistory.value.reduce((sum, log) => sum + (log.percentage || 0), 0)
  return Math.round(total / progressHistory.value.length)
})

// Data untuk Chart.js
const chartData = computed(() => ({
  labels: progressHistory.value.map(log => {
    // Format tanggal jadi lebih singkat, misal "12 Apr"
    const dateObj = new Date(log.date)
    return dateObj.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
  }),
  datasets: [
    {
      label: 'Konsistensi Harian (%)',
      data: progressHistory.value.map(log => log.percentage || 0),
      borderColor: '#10b981',
      backgroundColor: 'rgba(16, 185, 129, 0.2)', // Emerald transparan
      fill: true,
      tension: 0.4, // Membuat garis jadi kurva halus
      pointBackgroundColor: '#10b981'
    }
  ]
}))

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  scales: {
    y: { beginAtZero: true, max: 100, grid: { color: '#334155' }, ticks: { color: '#94a3b8' } },
    x: { grid: { display: false }, ticks: { color: '#94a3b8' } }
  },
  plugins: {
    legend: { labels: { color: '#e2e8f0' } }
  }
}

// --- LOGIKA CRUD (Sama seperti sebelumnya) ---
const resetForm = () => { editingId.value = null; formData.value = { text: '', type: 'daily', activeDays: '', activeDates: '' } }

const saveTask = async () => {
  const parsedDays = formData.value.activeDays ? formData.value.activeDays.split(',').map(Number) : []
  const parsedDates = formData.value.activeDates ? formData.value.activeDates.split(',').map(Number) : []
  const payload = { text: formData.value.text, type: formData.value.type, activeDays: parsedDays, activeDates: parsedDates }
  try {
    if (editingId.value) await updateDoc(doc(db, 'tasks', editingId.value), payload)
    else await addDoc(collection(db, 'tasks'), payload)
    resetForm()
  } catch (error) { console.error("Gagal simpan:", error) }
}

const editTask = (task) => {
  editingId.value = task.id
  formData.value = { text: task.text, type: task.type, activeDays: task.activeDays ? task.activeDays.join(',') : '', activeDates: task.activeDates ? task.activeDates.join(',') : '' }
}

const deleteTask = async (id) => {
  if (confirm('Hapus aktivitas ini?')) await deleteDoc(doc(db, 'tasks', id))
}
</script>

<style scoped>
.container { max-width: 600px; margin: 0 auto; padding: 2rem 1rem; font-family: system-ui, sans-serif; color: #e2e8f0; }
.header-top { text-align: center; margin-bottom: 1.5rem; }
h1 { font-size: 2.5rem; color: #10b981; margin: 0; }
.subtitle { color: #94a3b8; text-align: center; margin-bottom: 2rem; }

/* Navigasi Tabs */
.nav-tabs { display: flex; gap: 0.5rem; margin-bottom: 2rem; background: #1e293b; padding: 0.5rem; border-radius: 12px; }
.nav-tabs button { flex: 1; padding: 0.8rem; background: transparent; color: #94a3b8; border: none; border-radius: 8px; cursor: pointer; font-weight: bold; transition: 0.3s; }
.nav-tabs button:hover { color: white; }
.nav-tabs button.active { background: #10b981; color: #0f172a; }

/* Komponen Sama Seperti Sebelumnya */
.progress-box { background: #1e293b; padding: 1.5rem; border-radius: 12px; margin-bottom: 2rem; border: 1px solid #334155;}
.progress-info { display: flex; justify-content: space-between; margin-bottom: 1rem; }
.progress-bar-bg { width: 100%; height: 8px; background: #0f172a; border-radius: 4px; overflow: hidden; }
.progress-bar-fill { height: 100%; background: #10b981; transition: width 0.4s ease; }

.task-list { display: flex; flex-direction: column; gap: 1rem; }
.task-item { display: flex; align-items: center; padding: 1rem; background: #1e293b; border: 1px solid #334155; border-radius: 10px; cursor: pointer;}
.task-item.completed { opacity: 0.6; }
.task-item.completed .task-text { text-decoration: line-through; color: #64748b; }
input[type="checkbox"] { width: 22px; height: 22px; margin-right: 1rem; accent-color: #10b981; cursor: pointer;}
.task-content { display: flex; justify-content: space-between; align-items: center; width: 100%; }
.task-badge { font-size: 0.7rem; padding: 0.2rem 0.5rem; border-radius: 99px; text-transform: uppercase; }
.task-badge.daily { background: #0f172a; color: #94a3b8; }
.task-badge.weekly { background: #1e3a8a; color: #93c5fd; }
.task-badge.monthly { background: #581c87; color: #d8b4fe; }

/* Dashboard Khusus */
.dashboard-mode h2 { text-align: center; color: #10b981; margin-bottom: 1.5rem; }
.stats-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 2rem; }
.stat-card { background: #1e293b; padding: 1.5rem; border-radius: 12px; border: 1px solid #334155; text-align: center; display: flex; flex-direction: column; }
.stat-value { font-size: 2.5rem; font-weight: bold; color: white; }
.stat-label { color: #94a3b8; font-size: 0.9rem; text-transform: uppercase; letter-spacing: 1px; margin-top: 0.5rem;}
.chart-container { background: #1e293b; padding: 1.5rem; border-radius: 12px; border: 1px solid #334155; height: 300px; position: relative; }

/* Mode Manage Khusus */
.form-card { background: #1e293b; padding: 1.5rem; border-radius: 12px; border: 1px solid #334155; margin-bottom: 2rem;}
.form-group { margin-bottom: 1rem; display: flex; flex-direction: column; }
.form-group label { margin-bottom: 0.5rem; font-size: 0.9rem; color: #cbd5e1; }
.form-group input, .form-group select { padding: 0.8rem; border-radius: 6px; border: 1px solid #475569; background: #0f172a; color: white; }
.form-actions { display: flex; gap: 1rem; margin-top: 1.5rem; }
.btn-save { flex: 1; background: #10b981; color: #0f172a; border: none; padding: 0.8rem; border-radius: 6px; font-weight: bold; cursor: pointer; }
.btn-cancel { flex: 1; background: #475569; color: white; border: none; padding: 0.8rem; border-radius: 6px; cursor: pointer; }
.manage-item { justify-content: space-between; cursor: default; }
.action-buttons { display: flex; gap: 0.5rem; margin-left: 1rem; }
.btn-edit { background: #3b82f6; color: white; border: none; padding: 0.4rem 0.8rem; border-radius: 4px; cursor: pointer; font-size: 0.8rem; }
.btn-delete { background: #ef4444; color: white; border: none; padding: 0.4rem 0.8rem; border-radius: 4px; cursor: pointer; font-size: 0.8rem; }
</style>