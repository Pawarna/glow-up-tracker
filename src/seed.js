import { collection, getDocs, writeBatch, doc } from 'firebase/firestore'
import { db } from './firebase' 

export const initialTasks = [
  // --- DAILY (Wajib Setiap Hari) ---
  // Perawatan Wajah & Tubuh
  { id: 'd1', text: 'Cuci Muka (Pagi)', type: 'daily', activeDays: [], activeDates: [] },
  { id: 'd2', text: 'Moisturizer (Pagi)', type: 'daily', activeDays: [], activeDates: [] },
  { id: 'd3', text: 'Sunscreen', type: 'daily', activeDays: [], activeDates: [] },
  { id: 'd4', text: 'Double Cleansing (Malam)', type: 'daily', activeDays: [], activeDates: [] },
  { id: 'd5', text: 'Moisturizer (Malam)', type: 'daily', activeDays: [], activeDates: [] },
  { id: 'd6', text: 'Minum Air Putih (Minimal 2,5 Liter)', type: 'daily', activeDays: [], activeDates: [] },
  
  // Fisik & Postur
  { id: 'd7', text: 'Posture Check (Tegakkan badan!)', type: 'daily', activeDays: [], activeDates: [] },
  { id: 'd8', text: 'Stretching Dada & Leher', type: 'daily', activeDays: [], activeDates: [] },
  { id: 'd9', text: 'Aktivitas Fisik (Minimal 20-30 menit)', type: 'daily', activeDays: [], activeDates: [] },
  
  // Kebiasaan Sehat
  { id: 'd10', text: 'No Sugary Drinks', type: 'daily', activeDays: [], activeDates: [] },
  { id: 'd11', text: 'Sleep Goal (7-8 Jam)', type: 'daily', activeDays: [], activeDates: [] },

  // --- MENTAL GLOW UP (Opsional tapi Powerful - Diset Daily) ---
  { id: 'd12', text: 'English Practice (5 Kosakata/Podcast)', type: 'daily', activeDays: [], activeDates: [] },
  { id: 'd13', text: 'Side Project Progress (Riset/Eksperimen)', type: 'daily', activeDays: [], activeDates: [] },

  // --- WEEKLY (1-2x Seminggu) ---
  // 0 = Minggu, 1 = Senin, 2 = Selasa, 3 = Rabu, 4 = Kamis, 5 = Jumat, 6 = Sabtu
  { id: 'w1', text: 'Eksfoliasi Wajah (Maks 2x)', type: 'weekly', activeDays: [2, 5], activeDates: [] }, 
  { id: 'w2', text: 'Ganti Sarung Bantal', type: 'weekly', activeDays: [0], activeDates: [] }, 
  { id: 'w3', text: 'Potong Kuku', type: 'weekly', activeDays: [0], activeDates: [] }, 
  { id: 'w4', text: 'Deep Cleaning Kamar/Meja Kerja', type: 'weekly', activeDays: [0], activeDates: [] }, 

  // --- MONTHLY (Setiap 3-4 Minggu) ---
  // Tanggal 1 - 31
  { id: 'm1', text: 'Potong Rambut', type: 'monthly', activeDays: [], activeDates: [1] }, 
  { id: 'm2', text: 'Evaluasi Style (Fit to body check)', type: 'monthly', activeDays: [], activeDates: [1] }, 
  { id: 'm3', text: 'Cek Progres Foto (Wajah & Badan)', type: 'monthly', activeDays: [], activeDates: [1] }
]

export const seedDatabase = async () => {
  try {
    const tasksRef = collection(db, 'tasks')
    const snapshot = await getDocs(tasksRef)

    // BEST PRACTICE: Hanya lakukan seeding jika collection 'tasks' kosong
    if (snapshot.empty) {
      console.log('Database kosong. Memulai proses seeding data Glow Up...')
      
      const batch = writeBatch(db)
      
      initialTasks.forEach((task) => {
        const docRef = doc(tasksRef, task.id)
        batch.set(docRef, task)
      })

      await batch.commit()
      console.log('Seeding 100-Day Glow Up berhasil dimasukkan ke Firebase!')
    } else {
      console.log('Database sudah memiliki data, melewati proses seeding.')
    }
  } catch (error) {
    console.error('Gagal melakukan seeding:', error)
  }
}