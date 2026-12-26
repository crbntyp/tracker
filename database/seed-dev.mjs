// Prints SQL for a made-up user with a year of sparse, realistic entries.
//   node database/seed-dev.mjs | docker compose -f docker-compose.dev.yml exec -T db mysql -utrckr -pdevonly trckr
// Invented data only. Never point this at the live database: it wipes user 1.
let s = 7
const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
const q = (v) => (v == null ? 'NULL' : typeof v === 'number' ? String(v)
  : `'${(typeof v === 'string' ? v : JSON.stringify(v)).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`)
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const food = (name, brand, g, c, p, cb, f, su) => ({ name, brand, barcode: 'manual-' + name.length, image: '', portionSize: g,
  baseCal: c, baseProtein: p, baseCarbs: cb, baseFat: f, baseSugar: su,
  calories: c * g / 100, protein: p * g / 100, carbs: cb * g / 100, fat: f * g / 100, sugar: su * g / 100, timestamp: new Date().toISOString() })
const diary = ['Slept badly, skipped the walk.', 'Good day. Long walk after work and an early dinner.', 'Back from a weekend away, expected worse.', 'Knee fine again. Did the hill route.']

console.log(`SET FOREIGN_KEY_CHECKS=0; DELETE FROM recent_foods WHERE user_id=1; DELETE FROM entries WHERE user_id=1; DELETE FROM users WHERE id=1; SET FOREIGN_KEY_CHECKS=1;`)
console.log(`INSERT INTO users (id,google_id,email,name,picture,settings) VALUES (1,'dev-user','dev@example.com','Dev User','','{"weightUnit":"kg","notificationsEnabled":false}');`)
const today = new Date()
for (let ago = 400; ago >= 1; ) {
  const d = new Date(today); d.setDate(d.getDate() - ago)
  const t = 400 - ago
  const trend = 94.5 - 9 * (1 - Math.exp(-t / 190)) + (t > 210 && t < 290 ? (t - 210) * 0.018 : t >= 290 ? 1.4 - (t - 290) * 0.012 : 0)
  const w = Math.round((trend + (rnd() - 0.5) * 1.5) * 10) / 10
  const hasW = rnd() < 0.88
  const meals = ago < 30 && rnd() < 0.35 ? { breakfast: [food('Porridge oats', 'Oat Co', 50, 372, 11, 60, 8, 1)], lunch: [food('Chicken wrap', 'Homemade', 220, 195, 13, 20, 6.5, 2)], dinner: [], snacks: [food('Banana', '', 118, 89, 1.1, 23, 0.3, 12)] } : null
  console.log(`INSERT INTO entries (user_id,date,weight,meals,diary,gym,supplements,steps) VALUES (1,'${iso(d)}',${q(hasW ? { value: w, unit: 'kg', time: `0${6 + Math.floor(rnd() * 3)}:${10 + Math.floor(rnd() * 49)}`, timestamp: +d } : null)},${q(meals)},${q(rnd() < 0.2 ? diary[Math.floor(rnd() * diary.length)] : null)},${rnd() < 0.3 ? 1 : 0},${q(rnd() < 0.25 ? 'Vitamin D, creatine' : null)},${q(rnd() < 0.6 ? Math.round(3000 + rnd() * 9500) : null)});`)
  ago -= t > 225 && t < 262 ? 37 : 1 + Math.floor(rnd() * 8)
}
console.log(`INSERT INTO recent_foods (user_id,name,brand,barcode,image_url,calories,protein,carbs,fat,sugar) VALUES (1,'Porridge oats','Oat Co','manual-13','',372,11,60,8,1),(1,'Banana','','manual-6','',89,1.1,23,0.3,12);`)
